"""Offline regression tests covering auth, SupabaseRepo query builders,
MLRegistry triage wiring, ticket priority scaling, and SQL static invariants."""
from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import patch

import httpx
import pytest

from backend.app.core import security
from backend.app.main import app
from backend.app.repos.supabase_repo import SupabaseRepo
from backend.app.services.ml_registry import MLRegistry, ModelUnavailable
from backend.tests.conftest import as_user

REPO_ROOT = Path(__file__).resolve().parents[3]


def test_profile_for_handles_created_at_and_email(repo):
    security._profile_cache.clear()
    prof = repo.add_profile(role="consumer", full_name="Test User", consumer_alias="M001")
    assert "created_at" in prof  # Supabase rows always include created_at
    principal = security._profile_for(prof["id"], repo, email="user@example.com")
    assert principal is not None
    assert principal.id == prof["id"]
    assert principal.email == "user@example.com"
    assert principal.role == "consumer"


def test_me_endpoint_includes_email(client, repo, world):
    c = as_user(client, app, repo, world["consA"])
    r = c.get("/api/v1/me")
    assert r.status_code == 200
    assert r.json()["email"] == "t@t"


def test_consumer_summary_without_alias_returns_404(client, repo):
    cid = repo.add_profile(role="consumer", consumer_alias=None)["id"]
    c = as_user(client, app, repo, cid)
    r = c.get("/api/v1/consumers/me/summary")
    assert r.status_code == 404


def test_dashboard_analyst_segment_counts(client, repo, world):
    repo._ml_segments["M001"] = {"meter_alias": "M001", "segment_id": "SEG-1", "segment_name": "Low usage"}
    repo._ml_segments["M002"] = {"meter_alias": "M002", "segment_id": "SEG-1", "segment_name": "Low usage"}
    repo._ml_anomalies[("M001", "2026-01-01")] = {"meter_alias": "M001", "day": "2026-01-01", "score": 0.9, "flag": True}
    an = as_user(client, app, repo, world["analyst"])
    r = an.get("/api/v1/dashboard/analyst")
    assert r.status_code == 200
    body = r.json()
    assert body["segment_counts"] == {"Low usage": 2}
    assert body["meters_total"] == 2
    assert body["flagged_anomalies"] == 1
    assert an.get("/api/v1/ps2/anomalies").status_code == 200
    assert an.get("/api/v1/ps2/segments").status_code == 200


def test_ticket_priority_uses_0_to_100_scale(client, repo, world):
    c = as_user(client, app, repo, world["consA"])
    app.state.ml = type("M", (), {"predict_complaint": staticmethod(lambda v: {
        "predicted_type": "voltageFluctuation", "predicted_office": "Cuttack North",
        "confidence": 0.9, "predicted_hours": 4.0, "priority_score": 40.0,
        "critical_facility": False, "model_version": "test-v1"})})()
    r_green = c.post("/api/v1/tickets", json={"description": "minor flicker in evening"})
    assert r_green.status_code == 201 and r_green.json()["priority"] == "green"

    app.state.ml = type("M", (), {"predict_complaint": staticmethod(lambda v: {
        "predicted_type": "powerCut", "predicted_office": "Cuttack North",
        "confidence": 0.9, "predicted_hours": 8.0, "priority_score": 72.5,
        "critical_facility": False, "model_version": "test-v1"})})()
    r_yellow = c.post("/api/v1/tickets", json={"description": "prolonged outage in block"})
    assert r_yellow.status_code == 201 and r_yellow.json()["priority"] == "yellow"

    app.state.ml = type("M", (), {"predict_complaint": staticmethod(lambda v: {
        "predicted_type": "Emergency", "predicted_office": "Cuttack North",
        "confidence": 0.95, "predicted_hours": 1.0, "priority_score": 100.0,
        "critical_facility": True, "model_version": "test-v1"})})()
    r_red = c.post("/api/v1/tickets", json={"description": "hospital ICU power loss"})
    assert r_red.status_code == 201 and r_red.json()["priority"] == "red"


