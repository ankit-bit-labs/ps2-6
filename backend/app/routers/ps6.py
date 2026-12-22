"""PS6 complaint + ticket routes (moved from api.py).

POST /complaints runs the ML models AND the critical-facility rule.
Ticket routes serve the unified frontend demo flow.
Models load lazily on first request; all inputs are synthetic.
"""
from __future__ import annotations

import itertools
import json
import os
import threading
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd
from fastapi import APIRouter
from pydantic import BaseModel

from config import MODELS_DIR
from ps6.critical_rules import triage
from ps6.office_rules import office_for_type
from ps6.predict import load_all, predict_all
from ps6.type_model.predict import type_probabilities
from ps6.labels import COMPLAINT_TYPES
from ps6_demo import build_synthetic_history, features_for_row

router = APIRouter()
_state: dict = {}


def _load():
    if "arts" not in _state:
        final = MODELS_DIR.parent / "models_ps6_final"
        d = final if (final / "ps6_type_model.joblib").exists() else MODELS_DIR
        _state["arts"] = load_all(d)
        _state["hist"] = build_synthetic_history()
    return _state["arts"], _state["hist"]


class ComplaintIn(BaseModel):
    complaint_date: str
    complaint_time: str
    source: str = ""
    circle_name: str = ""
    division_name: str = ""
    sub_division_name: str = ""
    section_name: str = ""
    segment_rural_urban: str = ""
    category: str = ""
    consumer_ref: str = ""
    complaint_words: str = ""
    fallen_live_wire: bool = False


@router.post("/complaints")
def create_complaint(c: ComplaintIn):
    arts, hist = _load()
    vals = {
        "complaint_date": pd.Timestamp(c.complaint_date),
        "complaint_time": c.complaint_time,
        "source": c.source, "circle_name": c.circle_name,
        "division_name": c.division_name,
        "sub_division_name": c.sub_division_name,
        "section_name": c.section_name,
        "segment_rural_urban": c.segment_rural_urban,
        "category": c.category,
    }
    feat = features_for_row(vals, hist)
    out = predict_all(feat, arts)
    i = 0
    ptype = str(out["pred_type"][i])
    probs = type_probabilities(feat, arts["type"])[0]
    hours = float(out["pred_hours"][i])

    tri = triage(float(out["priority_score"][i]), c.consumer_ref,
                 c.complaint_words)
    crit = tri["critical"]

    is_critical = crit is not None
    live_wire = bool(c.fallen_live_wire)
    return {
        "pred_complaint_type": ptype,
        "pred_office": office_for_type(pd.Series([ptype])).iloc[0],
        "pred_resolution_hours": round(hours, 2),
        "predicted_impact": round(float(out["pred_impact"][i]), 3),
        "p_emergency": round(float(out["p_emergency"][i]), 4),
        "p_supply_issues": round(
            float(probs[COMPLAINT_TYPES.index("Supply Issues")]), 4),
        "model_priority_score": round(float(out["priority_score"][i]), 2),
        "priority_score": round(tri["priority_score"], 2),
        "tier": tri["tier"],
        "is_critical_facility": is_critical,
        "critical_reason": (crit["critical_reason"] if crit else None),
        "target_hours": (crit["target_hours"] if crit else round(hours, 2)),
        "emergency_flag": bool(is_critical or live_wire
                               or out["p_emergency"][i] >= 0.5),
        "safety_lane": bool(is_critical),
        "notify": (crit["notify"] if crit else None),
        "escalated_to_person": bool(live_wire or is_critical),
        "escalation_reason": (
            "fallen live wire" if live_wire
            else (crit["critical_reason"] if crit else None)),
        "model_estimate": {
            "priority_score": round(float(out["priority_score"][i]), 2),
            "resolution_hours": round(hours, 2),
            "used_for_target": not is_critical,
        },
    }


# ---------------------------------------------------------------------------
# Ticket / usage API for the unified frontend.
# Persisted to JSON so a restart keeps tickets. "solved" is set ONLY when BOTH
# consumer and worker confirmations are recorded (server-side rule).
# ---------------------------------------------------------------------------
TICKETS_FILE = Path(os.environ.get(
    "TICKETS_STORE", r"C:\Hackathon\work\tickets.json"))


def _load_tickets():
    try:
        if TICKETS_FILE.exists():
            data = json.loads(TICKETS_FILE.read_text())
            _tickets.update(data.get("tickets", {}))
            global _ticket_seq
            _ticket_seq = itertools.count(int(data.get("seq", len(_tickets) + 1)))
    except Exception:
        pass


