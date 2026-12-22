"""Unit tests for admin user management, meter approvals, consumer endpoints,
support requests, department reports, and meter simulator."""
from __future__ import annotations

from backend.app.main import app
from backend.app.services.simulator import _next_reading
from backend.tests.conftest import as_user
import random


def test_admin_create_update_deactivate_and_guards(client, repo, world):
    auth = as_user(client, app, repo, world["auth"])
    cons = as_user(client, app, repo, world["consA"])

    # Non-authority gets 403
    assert cons.get("/api/v1/admin/users").status_code == 403
    assert cons.post("/api/v1/admin/users", json={
        "full_name": "X", "email": "x@powermonitor.example", "role": "consumer"
    }).status_code == 403

    # Create one user of each role
    created = {}
    for role in ("consumer", "fieldworker", "analyst", "grievance", "authority"):
        r = auth.post("/api/v1/admin/users", json={
            "full_name": f"New {role}",
            "email": f"new.{role}@powermonitor.example",
            "role": role,
            "division_id": "DIV-BBSR-N",
            "generate_readings": False,
        })
        assert r.status_code == 201, r.text
        body = r.json()
        assert body["role"] == role
        assert body["temp_password"]
        if role == "consumer":
            assert body["consumer_alias"]
        else:
            assert body["employee_id"]
        created[role] = body["id"]

    # Cannot deactivate self
    r_self = auth.patch(f"/api/v1/admin/users/{world['auth']}", json={"active": False})
    assert r_self.status_code == 409

    # Deactivate new fieldworker -> 200 & audit logged
    r_deact = auth.patch(f"/api/v1/admin/users/{created['fieldworker']}", json={"active": False})
    assert r_deact.status_code == 200 and r_deact.json()["active"] is False

    # Deactivated user gets 403 on /me
    fw_deact = as_user(client, app, repo, created["fieldworker"])
    assert fw_deact.get("/api/v1/me").status_code == 403

    # Cannot deactivate last active authority
    r_deact_new_auth = auth.patch(f"/api/v1/admin/users/{created['authority']}", json={"active": False})
    assert r_deact_new_auth.status_code == 200
    assert len(auth.get("/api/v1/admin/audit").json()) >= 7


def test_meter_registration_and_authority_approval(client, repo, world):
    cons = as_user(client, app, repo, world["consB"])
    auth = as_user(client, app, repo, world["auth"])

    r = cons.post("/api/v1/meters/register", json={
        "meter_alias": "M099", "division_id": "DIV-BBSR-S", "tariff": "domestic"
    })
    assert r.status_code == 201 and r.json()["approved"] is False

    pending = auth.get("/api/v1/admin/meters?status=pending").json()
    assert any(m["meter_alias"] == "M099" for m in pending)

    r_app = auth.post("/api/v1/admin/meters/M099/approve", json={"note": "Verified"})
    assert r_app.status_code == 200 and r_app.json()["approved"] is True
    assert any(n["title"] == "Meter approved" for n in repo.list_notifications(world["consB"]))


def test_consumer_billing_comparisons_readings_and_support(client, repo, world):
    cons = as_user(client, app, repo, world["consA"])
    fw = as_user(client, app, repo, world["w1"])

    assert cons.get("/api/v1/consumers/me/billing").status_code == 200
    assert cons.get("/api/v1/consumers/me/comparisons").status_code == 200
    rd = cons.get("/api/v1/consumers/me/readings")
    assert rd.status_code == 200 and len(rd.json()["readings"]) == 10

    sr = cons.post("/api/v1/support-requests", json={
        "category": "billing", "subject": "Bill check", "message": "Please verify slab"
    })
    assert sr.status_code == 201
    assert len(cons.get("/api/v1/support-requests").json()) == 1

    dr = fw.post("/api/v1/department-reports", json={
        "report_type": "feeder_inspection", "title": "DT-01", "body": "All normal"
    })
    assert dr.status_code == 201
    assert len(fw.get("/api/v1/department-reports").json()) == 1
    assert cons.get("/api/v1/department-reports").status_code == 403


def test_simulator_generates_reading():
    row = _next_reading({"meter_alias": "M001", "profile_kind": "flatline"}, None, random.Random(1))
    assert row["meter_alias"] == "M001"
    assert row["kwh"] == 0.125
    assert row["voltage"] == 230.0
