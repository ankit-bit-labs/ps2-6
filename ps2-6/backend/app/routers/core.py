"""Identity + consumer + notification + dashboard routes."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request

from backend.app.core.security import Principal, get_principal, require_roles
from backend.app.models.schemas import (
    ConsumerSummary, DepartmentReportIn, DepartmentReportOut, MeOut,
    MeterRegisterIn, NotificationOut, QueueItem, SupportRequestIn,
    SupportRequestOut, UsagePoint,
)
from backend.app.services.billing import calculate_bill

router = APIRouter(prefix="/api/v1", tags=["core"])


def _repo(request: Request):
    return request.app.state.repo


@router.get("/me", response_model=MeOut)
def me(request: Request, p: Principal = Depends(get_principal)):
    repo = _repo(request)
    meter_approved = True
    reg_status = "approved"
    if p.role == "consumer":
        meters = repo.meters_for_consumer(p.id)
        if not meters and p.consumer_alias:
            m = repo.get_meter(p.consumer_alias)
            meters = [m] if m else []
        if meters:
            meter_approved = bool(meters[0].get("approved", True))
            reg_status = meters[0].get("registration_status") or ("approved" if meter_approved else "pending")
        else:
            meter_approved = False
            reg_status = "unregistered"
    return MeOut(id=p.id, email=p.email, role=p.role, full_name=p.full_name,
                 employee_id=p.employee_id, consumer_alias=p.consumer_alias,
                 division_id=p.division_id, language=p.language,
                 active=p.active, phone=p.phone,
                 meter_approved=meter_approved, registration_status=reg_status)


@router.get("/divisions")
def divisions(request: Request, p: Principal = Depends(get_principal)):
    return _repo(request).list_divisions()


# ---------------- consumers ----------------

@router.get("/consumers/me/summary", response_model=ConsumerSummary)
def consumer_summary(request: Request, p: Principal = Depends(require_roles("consumer"))):
    repo = _repo(request)
    meters = repo.meters_for_consumer(p.id)
    if not meters and p.consumer_alias:
        m = repo.get_meter(p.consumer_alias)
        meters = [m] if m else []
    if not meters:
        raise HTTPException(404, "No meter for this consumer")
    m = meters[0]
    latest = repo.latest_reading(m["meter_alias"])
    # units today = sum of today's readings
    today = datetime.now(timezone.utc).date().isoformat()
    rows = repo.list_readings(m["meter_alias"], date_from=today)
    units_today = round(sum(float(r["kwh"]) for r in rows), 2)
    # cycle units ~ last 30 days
    from datetime import timedelta
    month_ago = (datetime.now(timezone.utc).date() - timedelta(days=30)).isoformat()
    cycle = repo.list_readings(m["meter_alias"], date_from=month_ago)
    units_cycle = round(sum(float(r["kwh"]) for r in cycle), 2)
    return ConsumerSummary(
        consumer_alias=m["meter_alias"],
        latest_reading_at=latest["interval_end"] if latest else None,
        units_today=units_today,
        units_cycle=units_cycle,
        estimated_bill=calculate_bill(units_cycle),
    )


@router.get("/consumers/me/usage")
def consumer_usage(request: Request, p: Principal = Depends(require_roles("consumer")),
                   granularity: Literal["15min", "daily", "monthly"] = "daily",
                   date_from: str | None = None, date_to: str | None = None):
    repo = _repo(request)
    meters = repo.meters_for_consumer(p.id)
    if not meters and p.consumer_alias:
        m = repo.get_meter(p.consumer_alias)
        meters = [m] if m else []
    if not meters:
        raise HTTPException(404, "No meter for this consumer")
    out = []
    for m in meters:
        for pt in repo.usage_series(m["meter_alias"], granularity, date_from, date_to):
            out.append({"meter_alias": m["meter_alias"], **pt})
    return {"granularity": granularity, "points": out}


@router.get("/consumers/me/billing")
def consumer_billing(request: Request, p: Principal = Depends(require_roles("consumer"))):
    repo = _repo(request)
    meters = repo.meters_for_consumer(p.id)
    if not meters and p.consumer_alias:
        m = repo.get_meter(p.consumer_alias)
        meters = [m] if m else []
    if not meters:
        raise HTTPException(404, "No meter for this consumer")
    alias = meters[0]["meter_alias"]
    history = repo.list_monthly_billing(alias) if hasattr(repo, "list_monthly_billing") else []
    return {"meter_alias": alias, "history": history}


@router.get("/consumers/me/comparisons")
def consumer_comparisons(request: Request, p: Principal = Depends(require_roles("consumer"))):
    repo = _repo(request)
    meters = repo.meters_for_consumer(p.id)
    if not meters and p.consumer_alias:
        m = repo.get_meter(p.consumer_alias)
        meters = [m] if m else []
    if not meters:
        raise HTTPException(404, "No meter for this consumer")
    m = meters[0]
    alias = m["meter_alias"]
    own_rows = repo.usage_series(alias, "daily", None, None)
    own_avg = round(sum(r["kwh"] for r in own_rows) / max(len(own_rows), 1), 2)
    div_id = m.get("division_id")
    peer_meters = [pm for pm in repo.list_meters(approved_only=True, limit=100)
                   if (not div_id or pm.get("division_id") == div_id)]
    peer_avgs = []
    for pm in peer_meters[:25]:
        pr = repo.usage_series(pm["meter_alias"], "daily", None, None)
        if pr:
            peer_avgs.append(sum(r["kwh"] for r in pr) / len(pr))
    peer_avg = round(sum(peer_avgs) / max(len(peer_avgs), 1), 2) if peer_avgs else own_avg
    return {
        "meter_alias": alias,
        "division_id": div_id,
        "own_daily_avg_kwh": own_avg,
        "division_daily_avg_kwh": peer_avg,
        "delta_pct": round(((own_avg - peer_avg) / max(peer_avg, 0.1)) * 100.0, 1),
    }


@router.get("/consumers/me/readings")
def consumer_readings(request: Request, p: Principal = Depends(require_roles("consumer")),
                      limit: int = Query(96, le=500)):
    repo = _repo(request)
    meters = repo.meters_for_consumer(p.id)
    if not meters and p.consumer_alias:
        m = repo.get_meter(p.consumer_alias)
        meters = [m] if m else []
    if not meters:
        raise HTTPException(404, "No meter for this consumer")
    rows = repo.list_readings(meters[0]["meter_alias"])
    return {"meter_alias": meters[0]["meter_alias"], "readings": list(reversed(rows[-limit:]))}


@router.post("/meters/register", status_code=201)
def register_meter(body: MeterRegisterIn, request: Request,
                   p: Principal = Depends(require_roles("consumer"))):
    repo = _repo(request)
    if repo.get_meter(body.meter_alias):
        raise HTTPException(409, "Meter alias already registered")
    row = repo.create_meter({
        "meter_alias": body.meter_alias,
        "consumer_id": p.id,
        "has_smart_meter": True,
        "approved": False,
        "registration_status": "pending",
        "registered_by": p.id,
        "division_id": body.division_id or p.division_id,
        "tariff": body.tariff,
        "category": body.category,
        "contract_load_kw": body.contract_load_kw,
        "is_synthetic": request.app.state.settings.data_mode == "synthetic",
    })
    return row


# ---------------- support requests & department reports ----------------

@router.get("/support-requests", response_model=list[SupportRequestOut])
def list_support_requests(request: Request, p: Principal = Depends(get_principal)):
    repo = _repo(request)
    uid = None if p.role in ("grievance", "authority", "analyst") else p.id
    return [SupportRequestOut(**r) for r in repo.list_support_requests(uid)]


@router.post("/support-requests", response_model=SupportRequestOut, status_code=201)
def create_support_request(body: SupportRequestIn, request: Request,
                           p: Principal = Depends(get_principal)):
    row = _repo(request).create_support_request({
        "user_id": p.id,
        "category": body.category,
        "subject": body.subject,
        "message": body.message,
        "is_synthetic": request.app.state.settings.data_mode == "synthetic",
    })
    return SupportRequestOut(**row)


@router.get("/department-reports", response_model=list[DepartmentReportOut])
def list_department_reports(request: Request, p: Principal = Depends(get_principal)):
    if p.role not in ("fieldworker", "grievance", "authority", "analyst"):
        raise HTTPException(403, "Not permitted")
    wid = p.id if p.role == "fieldworker" else None
    return [DepartmentReportOut(**r) for r in _repo(request).list_department_reports(wid)]


@router.post("/department-reports", response_model=DepartmentReportOut, status_code=201)
def create_department_report(body: DepartmentReportIn, request: Request,
                             p: Principal = Depends(require_roles("fieldworker"))):
    row = _repo(request).create_department_report({
        "worker_id": p.id,
        "ticket_id": body.ticket_id,
        "report_type": body.report_type,
        "title": body.title,
        "body": body.body,
        "division_id": p.division_id,
        "is_synthetic": request.app.state.settings.data_mode == "synthetic",
    })
    return DepartmentReportOut(**row)


# ---------------- notifications ----------------

@router.get("/notifications", response_model=list[NotificationOut])
def notifications(request: Request, p: Principal = Depends(get_principal),
                  unread_only: bool = False):
    return [NotificationOut(**n) for n in
            _repo(request).list_notifications(p.id, unread_only)]


@router.post("/notifications/{nid}/read", response_model=NotificationOut)
def mark_read(nid: str, request: Request, p: Principal = Depends(get_principal)):
    repo = _repo(request)
    if not repo.mark_notification_read(nid, p.id):
        raise HTTPException(404, "Notification not found")
    for n in repo.list_notifications(p.id):
        if n["id"] == nid:
            return NotificationOut(**n)
    raise HTTPException(404, "Notification not found")


# ---------------- dashboards ----------------

@router.get("/dashboard/authority")
def dashboard_authority(request: Request,
                        p: Principal = Depends(require_roles("authority", "analyst"))):
    tickets = _repo(request).list_tickets({})
    profiles_by_id = {pr["id"]: pr for pr in _repo(request).list_profiles()}
    by_status: dict[str, int] = {}
    by_priority: dict[str, int] = {}
    by_division: dict[str, int] = {}
    resolved = 0
    sla_breaches = 0
    res_hours = []
    now = datetime.now(timezone.utc)
    for t in tickets:
        by_status[t["status"]] = by_status.get(t["status"], 0) + 1
        by_priority[t["priority"]] = by_priority.get(t["priority"], 0) + 1
        cp = profiles_by_id.get(t.get("consumer_id") or "")
        div = (cp or {}).get("division_id") or "UNASSIGNED"
        by_division[div] = by_division.get(div, 0) + 1
        if t["consumer_confirmed"] and t["worker_confirmed"]:
            resolved += 1
        if t.get("sla_due_at") and t["status"] not in ("solved",) and \
                datetime.fromisoformat(str(t["sla_due_at"]).replace("Z", "+00:00")) < now:
            sla_breaches += 1
        if t.get("solved_at") and t.get("assigned_at"):
            try:
                a = datetime.fromisoformat(str(t["assigned_at"]).replace("Z", "+00:00"))
                s = datetime.fromisoformat(str(t["solved_at"]).replace("Z", "+00:00"))
                res_hours.append((s - a).total_seconds() / 3600)
            except Exception:
                pass
    return {
        "total": len(tickets), "by_status": by_status, "by_priority": by_priority,
        "by_division": by_division,
        "resolved_both_confirmed": resolved,
        "avg_resolution_hours": round(sum(res_hours) / len(res_hours), 2) if res_hours else None,
        "sla_breaches": sla_breaches,
    }


@router.get("/ps6/queue", response_model=list[QueueItem])
def ps6_queue(request: Request,
              p: Principal = Depends(require_roles("grievance", "authority", "analyst"))):
    """Ranked queue: pending+assigned tickets sorted by priority then SLA."""
    repo = _repo(request)
    tickets = [t for t in repo.list_tickets({})
               if t["status"] in ("pending", "assigned", "accepted", "in_progress",
                                  "unable_to_complete", "awaiting_consumer")]
    if p.role == "grievance":
        tickets = [t for t in tickets if _visible_grievance(repo, p, t)]
    pr = {"red": 0, "yellow": 1, "green": 2}
    tickets.sort(key=lambda t: (pr.get(t["priority"], 3),
                                t.get("sla_due_at") or "9999",
                                t.get("predicted_hours") or 9999))
    return [QueueItem(ticket_no=t["ticket_no"], priority=t["priority"],
                      predicted_hours=t.get("predicted_hours"), office=t.get("office"),
                      status=t["status"]) for t in tickets[:100]]


def _visible_grievance(repo, p, t):
    from backend.app.routers.tickets import _ticket_visible
    return _ticket_visible(repo, p, t)


@router.get("/dashboard/analyst")
def dashboard_analyst(request: Request,
                      p: Principal = Depends(require_roles("authority", "analyst"))):
    repo = _repo(request)
    anomalies = repo.ml_anomalies(flagged_only=True)
    segments = repo.ml_segments()
    segment_counts: dict[str, int] = {}
    for s in segments:
        key = s.get("segment_name") or s.get("segment_id") or "unknown"
        segment_counts[key] = segment_counts.get(key, 0) + 1
    meters = [repo.get_meter(a) for a in {s.get("meter_alias") for s in segments}]
    return {
        "flagged_anomalies": len(anomalies),
        "segment_counts": segment_counts,
        "meters_total": len([m for m in meters if m]),
    }