def test_create_ticket_returns_503_when_models_missing(client, repo, world):
    def _boom(_vals):
        raise ModelUnavailable("models missing")

    app.state.ml = type("M", (), {"predict_complaint": staticmethod(_boom)})()
    c = as_user(client, app, repo, world["consA"])
    r = c.post("/api/v1/tickets", json={"description": "lights out everywhere"})
    assert r.status_code == 503


def test_ml_registry_triage_call_signature(tmp_path):
    reg = MLRegistry(tmp_path)
    reg._loaded = True
    reg.arts = {"dummy": True}
    reg.hist = object()

    fake_out = {
        "pred_type": ["Emergency"],
        "pred_office": ["Cuttack North"],
        "pred_hours": [2.5],
        "type_confidence": [0.91],
        "priority_score": [35.0],
    }
    with patch("ps6_demo.features_for_row", return_value=object()), \
         patch("ps6.predict.predict_all", return_value=fake_out):
        std = reg.predict_complaint({"complaint_words": "minor bulb flicker"})
        assert std["critical_facility"] is False
        assert std["priority_score"] == 35.0

        crit = reg.predict_complaint({"complaint_words": "hospital ICU patients"})
        assert crit["critical_facility"] is True
        assert crit["priority_score"] == 100.0
        assert crit["priority_hint"] == "red"


def test_supabase_repo_date_range_queries():
    seen_urls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen_urls.append(str(request.url))
        if request.url.path.endswith("/daily_usage"):
            return httpx.Response(200, json=[{"day": "2026-01-02T00:00:00Z", "kwh": 5.0}])
        return httpx.Response(200, json=[{"interval_end": "2026-01-02T00:00:00Z", "kwh": 1.0}])

    client = httpx.Client(transport=httpx.MockTransport(handler))
    repo = SupabaseRepo(url="https://example.supabase.co", key="dummy-key", client=client)

    repo.list_readings("M001", date_from="2026-01-01", date_to="2026-01-31")
    repo.usage_series("M001", "daily", "2026-01-01", "2026-01-31")

    assert "interval_end=gte.2026-01-01" in seen_urls[0]
    assert "interval_end=lte.2026-01-31" in seen_urls[0]
    assert "day=gte.2026-01-01" in seen_urls[1]
    assert "day=lte.2026-01-31" in seen_urls[1]


def test_supabase_repo_empty_division_returns_empty_list():
    called_tickets = False

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal called_tickets
        if request.url.path.endswith("/profiles"):
            return httpx.Response(200, json=[])
        called_tickets = True
        return httpx.Response(200, json=[{"id": "should-not-be-returned"}])

    client = httpx.Client(transport=httpx.MockTransport(handler))
    repo = SupabaseRepo(url="https://example.supabase.co", key="dummy-key", client=client)
    assert repo.list_tickets({"division_id": "DIV-EMPTY"}) == []
    assert called_tickets is False


def test_sql_and_seed_invariants():
    init_sql = (REPO_ROOT / "Hackathon-Project" / "supabase" / "migrations" / "0001_init.sql").read_text(encoding="utf-8")
    seed_sql = (REPO_ROOT / "Hackathon-Project" / "supabase" / "seed.sql").read_text(encoding="utf-8")

    # Status machine preserves prior status in ticket_events
    assert "v_from_status := t.status;" in init_sql
    assert "values(p_ticket,p_actor,'worker-confirm',v_from_status,t.status,v_note);" in init_sql
    assert "values(p_ticket,p_actor,'consumer-confirm',v_from_status,t.status,v_note);" in init_sql
    # NULL-safe ownership checks
    assert "t.assigned_worker_id is distinct from p_actor" in init_sql
    assert "t.consumer_id is distinct from p_actor" in init_sql
    # No RLS recursion from profiles_select into tickets
    profiles_policy = init_sql.split("create policy profiles_select")[1].split(";")[0]
    assert "from tickets" not in profiles_policy
    # auth_division helper exists
    assert "create or replace function auth_division()" in init_sql

    # Seed uses 15-min intervals and resets ticket_no_seq after TKT-0003
    assert "(i * 15)" in seed_sql
    assert seed_sql.index("'TKT-0003'") < seed_sql.index("setval('ticket_no_seq'")