def _save_tickets():
    try:
        TICKETS_FILE.parent.mkdir(parents=True, exist_ok=True)
        TICKETS_FILE.write_text(json.dumps(
            {"tickets": _tickets, "seq": next(_ticket_seq)}, indent=1))
    except Exception:
        pass


_tickets: dict[str, dict] = {}
_ticket_seq = itertools.count(1)
_lock = threading.Lock()
_load_tickets()

_USAGE = {
    "MTR-001": [18.2, 17.9, 19.4, 21.0, 23.5, 25.1, 22.8, 19.6, 18.4, 17.7,
                18.9, 20.3, 22.7, 24.9],
    "MTR-002": [12.1, 11.8, 12.6, 13.9, 15.2, 16.0, 14.8, 13.2, 12.4, 11.9,
                12.2, 13.1, 14.5, 15.8],
    "MTR-003": [31.0, 30.4, 32.2, 35.1, 38.6, 41.2, 37.9, 33.5, 31.8, 30.9,
                31.7, 33.4, 36.8, 39.5],
}


def _now():
    return datetime.now(timezone.utc).isoformat()


def _ticket_view(t):
    return {
        "id": t["id"], "consumer": t["consumer"],
        "category": t.get("category", ""), "subject": t.get("subject", ""),
        "description": t.get("description", ""), "status": t["status"],
        "assigned_worker": t.get("assigned_worker"),
        "consumer_confirmed": t.get("consumer_confirmed", False),
        "worker_confirmed": t.get("worker_confirmed", False),
        "created_at": t["created_at"], "updated_at": t["updated_at"],
    }


def _recompute(t):
    if t.get("consumer_confirmed") and t.get("worker_confirmed"):
        t["status"] = "solved"
    elif t.get("worker_confirmed") and not t.get("consumer_confirmed"):
        t["status"] = "awaiting_consumer"
    elif t.get("consumer_confirmed") and not t.get("worker_confirmed"):
        t["status"] = "awaiting_worker"
    elif t.get("assigned_worker"):
        t["status"] = "assigned"
    else:
        t["status"] = "open"
    t["updated_at"] = _now()


class TicketIn(BaseModel):
    consumer: str
    category: str = ""
    subject: str = ""
    description: str = ""


@router.get("/api/consumers/{alias}/usage")
def consumer_usage(alias: str):
    series = _USAGE.get(alias.upper(), _USAGE["MTR-001"])
    return {"alias": alias.upper(), "daily_kwh": series,
            "unit": "kWh", "source": "demo"}


@router.get("/api/tickets")
def list_tickets(status: str | None = None, consumer: str | None = None):
    with _lock:
        out = [_ticket_view(t) for t in _tickets.values()]
    if status:
        out = [t for t in out if t["status"] == status]
    if consumer:
        out = [t for t in out if t["consumer"] == consumer]
    return {"tickets": out, "count": len(out)}


@router.post("/api/tickets", status_code=201)
def create_ticket(body: TicketIn):
    with _lock:
        tid = f"TKT-{next(_ticket_seq):04d}"
        t = {
            "id": tid, "consumer": body.consumer, "category": body.category,
            "subject": body.subject, "description": body.description,
            "status": "open", "assigned_worker": None,
            "consumer_confirmed": False, "worker_confirmed": False,
            "created_at": _now(), "updated_at": _now(),
        }
        _tickets[tid] = t
        _save_tickets()
        return _ticket_view(t)


@router.post("/api/tickets/{tid}/assign/{worker}")
def assign_ticket(tid: str, worker: str):
    with _lock:
        t = _tickets.get(tid)
        if t is None:
            return {"error": "not_found"}, 404
        t["assigned_worker"] = worker
        _recompute(t)
        _save_tickets()
        return _ticket_view(t)


@router.post("/api/tickets/{tid}/confirm/{party}")
def confirm_ticket(tid: str, party: str):
    if party not in ("consumer", "worker"):
        return {"error": "party must be consumer|worker"}, 400
    with _lock:
        t = _tickets.get(tid)
        if t is None:
            return {"error": "not_found"}, 404
        key = "consumer_confirmed" if party == "consumer" else "worker_confirmed"
        t[key] = True
        _recompute(t)
        _save_tickets()
        return _ticket_view(t)
