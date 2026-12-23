"""Ticket routes — create/list/get/actions/override. JWT required."""
from __future__ import annotations

import time
from collections import defaultdict, deque
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from starlette.concurrency import run_in_threadpool

from backend.app.core.security import Principal, get_principal, require_roles
from backend.app.models.schemas import TicketActionIn, TicketIn, TicketOut
from backend.app.repos.base import TicketTransitionError
from backend.app.services.ml_registry import ModelUnavailable

router = APIRouter(prefix="/api/v1", tags=["tickets"])

# simple in-memory rate limit for POST /tickets (per user)
_hits: dict[str, deque] = defaultdict(deque)
RATE_WINDOW = 60.0


def _rate_limit(user_id: str, per_min: int) -> None:
    now = time.monotonic()
    q = _hits[user_id]
    while q and now - q[0] > RATE_WINDOW:
        q.popleft()
    if len(q) >= per_min:
        raise HTTPException(429, "Rate limit exceeded — try again shortly")
    q.append(now)


def _repo(request: Request):
    return request.app.state.repo


def _ml(request: Request):
    return request.app.state.ml


def _enrich(repo, t: dict) -> dict:
    """Add display-friendly fields resolved from profiles."""
    t = dict(t)
    cp = repo.get_profile(t.get("consumer_id")) if t.get("consumer_id") else None
    wp = repo.get_profile(t.get("assigned_worker_id")) if t.get("assigned_worker_id") else None
    t["consumer_alias"] = (cp or {}).get("consumer_alias")
    t["assigned_worker"] = (wp or {}).get("employee_id")
    return t


def _resolve_ticket(repo, ticket_id: str) -> dict | None:
    """Accept either the uuid id or the TKT-0001-style ticket_no."""
    t = repo.get_ticket(ticket_id)
    if t is None:
        t = repo.get_ticket_by_no(ticket_id)
    return t


def _resolve_worker(repo, worker_ref: str) -> str | None:
    """worker_id may be a profile uuid or an employee_id like PM-4082."""
    if not worker_ref:
        return None
    for p in repo.list_profiles():
        if str(p.get("id")) == worker_ref or p.get("employee_id") == worker_ref:
            return str(p["id"])
    return None


def _resolve_consumer(repo, alias: str) -> str | None:
    for p in repo.list_profiles(role="consumer"):
        if p.get("consumer_alias") == alias:
            return str(p["id"])
    return None


def _same(a, b) -> bool:
    return a is not None and b is not None and str(a) == str(b)


def _ticket_visible(repo, p: Principal, t: dict) -> bool:
    """Server-side row filter mirroring RLS."""
    if p.role in ("authority", "analyst"):
        return True
    if p.role == "consumer":
        return _same(t.get("consumer_id"), p.id)
    if p.role == "fieldworker":
        return _same(t.get("assigned_worker_id"), p.id)
    if p.role == "grievance":
        if _same(t.get("consumer_id"), p.id) or _same(t.get("assigned_worker_id"), p.id):
            return True
        cp = repo.get_profile(t.get("consumer_id")) if t.get("consumer_id") else None
        wp = repo.get_profile(t.get("assigned_worker_id")) if t.get("assigned_worker_id") else None
        return bool((cp and cp.get("division_id") == p.division_id)
                    or (wp and wp.get("division_id") == p.division_id))
    return False


@router.post("/tickets", response_model=TicketOut, status_code=201)
async def create_ticket(body: TicketIn, request: Request,
                        p: Principal = Depends(get_principal)):
    if p.role != "consumer":
        raise HTTPException(403, "Only consumers can create tickets")
    settings = request.app.state.settings
    _rate_limit(p.id, settings.rate_limit_tickets_per_min)
    repo = _repo(request)

    # ML prediction (503 if models missing — never silent fake)
    ml_fields = {
        "complaint_date": body.complaint_date or datetime.now(timezone.utc).date().isoformat(),
        "complaint_time": body.complaint_time or datetime.now(timezone.utc).strftime("%H:%M:%S"),
        "source": body.source or "", "circle_name": body.circle_name or "",
        "division_name": body.division_name or "", "sub_division_name": body.sub_division_name or "",
        "section_name": body.section_name or "", "segment_rural_urban": body.segment_rural_urban or "",
        "category": body.category or body.complaint_type or "",
        "complaint_words": body.complaint_words or body.description[:500],
        "fallen_live_wire": body.fallen_live_wire,
    }
    try:
        pred = await run_in_threadpool(_ml(request).predict_complaint, ml_fields)
    except ModelUnavailable as e:
        raise HTTPException(503, str(e))
    except Exception:
        pred = {}  # model internals failed — store ticket without ML fields

    priority = "red" if pred.get("critical_facility") or body.fallen_live_wire else (
        "yellow" if (pred.get("priority_score") or 0) >= 60.0 else "green")

    fields = {
        "consumer_id": p.id,
        "meter_alias": body.meter_alias or p.consumer_alias,
        "channel": body.channel,
        "subject": body.subject or "",
        "description": body.description,
        "complaint_type": body.complaint_type,
        "predicted_type": pred.get("predicted_type"),
        "confidence": pred.get("confidence"),
        "priority": priority,
        "office": pred.get("predicted_office"),
        "predicted_hours": pred.get("predicted_hours"),
        "critical_facility": bool(pred.get("critical_facility") or body.fallen_live_wire),
        "model_version": pred.get("model_version"),
        "is_synthetic": request.app.state.settings.data_mode == "synthetic",
    }
    t = repo.create_ticket(fields)
    return TicketOut(**_enrich(repo, t))


