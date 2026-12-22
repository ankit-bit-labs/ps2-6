"""Authority-only admin routes: user management + meter registration approval."""
from __future__ import annotations

import secrets
import string
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request

from backend.app.core.security import Principal, invalidate_profile_cache, require_roles
from backend.app.models.schemas import (
    AdminUserCreateIn, AdminUserOut, AdminUserUpdateIn, MeterDecisionIn,
)

router = APIRouter(prefix="/api/v1/admin", tags=["admin"])

_ADMIN_HITS: dict[str, deque] = defaultdict(deque)
_EMP_PREFIX = {
    "fieldworker": "PM",
    "grievance": "EMP-G",
    "analyst": "EMP-AN",
    "authority": "EMP-A",
}


def _rate_limit(actor_id: str, limit: int) -> None:
    now = time.monotonic()
    q = _ADMIN_HITS[actor_id]
    while q and now - q[0] > 60.0:
        q.popleft()
    if len(q) >= limit:
        raise HTTPException(429, "Admin rate limit exceeded — try again shortly")
    q.append(now)


def _gen_password() -> str:
    alphabet = string.ascii_letters + string.digits + "!@#$%"
    return "Pm!" + "".join(secrets.choice(alphabet) for _ in range(11))


def _next_employee_id(repo, role: str) -> str | None:
    prefix = _EMP_PREFIX.get(role)
    if not prefix:
        return None
    existing = [p.get("employee_id") or "" for p in repo.list_profiles(role=role)]
    nums = []
    for eid in existing:
        if eid.startswith(prefix):
            tail = eid[len(prefix):].lstrip("-")
            if tail.isdigit():
                nums.append(int(tail))
    if role == "fieldworker":
        nxt = max(nums, default=4081) + 1
        return f"PM-{nxt}"
    nxt = max(nums, default=0) + 1
    return f"{prefix}{nxt:02d}"


def _next_meter_alias(repo) -> str:
    existing = [m.get("meter_alias") or "" for m in repo.list_meters(approved_only=False, limit=500)]
    nums = [int(a[1:]) for a in existing if a.startswith("M") and a[1:].isdigit()]
    return f"M{max(nums, default=0) + 1:03d}"


@router.get("/users", response_model=list[AdminUserOut])
def list_users(request: Request,
               p: Principal = Depends(require_roles("authority")),
               role: str | None = None,
               q: str | None = None):
    repo = request.app.state.repo
    rows = repo.list_profiles(role=role)
    emails = repo.admin_list_auth_emails() if hasattr(repo, "admin_list_auth_emails") else {}
    out = []
    needle = (q or "").strip().lower()
    for r in rows:
        email = r.get("email") or emails.get(str(r["id"]), "")
        if needle and needle not in (r.get("full_name") or "").lower() \
           and needle not in email.lower() \
           and needle not in (r.get("employee_id") or "").lower() \
           and needle not in (r.get("consumer_alias") or "").lower():
            continue
        out.append(AdminUserOut(
            id=str(r["id"]),
            email=email,
            role=r["role"],
            full_name=r.get("full_name") or "",
            employee_id=r.get("employee_id"),
            consumer_alias=r.get("consumer_alias"),
            division_id=r.get("division_id"),
            phone=r.get("phone"),
            active=bool(r.get("active", True)),
            created_at=str(r.get("created_at")) if r.get("created_at") else None,
        ))
    return out


@router.post("/users", response_model=AdminUserOut, status_code=201)
def create_user(body: AdminUserCreateIn, request: Request,
                p: Principal = Depends(require_roles("authority"))):
    settings = request.app.state.settings
    _rate_limit(p.id, getattr(settings, "rate_limit_admin_per_min", 30))
    repo = request.app.state.repo
    temp_pw = _gen_password()
    try:
        uid = repo.admin_create_auth_user(body.email.strip(), temp_pw, body.full_name.strip())
    except Exception as e:
        raise HTTPException(409, f"Could not create auth user: {e}")

    emp_id = _next_employee_id(repo, body.role)
    alias = _next_meter_alias(repo) if body.role == "consumer" else None
    is_test = settings.data_mode == "synthetic" and body.email.endswith(".test")

    prof = repo.create_profile({
        "id": uid,
        "role": body.role,
        "full_name": body.full_name.strip(),
        "employee_id": emp_id,
        "consumer_alias": alias,
        "division_id": body.division_id,
        "phone": body.phone,
        "active": True,
        "language": "en",
        "is_test": is_test,
    })

    if body.role == "consumer" and alias:
        repo.create_meter({
            "meter_alias": alias,
            "consumer_id": uid,
            "has_smart_meter": True,
            "approved": body.meter_approved,
            "registration_status": "approved" if body.meter_approved else "pending",
            "registered_by": p.id,
            "division_id": body.division_id or "DIV-BBSR-N",
            "tariff": "domestic",
            "category": "DOM_OTH",
            "contract_load_kw": 5.0,
            "profile_kind": "normal_medium",
            "is_synthetic": True,
            "is_test": is_test,
        })
        if body.generate_readings and body.meter_approved:
            now_utc = datetime.now(timezone.utc).replace(second=0, microsecond=0)
            now_utc = now_utc - timedelta(minutes=now_utc.minute % 15)
            start = now_utc - timedelta(days=7)
            rows = []
            for step in range(7 * 96):
                ts = start + timedelta(minutes=15 * step)
                kwh = round(0.14 * (1.5 if 17 <= ts.hour <= 22 else 0.7), 4)
                rows.append({
                    "meter_alias": alias,
                    "interval_end": ts.isoformat(),
                    "kwh": kwh,
                    "voltage": 230.0,
                    "current": round((kwh * 4000.0) / (230.0 * 0.92), 3),
                    "is_synthetic": True,
                })
            repo.append_readings(rows)

    repo.create_admin_audit(p.id, uid, "create_user", {
        "role": body.role, "division_id": body.division_id, "consumer_alias": alias, "employee_id": emp_id,
    })
    return AdminUserOut(
        id=uid,
        email=body.email.strip(),
        role=prof["role"],
        full_name=prof["full_name"],
        employee_id=emp_id,
        consumer_alias=alias,
        division_id=prof.get("division_id"),
        phone=prof.get("phone"),
        active=True,
        created_at=str(prof.get("created_at")) if prof.get("created_at") else None,
        temp_password=temp_pw,
    )


