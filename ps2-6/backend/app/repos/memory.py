"""InMemoryRepo — implements the Repository protocol in plain Python.

Used by unit tests and as a fallback when Supabase is not configured.
Mirrors the SQL transition_ticket() state machine exactly, including the
idempotent double-confirm and the solved-only-when-both-confirmed rule.
"""
from __future__ import annotations

import copy
import itertools
import uuid
from datetime import datetime, timezone

from backend.app.repos.base import TicketTransitionError

VALID = {
    "pending": {"assigned"},
    "assigned": {"accepted", "in_progress", "unable_to_complete", "awaiting_consumer", "solved"},
    "accepted": {"in_progress", "unable_to_complete", "awaiting_consumer", "solved"},
    "in_progress": {"unable_to_complete", "awaiting_consumer", "solved"},
    "unable_to_complete": {"assigned"},
    "awaiting_consumer": {"awaiting_worker", "solved"},
    "awaiting_worker": {"solved"},
    "solved": set(),
}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


class InMemoryRepo:
    def __init__(self):
        self.profiles: dict[str, dict] = {}
        self.meters: dict[str, dict] = {}
        self.readings: dict[tuple[str, str], dict] = {}
        self.tariffs: dict[str, list[dict]] = {"domestic": [
            {"ord": 1, "lower_kwh": 0, "upper_kwh": 50, "rate_rs": 3.0},
            {"ord": 2, "lower_kwh": 50, "upper_kwh": 200, "rate_rs": 4.8},
            {"ord": 3, "lower_kwh": 200, "upper_kwh": 400, "rate_rs": 5.8},
            {"ord": 4, "lower_kwh": 400, "upper_kwh": None, "rate_rs": 6.2},
        ]}
        self.tickets: dict[str, dict] = {}
        self.events: list[dict] = []
        self.notifications: dict[str, dict] = {}
        self._ml_forecasts: dict[tuple[str, str], dict] = {}
        self._ml_anomalies: dict[tuple[str, str], dict] = {}
        self._ml_segments: dict[str, dict] = {}
        self._segment_profiles: dict[str, dict] = {}
        self.divisions: dict[str, dict] = {
            "DIV-BBSR-N": {"id": "DIV-BBSR-N", "name": "Bhubaneswar North", "region": "Bhubaneswar"},
            "DIV-BBSR-S": {"id": "DIV-BBSR-S", "name": "Bhubaneswar South", "region": "Bhubaneswar"},
            "DIV-BBSR-C": {"id": "DIV-BBSR-C", "name": "Bhubaneswar Central", "region": "Bhubaneswar"},
            "DIV-BBSR-E": {"id": "DIV-BBSR-E", "name": "Bhubaneswar East", "region": "Bhubaneswar"},
        }
        self.monthly_billing: list[dict] = []
        self.meter_events: list[dict] = []
        self.support_requests: list[dict] = []
        self.department_reports: list[dict] = []
        self.admin_audit: list[dict] = []
        self.auth_users: dict[str, dict] = {}
        self._seq = itertools.count(1)

    # ---------- seed helpers (tests) ----------
    def add_profile(self, **kw) -> dict:
        p = {"id": kw.pop("id", str(uuid.uuid4())), "role": "consumer",
             "full_name": "", "employee_id": None, "consumer_alias": None,
             "division_id": None, "language": "en", "active": True,
             "phone": None, "email": "", "created_at": _now()}
        p.update(kw)
        self.profiles[p["id"]] = p
        return p

    def add_meter(self, alias: str, consumer_id=None, **kw) -> dict:
        m = {"meter_alias": alias, "consumer_id": consumer_id,
             "has_smart_meter": True, "approved": True,
             "registration_status": "approved" if kw.get("approved", True) else "pending",
             "division_id": None, "tariff": "domestic", "category": "DOM_OTH",
             "contract_load_kw": 5.0, "critical_facility": False,
             "profile_kind": "normal_medium", "is_synthetic": True,
             "registered_at": _now()}
        m.update(kw)
        self.meters[alias] = m
        return m

    def add_reading(self, alias: str, interval_end: str, kwh: float,
                    voltage: float = 230.0, current: float = 2.0) -> dict:
        r = {"meter_alias": alias, "interval_end": interval_end, "kwh": kwh,
             "voltage": voltage, "current": current}
        self.readings[(alias, interval_end)] = r
        return r

    def add_ticket(self, **kw) -> dict:
        t = {"id": str(uuid.uuid4()), "ticket_no": f"TKT-{next(self._seq):04d}",
             "consumer_id": None, "meter_alias": None, "channel": "web",
             "description": "", "complaint_type": None, "predicted_type": None,
             "confidence": None, "priority": "green", "office": None,
             "predicted_hours": None, "critical_facility": False,
             "status": "pending", "assigned_worker_id": None,
             "consumer_confirmed": False, "worker_confirmed": False,
             "model_version": None, "officer_override": False,
             "sla_due_at": None, "is_synthetic": True,
             "created_at": _now(), "assigned_at": None, "solved_at": None}
        t.update(kw)
        self.tickets[t["id"]] = t
        return t

    # ---------- profiles ----------
    def get_profile(self, user_id: str) -> dict | None:
        p = self.profiles.get(user_id)
        return copy.deepcopy(p) if p else None

    def list_profiles(self, role: str | None = None) -> list[dict]:
        out = [copy.deepcopy(p) for p in self.profiles.values()]
        if role:
            out = [p for p in out if p["role"] == role]
        return out

    # ---------- meters / readings ----------
    def get_meter(self, alias: str) -> dict | None:
        m = self.meters.get(alias)
        return copy.deepcopy(m) if m else None

    def meters_for_consumer(self, consumer_id: str) -> list[dict]:
        return [copy.deepcopy(m) for m in self.meters.values()
                if m.get("consumer_id") == consumer_id]

    def latest_reading(self, meter_alias: str) -> dict | None:
        rows = [r for (a, _), r in self.readings.items() if a == meter_alias]
        if not rows:
            return None
        return copy.deepcopy(max(rows, key=lambda r: r["interval_end"]))

    def list_readings(self, meter_alias: str, date_from=None, date_to=None) -> list[dict]:
        rows = [copy.deepcopy(r) for (a, _), r in self.readings.items() if a == meter_alias]
        if date_from:
            rows = [r for r in rows if r["interval_end"] >= str(date_from)]
        if date_to:
            rows = [r for r in rows if r["interval_end"] <= str(date_to)]
        return sorted(rows, key=lambda r: r["interval_end"])

    def usage_series(self, meter_alias: str, granularity: str, date_from, date_to) -> list[dict]:
        rows = self.list_readings(meter_alias, date_from, date_to)
        if granularity == "15min":
            return [{"interval_end": r["interval_end"], "kwh": r["kwh"]} for r in rows]
        # aggregate to day or month buckets
        buckets: dict[str, float] = {}
        for r in rows:
            key = r["interval_end"][:10] if granularity == "daily" else r["interval_end"][:7]
            buckets[key] = buckets.get(key, 0.0) + float(r["kwh"])
        return [{"bucket": k, "kwh": round(v, 4)} for k, v in sorted(buckets.items())]

    def tariff_slabs(self, tariff: str = "domestic") -> list[dict]:
        return copy.deepcopy(self.tariffs.get(tariff, []))

    # ---------- tickets ----------
    def next_ticket_no(self) -> str:
        n = max((int(t["ticket_no"].split("-")[1]) for t in self.tickets.values()
                 if t["ticket_no"].startswith("TKT-")), default=0) + 1
        return f"TKT-{n:04d}"

    def create_ticket(self, fields: dict) -> dict:
        t = self.add_ticket(ticket_no=self.next_ticket_no(), **fields)
        self._event(t["id"], None, "create", None, "pending", "created via api")
        return copy.deepcopy(t)

    def get_ticket(self, ticket_id: str) -> dict | None:
        t = self.tickets.get(ticket_id)
        return copy.deepcopy(t) if t else None

    def get_ticket_by_no(self, ticket_no: str) -> dict | None:
        for t in self.tickets.values():
            if t["ticket_no"] == ticket_no:
                return copy.deepcopy(t)
        return None

    def list_tickets(self, filters: dict | None = None) -> list[dict]:
        out = [copy.deepcopy(t) for t in self.tickets.values()]
        f = filters or {}
        for key in ("consumer_id", "assigned_worker_id", "status", "priority"):
            if f.get(key):
                out = [t for t in out if t.get(key) == f[key]]
        if f.get("division_id"):
            div_consumers = {p["id"] for p in self.profiles.values()
                             if p.get("division_id") == f["division_id"]}
            out = [t for t in out if t.get("consumer_id") in div_consumers
                   or t.get("assigned_worker_id") in div_consumers]
        return sorted(out, key=lambda t: t["created_at"], reverse=True)

    def _event(self, tid, actor, action, frm, to, note=""):
        self.events.append({"ticket_id": tid, "actor_id": actor, "action": action,
                            "from_status": frm, "to_status": to, "note": note,
                            "at": _now()})

    def _notify(self, user_id, title, body, ticket_id=None):
        if not user_id:
            return
        n = {"id": str(uuid.uuid4()), "user_id": user_id, "title": title,
             "body": body, "ticket_id": ticket_id, "read": False,
             "created_at": _now()}
        self.notifications[n["id"]] = n

    def transition_ticket(self, ticket_id: str, actor_id: str, action: str,
                          payload: dict | None = None) -> dict:
        payload = payload or {}
        t = self.tickets.get(ticket_id)
        if t is None:
            raise TicketTransitionError("P0002", "ticket not found")
        actor = self.profiles.get(actor_id)
        if actor is None:
            raise TicketTransitionError("P0001", "actor profile missing")
        role = actor["role"]

        # idempotent double-confirm
        if (action == "worker-confirm" and t["worker_confirmed"]) or \
           (action == "consumer-confirm" and t["consumer_confirmed"]):
            return copy.deepcopy(t)

        frm = t["status"]
        note = payload.get("note", "")

        def need(cond, code, msg):
            if not cond:
                raise TicketTransitionError(code, msg)

        if action == "assign":
            need(role == "grievance", "P0003", "forbidden")
            need(frm == "pending", "P0004", f"invalid transition {frm} -> assigned")
            wid = payload.get("worker_id")
            need(self.profiles.get(wid, {}).get("role") == "fieldworker", "P0003", "assignee must be fieldworker")
            t.update(status="assigned", assigned_worker_id=wid, assigned_at=_now())
            self._event(ticket_id, actor_id, "assign", frm, "assigned", note)
            self._notify(wid, "New work assigned", f"Ticket {t['ticket_no']} assigned to you", ticket_id)
        elif action == "accept":
            need(role == "fieldworker" and t["assigned_worker_id"] == actor_id, "P0003", "forbidden")
            need(frm == "assigned", "P0004", "invalid transition")
            t["status"] = "accepted"
            self._event(ticket_id, actor_id, "accept", frm, "accepted", note)
        elif action == "start":
            need(role == "fieldworker" and t["assigned_worker_id"] == actor_id, "P0003", "forbidden")
            need(frm in ("assigned", "accepted"), "P0004", "invalid transition")
            t["status"] = "in_progress"
            self._event(ticket_id, actor_id, "start", frm, "in_progress", note)
        elif action == "unable":
            need(role == "fieldworker" and t["assigned_worker_id"] == actor_id, "P0003", "forbidden")
            need(frm in ("assigned", "accepted", "in_progress"), "P0004", "invalid transition")
            need(bool(note), "P0005", "reason required")
            t["status"] = "unable_to_complete"
            self._event(ticket_id, actor_id, "unable", frm, "unable_to_complete", note)
            for p in self.profiles.values():
                if p["role"] == "grievance":
                    self._notify(p["id"], "Work cannot be completed",
                                 f"Ticket {t['ticket_no']}: {note}", ticket_id)
        elif action == "reassign":
            need(role == "grievance", "P0003", "forbidden")
            need(frm == "unable_to_complete", "P0004", "invalid transition")
            wid = payload.get("worker_id")
            need(self.profiles.get(wid, {}).get("role") == "fieldworker", "P0003", "assignee must be fieldworker")
            t.update(status="assigned", assigned_worker_id=wid, assigned_at=_now())
            self._event(ticket_id, actor_id, "reassign", frm, "assigned", note)
        elif action == "worker-confirm":
            need(role == "fieldworker" and t["assigned_worker_id"] == actor_id, "P0003", "forbidden")
            need(frm in ("assigned", "accepted", "in_progress"), "P0004", "invalid transition")
            t["worker_confirmed"] = True
            if t["consumer_confirmed"]:
                t["status"] = "solved"; t["solved_at"] = _now()
            else:
                t["status"] = "awaiting_consumer"
            self._event(ticket_id, actor_id, "worker-confirm", frm, t["status"], note)
            if t.get("consumer_id"):
                self._notify(t["consumer_id"], "Work marked done",
                             f"Please confirm resolution for {t['ticket_no']}", ticket_id)
        elif action == "consumer-confirm":
            need(role == "consumer" and t["consumer_id"] == actor_id, "P0003", "forbidden")
            need(frm == "awaiting_consumer", "P0004", "invalid transition")
            t["consumer_confirmed"] = True
            if t["worker_confirmed"]:
                t["status"] = "solved"; t["solved_at"] = _now()
            else:
                t["status"] = "awaiting_worker"
            self._event(ticket_id, actor_id, "consumer-confirm", frm, t["status"], note)
        else:
            raise TicketTransitionError("P0006", f"unknown action {action}")
        return copy.deepcopy(t)

    def update_ticket_fields(self, ticket_id: str, fields: dict) -> dict | None:
        t = self.tickets.get(ticket_id)
        if not t:
            return None
        t.update(fields)
        return copy.deepcopy(t)

    def ticket_events(self, ticket_id: str) -> list[dict]:
        return copy.deepcopy([e for e in self.events if e["ticket_id"] == ticket_id])

    # ---------- notifications ----------
    def list_notifications(self, user_id: str, unread_only: bool = False) -> list[dict]:
        out = [copy.deepcopy(n) for n in self.notifications.values()
               if n["user_id"] == user_id]
        if unread_only:
            out = [n for n in out if not n["read"]]
        return sorted(out, key=lambda n: n["created_at"], reverse=True)

    def mark_notification_read(self, notification_id: str, user_id: str) -> bool:
        n = self.notifications.get(notification_id)
        if not n or n["user_id"] != user_id:
            return False
        n["read"] = True
        return True

    def create_notification(self, user_id, title, body, ticket_id=None) -> dict:
        n = {"id": str(uuid.uuid4()), "user_id": user_id, "title": title,
             "body": body, "ticket_id": ticket_id, "read": False,
             "created_at": _now()}
        self.notifications[n["id"]] = n
        return copy.deepcopy(n)

    # ---------- ml ----------
    def ml_forecast(self, meter_alias: str, day) -> dict | None:
        if day is None:
            rows = [v for (a, _), v in self._ml_forecasts.items() if a == meter_alias]
            return copy.deepcopy(rows[0]) if rows else None
        v = self._ml_forecasts.get((meter_alias, str(day)[:10]))
        return copy.deepcopy(v) if v else None

    def ml_forecasts_for_meter(self, meter_alias: str, limit: int = 31) -> list[dict]:
        rows = [copy.deepcopy(v) for (a, _), v in self._ml_forecasts.items() if a == meter_alias]
        return sorted(rows, key=lambda r: r.get("day", ""))[:limit]

    def list_meters(self, approved_only: bool = True, limit: int = 500,
                    registration_status: str | None = None) -> list[dict]:
        out = [copy.deepcopy(m) for m in self.meters.values()
               if (not approved_only or m.get("approved", True))
               and (not registration_status or m.get("registration_status") == registration_status)]
        return out[:limit]

    def update_meter(self, meter_alias: str, fields: dict) -> dict | None:
        m = self.meters.get(meter_alias)
        if not m:
            return None
        m.update(fields)
        return copy.deepcopy(m)

    def create_meter(self, fields: dict) -> dict:
        return self.add_meter(fields["meter_alias"], **fields)

    def append_readings(self, rows: list[dict]) -> int:
        for r in rows:
            self.readings[(r["meter_alias"], str(r["interval_end"]))] = dict(r)
        return len(rows)

    def list_divisions(self) -> list[dict]:
        return [copy.deepcopy(d) for d in self.divisions.values()]

    def list_monthly_billing(self, meter_alias: str) -> list[dict]:
        rows = [copy.deepcopy(b) for b in self.monthly_billing if b["meter_alias"] == meter_alias]
        return sorted(rows, key=lambda b: b["billing_month"], reverse=True)

    def list_meter_events(self, meter_alias: str | None = None, limit: int = 200) -> list[dict]:
        out = [copy.deepcopy(e) for e in self.meter_events
               if meter_alias is None or e.get("meter_alias") == meter_alias]
        return sorted(out, key=lambda e: e.get("event_time", ""), reverse=True)[:limit]

    def list_support_requests(self, user_id: str | None = None) -> list[dict]:
        out = [copy.deepcopy(s) for s in self.support_requests
               if user_id is None or s.get("user_id") == user_id]
        return sorted(out, key=lambda s: s.get("created_at", ""), reverse=True)

    def create_support_request(self, fields: dict) -> dict:
        row = {"id": str(uuid.uuid4()), "status": "open", "response": None,
               "is_synthetic": True, "created_at": _now(), "updated_at": _now(), **fields}
        self.support_requests.append(row)
        return copy.deepcopy(row)

    def list_department_reports(self, worker_id: str | None = None) -> list[dict]:
        out = [copy.deepcopy(r) for r in self.department_reports
               if worker_id is None or r.get("worker_id") == worker_id]
        return sorted(out, key=lambda r: r.get("created_at", ""), reverse=True)

    def create_department_report(self, fields: dict) -> dict:
        row = {"id": str(uuid.uuid4()), "status": "submitted",
               "is_synthetic": True, "created_at": _now(), **fields}
        self.department_reports.append(row)
        return copy.deepcopy(row)

    def create_profile(self, fields: dict) -> dict:
        return self.add_profile(**fields)

    def update_profile(self, user_id: str, fields: dict) -> dict | None:
        p = self.profiles.get(user_id)
        if not p:
            return None
        p.update(fields)
        return copy.deepcopy(p)

    def create_admin_audit(self, actor_id: str | None, target_user_id: str | None,
                           action: str, details: dict | None = None) -> dict:
        row = {"id": str(uuid.uuid4()), "actor_id": actor_id, "target_user_id": target_user_id,
               "action": action, "details": details or {}, "created_at": _now()}
        self.admin_audit.append(row)
        return copy.deepcopy(row)

    def list_admin_audit(self, limit: int = 100) -> list[dict]:
        return [copy.deepcopy(a) for a in reversed(self.admin_audit)][:limit]

    def admin_create_auth_user(self, email: str, password: str, full_name: str) -> str:
        uid = str(uuid.uuid4())
        self.auth_users[uid] = {"id": uid, "email": email, "banned": False}
        return uid

    def admin_set_auth_ban(self, user_id: str, banned: bool) -> None:
        if user_id in self.auth_users:
            self.auth_users[user_id]["banned"] = banned

    def admin_list_auth_emails(self) -> dict[str, str]:
        return {uid: u.get("email", "") for uid, u in self.auth_users.items()}

    def save_ps2_outputs(self, seg_profiles: list[dict], ml_segs: list[dict],
                         anoms: list[dict], forecasts: list[dict]) -> None:
        for sp in seg_profiles:
            self._segment_profiles[sp["segment_id"]] = dict(sp)
        for s in ml_segs:
            self._ml_segments[s["meter_alias"]] = dict(s)
        for a in anoms:
            self._ml_anomalies[(a["meter_alias"], str(a["day"]))] = dict(a)
        for f in forecasts:
            self._ml_forecasts[(f["meter_alias"], str(f["day"]))] = dict(f)

    def ml_anomalies(self, meter_alias: str | None = None, flagged_only: bool = False) -> list[dict]:
        out = [copy.deepcopy(v) for k, v in self._ml_anomalies.items()
               if (meter_alias is None or k[0] == meter_alias)
               and (not flagged_only or v.get("flag"))]
        return out

    def ml_segments(self, meter_alias: str | None = None) -> list[dict]:
        out = [copy.deepcopy(v) for k, v in self._ml_segments.items()
               if meter_alias is None or k == meter_alias]
        return out
