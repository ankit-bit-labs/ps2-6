"""SupabaseRepo — PostgREST + RPC implementation using the SECRET key.

The secret key never leaves the backend. All writes go through PostgREST
(service role bypasses RLS) or the transition_ticket() RPC for status changes.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

import httpx

from backend.app.core.config import get_settings
from backend.app.repos.base import TicketTransitionError

_settings = get_settings()


class SupabaseRepo:
    def __init__(self, url: str | None = None, key: str | None = None,
                 client: httpx.Client | None = None):
        self.url = (url or _settings.supabase_url).rstrip("/")
        self.key = key or _settings.supabase_secret_key
        self._client = client or httpx.Client(timeout=20)
        self._h = {"apikey": self.key, "Authorization": f"Bearer {self.key}"}

    # ---------- low-level ----------
    def _get(self, path: str, params: dict | list[tuple[str, str]] | None = None):
        r = self._client.get(f"{self.url}/rest/v1/{path}", headers=self._h,
                             params=params or {})
        r.raise_for_status()
        return r.json()

    def _post(self, path: str, body: Any, prefer: str | None = None):
        h = dict(self._h)
        if prefer:
            h["Prefer"] = prefer
        r = self._client.post(f"{self.url}/rest/v1/{path}", headers=h, json=body)
        r.raise_for_status()
        return r.json() if r.content else None

    def _patch(self, path: str, body: dict, params: dict | None = None):
        h = dict(self._h); h["Prefer"] = "return=representation"
        r = self._client.patch(f"{self.url}/rest/v1/{path}", headers=h,
                               params=params or {}, json=body)
        r.raise_for_status()
        return r.json()

    def _rpc(self, fn: str, args: dict) -> Any:
        r = self._client.post(f"{self.url}/rest/v1/rpc/{fn}", headers=self._h, json=args)
        if r.status_code >= 400:
            code = "P0001"
            try:
                code = r.json().get("code", code)
            except Exception:
                pass
            raise TicketTransitionError(code, r.text[:300])
        r.raise_for_status()
        return r.json()

    # ---------- profiles ----------
    def get_profile(self, user_id: str) -> dict | None:
        rows = self._get("profiles", {"id": f"eq.{user_id}", "select": "*", "limit": "1"})
        return rows[0] if rows else None

    def list_profiles(self, role: str | None = None) -> list[dict]:
        params = {"select": "*"}
        if role:
            params["role"] = f"eq.{role}"
        return self._get("profiles", params)

    # ---------- meters / readings ----------
    def get_meter(self, alias: str) -> dict | None:
        rows = self._get("meters", {"meter_alias": f"eq.{alias}", "limit": "1"})
        return rows[0] if rows else None

    def meters_for_consumer(self, consumer_id: str) -> list[dict]:
        return self._get("meters", {"consumer_id": f"eq.{consumer_id}"})

    def latest_reading(self, meter_alias: str) -> dict | None:
        rows = self._get("readings", {
            "meter_alias": f"eq.{meter_alias}", "order": "interval_end.desc", "limit": "1"})
        return rows[0] if rows else None

    def list_readings(self, meter_alias: str, date_from=None, date_to=None) -> list[dict]:
        params: list[tuple[str, str]] = [
            ("meter_alias", f"eq.{meter_alias}"),
            ("order", "interval_end.asc"),
        ]
        if date_from:
            params.append(("interval_end", f"gte.{date_from}"))
        if date_to:
            params.append(("interval_end", f"lte.{date_to}"))
        return self._get("readings", params)

    def usage_series(self, meter_alias: str, granularity: str, date_from, date_to) -> list[dict]:
        if granularity == "15min":
            return [{"interval_end": r["interval_end"], "kwh": r["kwh"]}
                    for r in self.list_readings(meter_alias, date_from, date_to)]
        # daily_usage view is day-granular; monthly aggregates client-side here
        params: list[tuple[str, str]] = [
            ("meter_alias", f"eq.{meter_alias}"),
            ("order", "day.asc"),
        ]
        if date_from:
            params.append(("day", f"gte.{date_from}"))
        if date_to:
            params.append(("day", f"lte.{date_to}"))
        rows = self._get("daily_usage", params)
        if granularity == "monthly":
            buckets: dict[str, float] = {}
            for r in rows:
                k = str(r["day"])[:7]
                buckets[k] = buckets.get(k, 0.0) + float(r["kwh"])
            return [{"bucket": k, "kwh": round(v, 4)} for k, v in sorted(buckets.items())]
        return [{"bucket": str(r["day"])[:10], "kwh": float(r["kwh"])} for r in rows]

    def tariff_slabs(self, tariff: str = "domestic") -> list[dict]:
        return self._get("tariff_slabs", {"tariff": f"eq.{tariff}", "order": "ord.asc"})

    # ---------- tickets ----------
    def next_ticket_no(self) -> str:
        return self._rpc("next_ticket_no", {})

    def create_ticket(self, fields: dict) -> dict:
        fields = dict(fields)
        fields["ticket_no"] = self.next_ticket_no()
        rows = self._post("tickets", fields, prefer="return=representation")
        return rows[0] if isinstance(rows, list) and rows else rows

    def get_ticket(self, ticket_id: str) -> dict | None:
        try:
            uuid.UUID(ticket_id)
        except ValueError:
            return self.get_ticket_by_no(ticket_id)
        rows = self._get("tickets", {"id": f"eq.{ticket_id}", "limit": "1"})
        return rows[0] if rows else None

    def get_ticket_by_no(self, ticket_no: str) -> dict | None:
        rows = self._get("tickets", {"ticket_no": f"eq.{ticket_no}", "limit": "1"})
        return rows[0] if rows else None

    def list_tickets(self, filters: dict | None = None) -> list[dict]:
        params = {"select": "*", "order": "created_at.desc"}
        f = filters or {}
        for key in ("consumer_id", "assigned_worker_id", "status", "priority", "complaint_type"):
            if f.get(key):
                params[key] = f"eq.{f[key]}"
        if f.get("division_id"):
            divs = self._get("profiles", {"division_id": f"eq.{f['division_id']}", "select": "id"})
            ids = [p["id"] for p in divs]
            if not ids:
                return []
            params["or"] = f"(consumer_id.in.({','.join(ids)}),assigned_worker_id.in.({','.join(ids)}))"
        return self._get("tickets", params)

    def transition_ticket(self, ticket_id: str, actor_id: str, action: str,
                          payload: dict | None = None) -> dict:
        rows = self._rpc("transition_ticket", {
            "p_ticket": ticket_id, "p_actor": actor_id,
            "p_action": action, "p_payload": payload or {},
        })
        # RPC returns the tickets row as a JSON object (or single-element list)
        if isinstance(rows, list):
            return rows[0] if rows else {}
        return rows

    def update_ticket_fields(self, ticket_id: str, fields: dict) -> dict | None:
        rows = self._patch("tickets", fields, {"id": f"eq.{ticket_id}"})
        return rows[0] if rows else None

    def ticket_events(self, ticket_id: str) -> list[dict]:
        return self._get("ticket_events", {"ticket_id": f"eq.{ticket_id}", "order": "at.asc"})

    # ---------- notifications ----------
    def list_notifications(self, user_id: str, unread_only: bool = False) -> list[dict]:
        params = {"user_id": f"eq.{user_id}", "order": "created_at.desc"}
        if unread_only:
            params["read"] = "eq.false"
        return self._get("notifications", params)

    def mark_notification_read(self, notification_id: str, user_id: str) -> bool:
        rows = self._patch("notifications", {"read": True},
                           {"id": f"eq.{notification_id}", "user_id": f"eq.{user_id}"})
        return bool(rows)

    def create_notification(self, user_id, title, body, ticket_id=None) -> dict:
        rows = self._post("notifications", {
            "user_id": user_id, "title": title, "body": body, "ticket_id": ticket_id,
        }, prefer="return=representation")
        return rows[0] if isinstance(rows, list) and rows else rows

    # ---------- ml & extended domain ----------
    def list_meters(self, approved_only: bool = True, limit: int = 500,
                    registration_status: str | None = None) -> list[dict]:
        params = {"select": "*", "order": "meter_alias.asc", "limit": str(limit)}
        if approved_only:
            params["approved"] = "eq.true"
        if registration_status:
            params["registration_status"] = f"eq.{registration_status}"
        return self._get("meters", params)

    def create_meter(self, fields: dict) -> dict:
        rows = self._post("meters", fields, prefer="return=representation")
        return rows[0] if isinstance(rows, list) and rows else rows

    def update_meter(self, meter_alias: str, fields: dict) -> dict | None:
        rows = self._patch("meters", fields, {"meter_alias": f"eq.{meter_alias}"})
        return rows[0] if rows else None

    def append_readings(self, rows: list[dict]) -> int:
        if not rows:
            return 0
        for i in range(0, len(rows), 500):
            self._post("readings?on_conflict=meter_alias,interval_end", rows[i:i + 500],
                       prefer="resolution=merge-duplicates")
        return len(rows)

    def list_divisions(self) -> list[dict]:
        return self._get("divisions", {"select": "*", "order": "id.asc"})

    def list_monthly_billing(self, meter_alias: str) -> list[dict]:
        return self._get("monthly_billing", {
            "meter_alias": f"eq.{meter_alias}", "order": "billing_month.desc", "limit": "24"})

    def list_meter_events(self, meter_alias: str | None = None, limit: int = 200) -> list[dict]:
        params = {"select": "*", "order": "event_time.desc", "limit": str(limit)}
        if meter_alias:
            params["meter_alias"] = f"eq.{meter_alias}"
        return self._get("meter_events", params)

    def list_support_requests(self, user_id: str | None = None) -> list[dict]:
        params = {"select": "*", "order": "created_at.desc"}
        if user_id:
            params["user_id"] = f"eq.{user_id}"
        return self._get("support_requests", params)

    def create_support_request(self, fields: dict) -> dict:
        rows = self._post("support_requests", fields, prefer="return=representation")
        return rows[0] if isinstance(rows, list) and rows else rows

    def list_department_reports(self, worker_id: str | None = None) -> list[dict]:
        params = {"select": "*", "order": "created_at.desc"}
        if worker_id:
            params["worker_id"] = f"eq.{worker_id}"
        return self._get("department_reports", params)

    def create_department_report(self, fields: dict) -> dict:
        rows = self._post("department_reports", fields, prefer="return=representation")
        return rows[0] if isinstance(rows, list) and rows else rows

    def create_profile(self, fields: dict) -> dict:
        rows = self._post("profiles?on_conflict=id", fields,
                          prefer="resolution=merge-duplicates,return=representation")
        return rows[0] if isinstance(rows, list) and rows else rows

    def update_profile(self, user_id: str, fields: dict) -> dict | None:
        rows = self._patch("profiles", fields, {"id": f"eq.{user_id}"})
        return rows[0] if rows else None

    def create_admin_audit(self, actor_id: str | None, target_user_id: str | None,
                           action: str, details: dict | None = None) -> dict:
        rows = self._post("admin_audit", {
            "actor_id": actor_id, "target_user_id": target_user_id,
            "action": action, "details": details or {},
        }, prefer="return=representation")
        return rows[0] if isinstance(rows, list) and rows else rows

    def list_admin_audit(self, limit: int = 100) -> list[dict]:
        return self._get("admin_audit", {"select": "*", "order": "created_at.desc", "limit": str(limit)})

    def admin_create_auth_user(self, email: str, password: str, full_name: str) -> str:
        r = self._client.post(
            f"{self.url}/auth/v1/admin/users",
            headers=self._h,
            json={
                "email": email, "password": password, "email_confirm": True,
                "user_metadata": {"full_name": full_name},
            },
        )
        r.raise_for_status()
        return r.json()["id"]

    def admin_set_auth_ban(self, user_id: str, banned: bool) -> None:
        r = self._client.put(
            f"{self.url}/auth/v1/admin/users/{user_id}",
            headers=self._h,
            json={"ban_duration": "876000h" if banned else "none"},
        )
        r.raise_for_status()

    def admin_list_auth_emails(self) -> dict[str, str]:
        out: dict[str, str] = {}
        page = 1
        while True:
            r = self._client.get(
                f"{self.url}/auth/v1/admin/users",
                headers=self._h,
                params={"page": str(page), "per_page": "200"},
            )
            r.raise_for_status()
            data = r.json()
            users = data.get("users", []) if isinstance(data, dict) else data
            if not users:
                break
            for u in users:
                if u.get("id") and u.get("email"):
                    out[str(u["id"])] = u["email"]
            if len(users) < 200:
                break
            page += 1
        return out

    def save_ps2_outputs(self, seg_profiles: list[dict], ml_segs: list[dict],
                         anoms: list[dict], forecasts: list[dict]) -> None:
        if seg_profiles:
            self._post("segment_profiles?on_conflict=segment_id", seg_profiles, prefer="resolution=merge-duplicates")
        if ml_segs:
            self._post("ml_segments?on_conflict=meter_alias", ml_segs, prefer="resolution=merge-duplicates")
        for i in range(0, len(anoms), 500):
            self._post("ml_anomalies?on_conflict=meter_alias,day", anoms[i:i + 500], prefer="resolution=merge-duplicates")
        for i in range(0, len(forecasts), 500):
            self._post("ml_forecasts?on_conflict=meter_alias,day", forecasts[i:i + 500], prefer="resolution=merge-duplicates")

    def ml_forecast(self, meter_alias: str, day) -> dict | None:
        params = {"meter_alias": f"eq.{meter_alias}", "limit": "1"}
        if day is not None:
            params["day"] = f"eq.{day}"
        else:
            params["order"] = "day.asc"
        rows = self._get("ml_forecasts", params)
        return rows[0] if rows else None

    def ml_forecasts_for_meter(self, meter_alias: str, limit: int = 31) -> list[dict]:
        return self._get("ml_forecasts", {
            "meter_alias": f"eq.{meter_alias}", "order": "day.asc", "limit": str(limit)})

    def ml_anomalies(self, meter_alias: str | None = None, flagged_only: bool = False) -> list[dict]:
        params = {"select": "*"}
        if meter_alias:
            params["meter_alias"] = f"eq.{meter_alias}"
        if flagged_only:
            params["flag"] = "eq.true"
        return self._get("ml_anomalies", params)

    def ml_segments(self, meter_alias: str | None = None) -> list[dict]:
        params = {"select": "*"}
        if meter_alias:
            params["meter_alias"] = f"eq.{meter_alias}"
        return self._get("ml_segments", params)
