"""Create the synthetic demo auth users + profiles via the Supabase admin API.

Run:  python supabase/seed_users.py
Env:  SUPABASE_URL, SUPABASE_SECRET_KEY, SEED_USER_PASSWORD (demo password)

Creates auth.users with email_confirm=true, then upserts profiles rows.
Idempotent: existing users are looked up by email and reused.
"""
from __future__ import annotations

import os
import sys
import uuid

import httpx

URL = os.environ["SUPABASE_URL"].rstrip("/")
KEY = os.environ["SUPABASE_SECRET_KEY"]
PASSWORD = os.environ.get("SEED_USER_PASSWORD", "Demo@12345")

HEADERS = {
    "apikey": KEY,
    "Authorization": f"Bearer {KEY}",
    "Content-Type": "application/json",
}

# email -> (role, full_name, employee_id, consumer_alias, division_id)
DEMO_USERS = [
    ("consumer@demo.power",   "consumer",    "Arjun Kumar Mohanty", None,     "M001", "DIV-BBSR-01"),
    ("consumer2@demo.power",  "consumer",    "Sunita Patra",         None,     "M002", "DIV-BBSR-01"),
    ("grievance@demo.power",  "grievance",   "Grievance Officer",    "EMP-G01", None,  "DIV-BBSR-01"),
    ("worker@demo.power",     "fieldworker", "Field Worker One",     "PM-4082", None,  "DIV-BBSR-01"),
    ("worker2@demo.power",    "fieldworker", "Field Worker Two",     "PM-4083", None,  "DIV-BBSR-01"),
    ("admin@demo.power",      "authority",   "Authority Admin",      "EMP-A01", None,  None),
    ("analytics@demo.power",  "analyst",     "Analyst User",         "EMP-AN1", None,  None),
]


def admin_api(path: str, method: str = "GET", body: dict | None = None):
    r = httpx.request(method, f"{URL}/auth/v1/admin{path}", headers=HEADERS,
                      json=body, timeout=30)
    r.raise_for_status()
    return r.json()


def rest(path: str, method: str = "GET", body: dict | list | None = None,
         prefer: str | None = None):
    h = dict(HEADERS)
    if prefer:
        h["Prefer"] = prefer
    r = httpx.request(method, f"{URL}/rest/v1{path}", headers=h, json=body, timeout=30)
    r.raise_for_status()
    return r.json() if r.content else None


def ensure_user(email: str) -> str:
    target = email.strip().lower()
    page = 1
    while True:
        res = admin_api(f"/users?page={page}&per_page=200")
        users = res.get("users", []) if isinstance(res, dict) else res
        if not users:
            break
        for u in users:
            if (u.get("email") or "").strip().lower() == target:
                return u["id"]
        if len(users) < 200:
            break
        page += 1
    u = admin_api("/users", "POST", {
        "email": email, "password": PASSWORD,
        "email_confirm": True,
        "user_metadata": {"full_name": email},
    })
    return u["id"]


def main() -> None:
    for email, role, name, emp, alias, div in DEMO_USERS:
        uid = ensure_user(email)
        rest("/profiles?on_conflict=id", "POST", {
            "id": uid, "role": role, "full_name": name,
            "employee_id": emp, "consumer_alias": alias, "division_id": div,
            "language": "en",
        }, prefer="resolution=merge-duplicates")
        print(f"seeded {email} -> {role} ({uid})")
    print("done. demo password = SEED_USER_PASSWORD env value")


if __name__ == "__main__":
    sys.exit(main())
