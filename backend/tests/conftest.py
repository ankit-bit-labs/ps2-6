"""Backend unit tests — InMemoryRepo, no Supabase needed.

Run:  pytest backend/tests -v
"""
from __future__ import annotations

import sys
import uuid
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from fastapi import HTTPException, Request  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from backend.app.core import security  # noqa: E402
from backend.app.main import app  # noqa: E402
from backend.app.repos.memory import InMemoryRepo  # noqa: E402
from backend.app.services.billing import calculate_bill  # noqa: E402


@pytest.fixture()
def repo():
    return InMemoryRepo()


def _test_principal(request: Request) -> security.Principal:
    """Auth stand-in: reads the user id from X-Test-User header."""
    uid = request.headers.get("x-test-user")
    prof = request.app.state.repo.get_profile(uid) if uid else None
    if prof is None:
        raise HTTPException(401, "test auth: unknown user")
    if not prof.get("active", True):
        raise HTTPException(403, "Account deactivated")
    return security.Principal(
        id=prof["id"], email="t@t", role=prof["role"],
        full_name=prof.get("full_name", ""),
        employee_id=prof.get("employee_id"),
        consumer_alias=prof.get("consumer_alias"),
        division_id=prof.get("division_id"),
        language=prof.get("language", "en"))


class _UserClient:
    """TestClient wrapper that injects X-Test-User on every request."""

    def __init__(self, tc: TestClient, user_id: str):
        self._tc = tc
        self._uid = user_id

    def _req(self, method: str, url: str, **kw):
        headers = dict(kw.pop("headers", None) or {})
        headers["x-test-user"] = self._uid
        return getattr(self._tc, method)(url, headers=headers, **kw)

    def get(self, url, **kw):
        return self._req("get", url, **kw)

    def post(self, url, **kw):
        return self._req("post", url, **kw)

    def put(self, url, **kw):
        return self._req("put", url, **kw)

    def patch(self, url, **kw):
        return self._req("patch", url, **kw)

    def delete(self, url, **kw):
        return self._req("delete", url, **kw)


@pytest.fixture()
def client(repo):
    app.state.repo = repo
    app.state.settings = type("S", (), {"rate_limit_tickets_per_min": 100,
                                        "data_mode": "synthetic"})()
    app.state.ml = type("M", (), {"predict_complaint": staticmethod(lambda v: {
        "predicted_type": "voltageFluctuation", "predicted_office": "Cuttack North",
        "confidence": 0.9, "predicted_hours": 4.0, "priority_score": 40.0,
        "critical_facility": False, "priority_hint": None,
        "model_version": "test-v1"})})()
    app.dependency_overrides[security.get_principal] = _test_principal
    yield TestClient(app)
    app.dependency_overrides.pop(security.get_principal, None)


@pytest.fixture()
def world(repo):
    """Seed profiles: consumer A/B, 2 workers, grievance, authority, analyst."""
    ids = {k: str(uuid.uuid4()) for k in
           ["consA", "consB", "w1", "w2", "grief", "auth", "analyst"]}
    repo.add_profile(id=ids["consA"], role="consumer", full_name="Consumer A",
                     consumer_alias="M001", division_id="DIV-01")
    repo.add_profile(id=ids["consB"], role="consumer", full_name="Consumer B",
                     consumer_alias="M002", division_id="DIV-01")
    repo.add_profile(id=ids["w1"], role="fieldworker", full_name="Worker 1",
                     employee_id="PM-4082", division_id="DIV-01")
    repo.add_profile(id=ids["w2"], role="fieldworker", full_name="Worker 2",
                     employee_id="PM-4083", division_id="DIV-01")
    repo.add_profile(id=ids["grief"], role="grievance", full_name="Officer",
                     division_id="DIV-01")
    repo.add_profile(id=ids["auth"], role="authority", full_name="Admin")
    repo.add_profile(id=ids["analyst"], role="analyst", full_name="Analyst")
    repo.add_meter("M001", consumer_id=ids["consA"])
    repo.add_meter("M002", consumer_id=ids["consB"])
    for i in range(10):
        repo.add_reading("M001", f"2027-01-0{1 + i % 7}T{i % 24:02d}:00:00+00:00", 0.5)
    return ids


def as_user(client, app_module, repo, user_id):
    """Return a client authenticated as user_id (profile must exist in repo)."""
    assert repo.get_profile(user_id), f"no profile for {user_id}"
    return _UserClient(client, user_id)
