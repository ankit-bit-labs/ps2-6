"""Authorization matrix + data isolation + billing parity tests."""
from __future__ import annotations

import pytest

from backend.tests.conftest import as_user
from backend.app.main import app
from backend.app.services.billing import calculate_bill


def _mk(repo, **kw):
    return repo.add_ticket(description="x" * 5, status="pending", **kw)


def test_consumer_isolation(client, repo, world):
    ta = _mk(repo, consumer_id=world["consA"])
    tb = _mk(repo, consumer_id=world["consB"])
    ca = as_user(client, app, repo, world["consA"])
    # A sees own, not B's
    ids = {t["id"] for t in ca.get("/api/v1/tickets").json()}
    assert ta["id"] in ids and tb["id"] not in ids
    assert ca.get(f"/api/v1/tickets/{tb['id']}").status_code == 404
    # A cannot create as someone else (endpoint ignores body consumer_id)
    r = ca.post("/api/v1/tickets", json={"description": "hello there",
                                       "consumer_id": world["consB"]})
    assert r.status_code == 201
    assert r.json()["consumer_id"] == world["consA"]


def test_fieldworker_only_assigned(client, repo, world):
    t = _mk(repo, consumer_id=world["consA"])
    repo.tickets[t["id"]].update(status="assigned", assigned_worker_id=world["w1"])
    w1 = as_user(client, app, repo, world["w1"])
    w2 = as_user(client, app, repo, world["w2"])
    assert w1.get(f"/api/v1/tickets/{t['id']}").status_code == 200
    assert w2.get(f"/api/v1/tickets/{t['id']}").status_code == 404
    assert {x["id"] for x in w1.get("/api/v1/tickets").json()} == {t["id"]}
    assert w2.get("/api/v1/tickets").json() == []


def test_grievance_division_scope(client, repo, world):
    # consumer in DIV-02 -> grievance in DIV-01 must not see
    other_cons = repo.add_profile(role="consumer", consumer_alias="M009",
                                  division_id="DIV-02")
    t = _mk(repo, consumer_id=other_cons["id"])
    g = as_user(client, app, repo, world["grief"])
    ids = {x["id"] for x in g.get("/api/v1/tickets").json()}
    assert t["id"] not in ids
    assert g.get(f"/api/v1/tickets/{t['id']}").status_code == 404


def test_authority_analyst_readonly(client, repo, world):
    t = _mk(repo, consumer_id=world["consA"])
    a = as_user(client, app, repo, world["auth"])
    an = as_user(client, app, repo, world["analyst"])
    for c in (a, an):
        assert c.get("/api/v1/tickets").status_code == 200
        assert c.get(f"/api/v1/tickets/{t['id']}").status_code == 200
        assert c.get("/api/v1/dashboard/authority").status_code == 200
        assert c.post(f"/api/v1/tickets/{t['id']}/accept", json={}).status_code == 403
        assert c.post("/api/v1/tickets", json={"description": "nope nope"}).status_code == 403


def test_role_gates(client, repo, world):
    w = as_user(client, app, repo, world["w1"])
    assert w.get("/api/v1/dashboard/authority").status_code == 403
    c = as_user(client, app, repo, world["consA"])
    assert c.get("/api/v1/ps6/queue").status_code == 403
    assert c.get("/api/v1/dashboard/analyst").status_code == 403


def test_override_requires_grievance(client, repo, world):
    t = _mk(repo, consumer_id=world["consA"])
    repo.tickets[t["id"]].update(predicted_type="voltageFluctuation")
    a = as_user(client, app, repo, world["auth"])
    r = a.post(f"/api/v1/tickets/{t['id']}/override",
               json={"priority": "red", "predicted_type": "powerCut"})
    assert r.status_code == 403
    g = as_user(client, app, repo, world["grief"])
    r = g.post(f"/api/v1/tickets/{t['id']}/override",
               json={"priority": "red", "predicted_type": "powerCut"})
    assert r.status_code == 200
    body = r.json()
    assert body["priority"] == "red" and body["officer_override"] is True


# ---------- billing parity with the old frontend ----------

def test_bill_parity_with_frontend():
    # values verified against utils/consumerBilling.js behavior
    b = calculate_bill(0)
    assert b["total"] == 0 and b["fixedCharge"] == 0
    b = calculate_bill(50)
    # 50*3 = 150 energy; fixed 50; duty 6 -> 206
    assert b["total"] == 206.0, b
    assert b["slabs"][0]["units"] == 50 and b["slabs"][0]["amount"] == 150.0
    b = calculate_bill(100)
    # 50*3 + 50*4.8 = 150+240=390; +50 fixed; duty 15.6 -> 455.6
    assert b["total"] == 455.6, b
    b = calculate_bill(300)
    # 150 + 150*4.8=720 + 100*5.8=580 -> 1450; +50; duty 58 -> 1558
    assert b["total"] == 1558.0, b
    b = calculate_bill(500)
    # 150 + 720 + 200*5.8=1160 + 100*6.2=620 -> 2650; +50; duty 106 -> 2806
    assert b["total"] == 2806.0, b


def test_consumer_summary_bill(client, repo, world):
    c = as_user(client, app, repo, world["consA"])
    # 10 readings * 0.5 = 5 units today; cycle also 5 (all within 30d)
    r = c.get("/api/v1/consumers/me/summary")
    assert r.status_code == 200
    body = r.json()
    assert body["units_today"] == 5.0
    assert body["estimated_bill"]["units"] == 5.0