@router.patch("/users/{user_id}", response_model=AdminUserOut)
def update_user(user_id: str, body: AdminUserUpdateIn, request: Request,
                p: Principal = Depends(require_roles("authority"))):
    settings = request.app.state.settings
    _rate_limit(p.id, getattr(settings, "rate_limit_admin_per_min", 30))
    repo = request.app.state.repo
    target = repo.get_profile(user_id)
    if target is None:
        raise HTTPException(404, "User not found")

    if body.active is False:
        if str(target["id"]) == p.id:
            raise HTTPException(409, "Cannot deactivate your own account")
        if target["role"] == "authority":
            active_auths = [u for u in repo.list_profiles(role="authority") if u.get("active", True)]
            if len(active_auths) <= 1:
                raise HTTPException(409, "Cannot deactivate the last active authority account")

    patch = {}
    for k in ("full_name", "role", "division_id", "phone", "active"):
        val = getattr(body, k)
        if val is not None:
            patch[k] = val
    if not patch:
        raise HTTPException(422, "No fields to update")

    updated = repo.update_profile(user_id, patch)
    if body.active is not None:
        repo.admin_set_auth_ban(user_id, banned=not body.active)
        invalidate_profile_cache(user_id)

    repo.create_admin_audit(p.id, user_id, "update_user", patch)
    emails = repo.admin_list_auth_emails() if hasattr(repo, "admin_list_auth_emails") else {}
    return AdminUserOut(
        id=str(updated["id"]),
        email=updated.get("email") or emails.get(user_id, ""),
        role=updated["role"],
        full_name=updated.get("full_name") or "",
        employee_id=updated.get("employee_id"),
        consumer_alias=updated.get("consumer_alias"),
        division_id=updated.get("division_id"),
        phone=updated.get("phone"),
        active=bool(updated.get("active", True)),
        created_at=str(updated.get("created_at")) if updated.get("created_at") else None,
    )


@router.get("/meters")
def list_meters_admin(request: Request,
                      p: Principal = Depends(require_roles("authority")),
                      status: str | None = Query(default=None)):
    return request.app.state.repo.list_meters(approved_only=False, registration_status=status, limit=500)


@router.post("/meters/{meter_alias}/approve")
def approve_meter(meter_alias: str, request: Request,
                  body: MeterDecisionIn | None = None,
                  p: Principal = Depends(require_roles("authority"))):
    repo = request.app.state.repo
    m = repo.get_meter(meter_alias)
    if m is None:
        raise HTTPException(404, "Meter not found")
    updated = repo.update_meter(meter_alias, {"approved": True, "registration_status": "approved"})
    repo.create_admin_audit(p.id, m.get("consumer_id"), "approve_meter",
                            {"meter_alias": meter_alias, "note": (body.note if body else None)})
    if m.get("consumer_id"):
        repo.create_notification(m["consumer_id"], "Meter approved",
                                 f"Smart meter {meter_alias} has been approved and activated.")
    return updated


@router.post("/meters/{meter_alias}/reject")
def reject_meter(meter_alias: str, request: Request,
                 body: MeterDecisionIn | None = None,
                 p: Principal = Depends(require_roles("authority"))):
    repo = request.app.state.repo
    m = repo.get_meter(meter_alias)
    if m is None:
        raise HTTPException(404, "Meter not found")
    updated = repo.update_meter(meter_alias, {"approved": False, "registration_status": "rejected"})
    repo.create_admin_audit(p.id, m.get("consumer_id"), "reject_meter",
                            {"meter_alias": meter_alias, "note": (body.note if body else None)})
    if m.get("consumer_id"):
        repo.create_notification(m["consumer_id"], "Meter registration rejected",
                                 f"Smart meter {meter_alias} registration was rejected.")
    return updated


@router.get("/audit")
def list_audit(request: Request, p: Principal = Depends(require_roles("authority"))):
    return request.app.state.repo.list_admin_audit(limit=100)