@router.get("/tickets", response_model=list[TicketOut])
def list_tickets(request: Request, p: Principal = Depends(get_principal),
                 status: str | None = None, priority: str | None = None,
                 consumer_alias: str | None = None,
                 limit: int = Query(100, le=500), offset: int = 0):
    repo = _repo(request)
    if p.role == "consumer":
        tickets = [t for t in repo.list_tickets({}) if _same(t.get("consumer_id"), p.id)]
    elif p.role == "fieldworker":
        tickets = [t for t in repo.list_tickets({}) if _same(t.get("assigned_worker_id"), p.id)]
    elif p.role == "grievance":
        tickets = [t for t in repo.list_tickets({}) if _ticket_visible(repo, p, t)]
    else:  # authority, analyst
        tickets = repo.list_tickets({})
    if consumer_alias:
        cid = _resolve_consumer(repo, consumer_alias)
        tickets = [t for t in tickets if cid and _same(t.get("consumer_id"), cid)]
    if status:
        tickets = [t for t in tickets if t.get("status") == status]
    if priority:
        tickets = [t for t in tickets if t.get("priority") == priority]
    return [TicketOut(**_enrich(repo, t)) for t in tickets[offset:offset + limit]]


@router.get("/tickets/{ticket_id}", response_model=TicketOut)
def get_ticket(ticket_id: str, request: Request, p: Principal = Depends(get_principal)):
    repo = _repo(request)
    t = _resolve_ticket(repo, ticket_id)
    if t is None or not _ticket_visible(repo, p, t):
        raise HTTPException(404, "Ticket not found")
    return TicketOut(**_enrich(repo, t))


_ACTION_MAP = {
    "assign": "assign", "accept": "accept", "start": "start",
    "unable": "unable", "reassign": "reassign",
    "worker-confirm": "worker-confirm",
    "consumer-confirm": "consumer-confirm",
}


@router.post("/tickets/{ticket_id}/{action}", response_model=TicketOut)
def ticket_action(ticket_id: str, action: str, body: TicketActionIn,
                  request: Request, p: Principal = Depends(get_principal)):
    if action == "override":
        return _override(ticket_id, body, request, p)
    if action not in _ACTION_MAP:
        raise HTTPException(404, "Unknown action")
    repo = _repo(request)
    t0 = _resolve_ticket(repo, ticket_id)
    if t0 is None or not _ticket_visible(repo, p, t0):
        raise HTTPException(404, "Ticket not found")
    ticket_id = t0["id"]
    payload = {"note": body.note or ""}
    if action in ("assign", "reassign"):
        if not body.worker_id:
            raise HTTPException(422, "worker_id required")
        wid = _resolve_worker(repo, body.worker_id)
        if wid is None:
            raise HTTPException(422, "unknown worker")
        payload["worker_id"] = wid
    try:
        t = repo.transition_ticket(ticket_id, p.id, _ACTION_MAP[action], payload)
    except TicketTransitionError as e:
        status = {"P0002": 404, "P0003": 403, "P0004": 409, "P0005": 422}.get(e.code, 400)
        raise HTTPException(status, e.message)
    return TicketOut(**_enrich(repo, t))


def _override(ticket_id: str, body: TicketActionIn, request: Request, p: Principal):
    if p.role != "grievance":
        raise HTTPException(403, "Only grievance officers can override")
    repo = _repo(request)
    t0 = _resolve_ticket(repo, ticket_id)
    if t0 is None or not _ticket_visible(repo, p, t0):
        raise HTTPException(404, "Ticket not found")
    ticket_id = t0["id"]
    fields = {"officer_override": True}
    if body.predicted_type is not None:
        fields["predicted_type"] = body.predicted_type
        fields["complaint_type"] = body.predicted_type
    if body.office is not None:
        fields["office"] = body.office
    if body.priority is not None:
        fields["priority"] = body.priority
    t = repo.update_ticket_fields(ticket_id, fields)
    if t0.get("consumer_id"):
        repo.create_notification(t0["consumer_id"], "Complaint updated",
                                 f"{t0['ticket_no']} triage updated by officer", ticket_id)
    return TicketOut(**_enrich(repo, t))
