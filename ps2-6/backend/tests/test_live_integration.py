"""Live Supabase + FastAPI integration & RLS tests.

Automatically skipped when SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY /
SUPABASE_SECRET_KEY are not configured. Never prints secret values.
"""
from __future__ import annotations

import os

import httpx
import pytest

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
PUB_KEY = os.environ.get("SUPABASE_PUBLISHABLE_KEY", "")
SEC_KEY = os.environ.get("SUPABASE_SECRET_KEY", "")
SEED_PASSWORD = os.environ.get("SEED_USER_PASSWORD", "Demo@12345")
API_BASE = os.environ.get("API_BASE_URL", "http://127.0.0.1:8000").rstrip("/")

pytestmark = pytest.mark.skipif(
    not (SUPABASE_URL and PUB_KEY and SEC_KEY),
    reason="NOT RUN: Supabase credentials not present in environment",
)


def _sign_in(email: str, password: str = SEED_PASSWORD) -> tuple[str, str]:
    r = httpx.post(
        f"{SUPABASE_URL}/auth/v1/token?grant_type=password",
        headers={"apikey": PUB_KEY, "Content-Type": "application/json"},
        json={"email": email, "password": password},
        timeout=20,
    )
    assert r.status_code == 200, f"sign-in failed for {email}: {r.status_code} {r.text[:200]}"
    data = r.json()
    return data["access_token"], data["user"]["id"]


def _api(token: str, method: str, path: str, **kw) -> httpx.Response:
    headers = {"Authorization": f"Bearer {token}"}
    return httpx.request(method, f"{API_BASE}{path}", headers=headers, timeout=20, **kw)


def _rest(token: str, method: str, path: str, **kw) -> httpx.Response:
    headers = {"apikey": PUB_KEY, "Authorization": f"Bearer {token}"}
    return httpx.request(method, f"{SUPABASE_URL}/rest/v1{path}", headers=headers, timeout=20, **kw)


def test_live_auth_and_me_all_roles():
    roles = [
        ("consumer@demo.power", "consumer"),
        ("consumer2@demo.power", "consumer"),
        ("grievance@demo.power", "grievance"),
        ("worker@demo.power", "fieldworker"),
        ("worker2@demo.power", "fieldworker"),
        ("admin@demo.power", "authority"),
        ("analytics@demo.power", "analyst"),
    ]
    for email, expected_role in roles:
        token, uid = _sign_in(email)
        r = _api(token, "GET", "/api/v1/me")
        assert r.status_code == 200, f"/me failed for {email}: {r.status_code} {r.text[:200]}"
        body = r.json()
        assert body["id"] == uid
        assert body["role"] == expected_role
        assert body["email"].lower() == email.lower()


def test_live_rls_isolation_and_write_denial():
    tok_c1, uid_c1 = _sign_in("consumer@demo.power")
    tok_c2, uid_c2 = _sign_in("consumer2@demo.power")
    tok_w1, uid_w1 = _sign_in("worker@demo.power")
    tok_a, _ = _sign_in("admin@demo.power")

    # Consumer 1 sees only own profile, own tickets, own notifications
    p1 = _rest(tok_c1, "GET", "/profiles?select=id")
    assert p1.status_code == 200, p1.text[:200]
    assert {row["id"] for row in p1.json()} == {uid_c1}

    t1 = _rest(tok_c1, "GET", "/tickets?select=id,consumer_id")
    assert t1.status_code == 200, t1.text[:200]
    assert all(row["consumer_id"] == uid_c1 for row in t1.json())

    t2 = _rest(tok_c2, "GET", "/tickets?select=id,consumer_id")
    assert t2.status_code == 200, t2.text[:200]
    assert all(row["consumer_id"] == uid_c2 for row in t2.json())

    # Fieldworker sees only assigned tickets
    tw1 = _rest(tok_w1, "GET", "/tickets?select=id,assigned_worker_id")
    assert tw1.status_code == 200, tw1.text[:200]
    assert all(row["assigned_worker_id"] == uid_w1 for row in tw1.json())

    # Direct writes by authenticated users must be denied (RLS)
    w = _rest(tok_c1, "POST", "/tickets", json={"ticket_no": "TKT-BAD", "description": "bypass"})
    assert w.status_code in (401, 403), f"expected write denial, got {w.status_code} {w.text[:200]}"

    # Direct RPC call to transition_ticket must be denied for authenticated users
    rpc = _rest(tok_a, "POST", "/rpc/transition_ticket", json={})
    assert rpc.status_code in (401, 403, 404), f"expected RPC denial, got {rpc.status_code}"


def test_live_api_consumer_summary_and_ps2():
    tok_c1, _ = _sign_in("consumer@demo.power")
    tok_an, _ = _sign_in("analytics@demo.power")

    s = _api(tok_c1, "GET", "/api/v1/consumers/me/summary")
    assert s.status_code == 200, s.text[:200]
    assert s.json()["consumer_alias"] == "M001"

    u = _api(tok_c1, "GET", "/api/v1/consumers/me/usage?granularity=daily")
    assert u.status_code == 200, u.text[:200]
    assert len(u.json()["points"]) >= 1

    da = _api(tok_an, "GET", "/api/v1/dashboard/analyst")
    assert da.status_code == 200, da.text[:200]
    assert da.json()["meters_total"] >= 1
    assert da.json()["segment_counts"]
