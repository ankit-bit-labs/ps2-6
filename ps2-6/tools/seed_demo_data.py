"""Deterministic synthetic demo seeder for Supabase.

Creates:
  - 4 Bhubaneswar divisions
  - 24 staff users (10 fieldworkers PM-4082..PM-4091, 5 analysts, 5 grievance, 4 authority)
  - 20 approved consumers (M001..M020) + 2 pending consumers (M021..M022)
  - 30 days of 15-min readings (kwh, voltage, current) per approved meter
  - 12 months of monthly_billing + meter_events
  - 12 tickets across all 8 statuses + ticket_events + notifications
  - support_requests + department_reports

Idempotent, synthetic-only (is_synthetic=true). Never prints passwords/secrets.

Usage:
  python Hackathon-Project/tools/seed_demo_data.py
"""
from __future__ import annotations

import math
import os
import random
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from backend.app.services.billing import calculate_bill  # noqa: E402


def _load_env() -> None:
    for env_path in (ROOT / "backend" / ".env", ROOT.parent / ".env"):
        if not env_path.is_file():
            continue
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


_load_env()

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
SECRET_KEY = os.environ.get("SUPABASE_SECRET_KEY", "")
PASSWORD = os.environ.get("SEED_USER_PASSWORD", "")

DIVISIONS = [
    ("DIV-BBSR-N", "Bhubaneswar North", "Bhubaneswar"),
    ("DIV-BBSR-S", "Bhubaneswar South", "Bhubaneswar"),
    ("DIV-BBSR-C", "Bhubaneswar Central", "Bhubaneswar"),
    ("DIV-BBSR-E", "Bhubaneswar East", "Bhubaneswar"),
]

# (email, role, full_name, employee_id, consumer_alias, division_id, phone)
STAFF_USERS = [
    # 10 Fieldworkers (PM-4082 .. PM-4091)
    ("ramesh.behera@powermonitor.example", "fieldworker", "Ramesh Behera", "PM-4082", None, "DIV-BBSR-N", "+91-9000010001"),
    ("bikash.nayak@powermonitor.example", "fieldworker", "Bikash Nayak", "PM-4083", None, "DIV-BBSR-N", "+91-9000010002"),
    ("manoj.panda@powermonitor.example", "fieldworker", "Manoj Panda", "PM-4084", None, "DIV-BBSR-N", "+91-9000010003"),
    ("deepak.sahoo@powermonitor.example", "fieldworker", "Deepak Sahoo", "PM-4085", None, "DIV-BBSR-S", "+91-9000010004"),
    ("subham.kar@powermonitor.example", "fieldworker", "Subham Kar", "PM-4086", None, "DIV-BBSR-S", "+91-9000010005"),
    ("prakash.biswal@powermonitor.example", "fieldworker", "Prakash Biswal", "PM-4087", None, "DIV-BBSR-C", "+91-9000010006"),
    ("santosh.jena@powermonitor.example", "fieldworker", "Santosh Jena", "PM-4088", None, "DIV-BBSR-C", "+91-9000010007"),
    ("ashok.barik@powermonitor.example", "fieldworker", "Ashok Barik", "PM-4089", None, "DIV-BBSR-E", "+91-9000010008"),
    ("tapan.mallick@powermonitor.example", "fieldworker", "Tapan Mallick", "PM-4090", None, "DIV-BBSR-E", "+91-9000010009"),
    ("nitish.parida@powermonitor.example", "fieldworker", "Nitish Parida", "PM-4091", None, "DIV-BBSR-E", "+91-9000010010"),
    # 5 Analysts
    ("ananya.dash@powermonitor.example", "analyst", "Ananya Dash", "EMP-AN1", None, "DIV-BBSR-N", "+91-9000020001"),
    ("vivek.rao@powermonitor.example", "analyst", "Vivek Rao", "EMP-AN2", None, "DIV-BBSR-S", "+91-9000020002"),
    ("meera.nanda@powermonitor.example", "analyst", "Meera Nanda", "EMP-AN3", None, "DIV-BBSR-C", "+91-9000020003"),
    ("siddharth.bose@powermonitor.example", "analyst", "Siddharth Bose", "EMP-AN4", None, "DIV-BBSR-E", "+91-9000020004"),
    ("ritika.lenka@powermonitor.example", "analyst", "Ritika Lenka", "EMP-AN5", None, None, "+91-9000020005"),
    # 5 Grievance Officers
    ("priya.senapati@powermonitor.example", "grievance", "Priya Senapati", "EMP-G01", None, "DIV-BBSR-N", "+91-9000030001"),
    ("debasis.mishra@powermonitor.example", "grievance", "Debasis Mishra", "EMP-G02", None, "DIV-BBSR-S", "+91-9000030002"),
    ("kavita.mohanty@powermonitor.example", "grievance", "Kavita Mohanty", "EMP-G03", None, "DIV-BBSR-C", "+91-9000030003"),
    ("rohit.panigrahi@powermonitor.example", "grievance", "Rohit Panigrahi", "EMP-G04", None, "DIV-BBSR-E", "+91-9000030004"),
    ("sneha.tripathy@powermonitor.example", "grievance", "Sneha Tripathy", "EMP-G05", None, "DIV-BBSR-N", "+91-9000030005"),
    # 4 Authority (Head, 2 Deputies, 1 Auditor)
    ("suresh.patnaik@powermonitor.example", "authority", "Suresh Patnaik", "EMP-A01", None, None, "+91-9000040001"),
    ("nandini.mahapatra@powermonitor.example", "authority", "Nandini Mahapatra", "EMP-A02", None, None, "+91-9000040002"),
    ("rajeev.kulkarni@powermonitor.example", "authority", "Rajeev Kulkarni", "EMP-A03", None, None, "+91-9000040003"),
    ("alok.verma@powermonitor.example", "authority", "Alok Verma", "EMP-A04", None, None, "+91-9000040004"),
]

# (email, full_name, alias, div, approved, profile_kind, tariff, category, load_kw, critical)
CONSUMERS = [
    ("arjun.mohanty@powermonitor.example", "Arjun Kumar Mohanty", "M001", "DIV-BBSR-N", True, "normal_medium", "domestic", "DOM_OTH", 5.0, False),
    ("sunita.patra@powermonitor.example", "Sunita Patra", "M002", "DIV-BBSR-N", True, "normal_small", "domestic", "DOM_OTH", 3.0, False),
    ("rahul.sethy@powermonitor.example", "Rahul Sethy", "M003", "DIV-BBSR-N", True, "normal_large", "domestic", "DOM_OTH", 8.0, False),
    ("meena.choudhury@powermonitor.example", "Meena Choudhury", "M004", "DIV-BBSR-S", True, "normal_small", "domestic", "DOM_OTH", 3.0, False),
    ("alok.pradhan@powermonitor.example", "Alok Pradhan", "M005", "DIV-BBSR-S", True, "normal_medium", "domestic", "DOM_OTH", 5.0, False),
    ("geeta.das@powermonitor.example", "Geeta Das", "M006", "DIV-BBSR-C", True, "normal_large", "domestic", "DOM_OTH", 9.0, False),
    ("sanjay.swain@powermonitor.example", "Sanjay Swain", "M007", "DIV-BBSR-C", True, "normal_small", "domestic", "DOM_OTH", 3.5, False),
    ("lata.bisoyi@powermonitor.example", "Lata Bisoyi", "M008", "DIV-BBSR-E", True, "normal_medium", "domestic", "DOM_OTH", 5.0, False),
    ("harish.parhi@powermonitor.example", "Harish Parhi", "M009", "DIV-BBSR-E", True, "normal_large", "domestic", "DOM_OTH", 10.0, False),
    ("manasi.padhi@powermonitor.example", "Manasi Padhi", "M010", "DIV-BBSR-N", True, "high_usage", "domestic", "DOM_OTH", 12.0, False),
    ("kiran.nayak@powermonitor.example", "Kiran Nayak", "M011", "DIV-BBSR-S", True, "night_spike", "domestic", "DOM_OTH", 6.0, False),
    ("tarun.behera@powermonitor.example", "Tarun Behera", "M012", "DIV-BBSR-C", True, "sudden_drop", "domestic", "DOM_OTH", 5.0, False),
    ("rupa.mishra@powermonitor.example", "Rupa Mishra", "M013", "DIV-BBSR-E", True, "flatline", "domestic", "DOM_OTH", 4.0, False),
    ("omkar.jena@powermonitor.example", "Omkar Jena", "M014", "DIV-BBSR-N", True, "comm_gaps", "domestic", "DOM_OTH", 5.0, False),
    ("nisha.kar@powermonitor.example", "Nisha Kar", "M015", "DIV-BBSR-S", True, "meter_error", "domestic", "DOM_OTH", 5.0, False),
    ("devendra.sahoo@powermonitor.example", "Devendra Sahoo", "M016", "DIV-BBSR-C", True, "frequent_outages", "domestic", "DOM_OTH", 5.0, False),
    ("kalinga.clinic@powermonitor.example", "Kalinga Community Hospital", "M017", "DIV-BBSR-N", True, "hospital_critical", "commercial", "HT_PWWSP", 45.0, True),
    ("odisha.mart@powermonitor.example", "Bhubaneswar Corner Mart", "M018", "DIV-BBSR-E", True, "small_shop", "commercial", "LT_GENPRPS", 12.0, False),
    ("vidya.school@powermonitor.example", "Utkal Vidya Niketan", "M019", "DIV-BBSR-S", True, "school", "commercial", "LT_GENPRPS", 18.0, False),
    ("mahanadi.pump@powermonitor.example", "Mahanadi Borewell Pump", "M020", "DIV-BBSR-C", True, "industrial_pump", "industrial", "HT_PWWSP", 25.0, False),
    # 2 Pending registrations
    ("pending.one@powermonitor.example", "Kalyani Swain", "M021", "DIV-BBSR-S", False, "normal_medium", "domestic", "DOM_OTH", 5.0, False),
    ("pending.two@powermonitor.example", "Biswajit Rout", "M022", "DIV-BBSR-E", False, "normal_small", "domestic", "DOM_OTH", 3.0, False),
]


def _hour_factor(hour: int) -> float:
    if hour <= 5:
        return 0.35
    if hour <= 10:
        return 1.15
    if hour <= 16:
        return 0.85
    if hour <= 22:
        return 1.65
    return 0.60


def interval_reading(profile_kind: str, ts: datetime, rng: random.Random) -> tuple[float, float, float] | None:
    """Return (kwh, voltage, current) or None for a communication gap."""
    h = ts.hour
    base_map = {
        "normal_small": 0.08,
        "normal_medium": 0.14,
        "normal_large": 0.24,
        "high_usage": 0.55,
        "night_spike": 0.13,
        "sudden_drop": 0.15,
        "flatline": 0.11,
        "comm_gaps": 0.14,
        "meter_error": 0.14,
        "frequent_outages": 0.15,
        "hospital_critical": 0.85,
        "small_shop": 0.38,
        "school": 0.42,
        "industrial_pump": 0.65,
    }
    base = base_map.get(profile_kind, 0.14)
    shape = _hour_factor(h)
    kwh = base * shape * rng.uniform(0.85, 1.15)
    voltage = round(230.0 + rng.uniform(-6.0, 6.0), 2)

    if profile_kind == "flatline":
        return 0.1250, 230.0, 2.174
    if profile_kind == "comm_gaps" and (ts.day % 3 == 0 and 10 <= h <= 14):
        return None
    if profile_kind == "night_spike" and 1 <= h <= 3:
        kwh = base * 7.5 * rng.uniform(0.9, 1.2)
    elif profile_kind == "sudden_drop" and ts >= datetime.now(timezone.utc) - timedelta(days=10):
        kwh = rng.uniform(0.0, 0.005)
    elif profile_kind == "meter_error" and ts.day in (7, 19) and h == 15 and ts.minute == 0:
        kwh = 48.5
        voltage = 258.0
    elif profile_kind == "frequent_outages" and (ts.day % 4 == 0 and h in (19, 20)):
        return 0.0, 0.0, 0.0
    elif profile_kind == "school" and (ts.weekday() >= 5 or h < 8 or h > 16):
        kwh = 0.04 * rng.uniform(0.8, 1.2)
    elif profile_kind == "small_shop" and (h < 9 or h > 21):
        kwh = 0.05 * rng.uniform(0.8, 1.2)
    elif profile_kind == "industrial_pump" and not (5 <= h <= 11 or 16 <= h <= 19):
        kwh = 0.03 * rng.uniform(0.8, 1.2)
    elif profile_kind == "hospital_critical":
        kwh = base * rng.uniform(0.92, 1.12)

    kwh = round(max(0.0, kwh), 4)
    # 15-min interval kW = kwh * 4; I = kW*1000 / (V * 0.92)
    current = round((kwh * 4000.0) / max(voltage * 0.92, 1.0), 3) if voltage > 0 else 0.0
    return kwh, voltage, current


class SupabaseAdmin:
    def __init__(self, url: str, key: str):
        self.url = url.rstrip("/")
        self.headers = {"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json"}
        self.client = httpx.Client(timeout=30)
        self._user_cache: dict[str, str] | None = None

    def _load_users(self) -> dict[str, str]:
        if self._user_cache is not None:
            return self._user_cache
        cache: dict[str, str] = {}
        page = 1
        while True:
            r = self.client.get(f"{self.url}/auth/v1/admin/users?page={page}&per_page=200", headers=self.headers)
            r.raise_for_status()
            data = r.json()
            users = data.get("users", []) if isinstance(data, dict) else data
            if not users:
                break
            for u in users:
                if u.get("email"):
                    cache[u["email"].strip().lower()] = u["id"]
            if len(users) < 200:
                break
            page += 1
        self._user_cache = cache
        return cache

    def ensure_user(self, email: str, password: str, full_name: str) -> str:
        cache = self._load_users()
        key = email.strip().lower()
        if key in cache:
            return cache[key]
        r = self.client.post(
            f"{self.url}/auth/v1/admin/users",
            headers=self.headers,
            json={
                "email": email,
                "password": password,
                "email_confirm": True,
                "user_metadata": {"full_name": full_name},
            },
        )
        r.raise_for_status()
        uid = r.json()["id"]
        cache[key] = uid
        return uid

    def upsert(self, table: str, rows: list[dict], on_conflict: str) -> None:
        if not rows:
            return
        h = dict(self.headers)
        h["Prefer"] = "resolution=merge-duplicates"
        for i in range(0, len(rows), 500):
            chunk = rows[i:i + 500]
            r = self.client.post(f"{self.url}/rest/v1/{table}?on_conflict={on_conflict}", headers=h, json=chunk)
            r.raise_for_status()

    def get(self, table: str, params: dict | None = None) -> list[dict]:
        r = self.client.get(f"{self.url}/rest/v1/{table}", headers=self.headers, params=params or {})
        r.raise_for_status()
        return r.json()

    def insert(self, table: str, rows: list[dict]) -> None:
        if not rows:
            return
        for i in range(0, len(rows), 500):
            r = self.client.post(f"{self.url}/rest/v1/{table}", headers=self.headers, json=rows[i:i + 500])
            r.raise_for_status()


def main() -> int:
    if not (SUPABASE_URL and SECRET_KEY and PASSWORD):
        print("ERROR: SUPABASE_URL, SUPABASE_SECRET_KEY, and SEED_USER_PASSWORD must be set.", file=sys.stderr)
        return 1

    rng = random.Random(42)
    sb = SupabaseAdmin(SUPABASE_URL, SECRET_KEY)

    # 1. Divisions
    sb.upsert("divisions", [{"id": d[0], "name": d[1], "region": d[2]} for d in DIVISIONS], "id")
    print(f"Seeded {len(DIVISIONS)} divisions.")

    # 2. Staff + Consumers auth & profiles
    profiles: list[dict] = []
    uid_by_email: dict[str, str] = {}
    uid_by_emp: dict[str, str] = {}
    uid_by_alias: dict[str, str] = {}

    for email, role, name, emp, alias, div, phone in STAFF_USERS:
        uid = sb.ensure_user(email, PASSWORD, name)
        uid_by_email[email] = uid
        if emp:
            uid_by_emp[emp] = uid
        profiles.append({
            "id": uid, "role": role, "full_name": name, "employee_id": emp,
            "consumer_alias": alias, "division_id": div, "phone": phone,
            "active": True, "language": "en", "is_test": False,
        })

    meters_rows: list[dict] = []
    base_lat, base_lng = 20.2961, 85.8245
    now_utc = datetime.now(timezone.utc).replace(second=0, microsecond=0)
    now_utc = now_utc - timedelta(minutes=now_utc.minute % 15)

    for idx, (email, name, alias, div, approved, pkind, tariff, cat, load_kw, critical) in enumerate(CONSUMERS):
        uid = sb.ensure_user(email, PASSWORD, name)
        uid_by_email[email] = uid
        uid_by_alias[alias] = uid
        profiles.append({
            "id": uid, "role": "consumer", "full_name": name, "employee_id": None,
            "consumer_alias": alias, "division_id": div, "phone": f"+91-900005{idx:04d}",
            "active": True, "language": "en", "is_test": False,
        })
        meters_rows.append({
            "meter_alias": alias,
            "consumer_id": uid,
            "has_smart_meter": True,
            "approved": approved,
            "registration_status": "approved" if approved else "pending",
            "registered_by": uid,
            "registered_at": (now_utc - timedelta(days=35 if approved else 1)).isoformat(),
            "division_id": div,
            "tariff": tariff,
            "category": cat,
            "contract_load_kw": load_kw,
            "critical_facility": critical,
            "profile_kind": pkind,
            "lat": round(base_lat + rng.uniform(-0.04, 0.04), 5),
            "lng": round(base_lng + rng.uniform(-0.04, 0.04), 5),
            "is_synthetic": True,
            "is_test": False,
        })

    sb.upsert("profiles", profiles, "id")
    sb.upsert("meters", meters_rows, "meter_alias")
    print(f"Seeded {len(profiles)} profiles and {len(meters_rows)} meters.")

    # 3. 30 days of 15-minute readings for approved meters
    start_ts = now_utc - timedelta(days=30)
    total_intervals = 30 * 96
    readings_batch: list[dict] = []
    monthly_totals: dict[tuple[str, str], float] = {}

    for email, name, alias, div, approved, pkind, tariff, cat, load_kw, critical in CONSUMERS:
        if not approved:
            continue
        for step in range(total_intervals):
            ts = start_ts + timedelta(minutes=15 * step)
            res = interval_reading(pkind, ts, rng)
            if res is None:
                continue
            kwh, voltage, current = res
            readings_batch.append({
                "meter_alias": alias,
                "interval_end": ts.isoformat(),
                "kwh": kwh,
                "voltage": voltage,
                "current": current,
                "is_synthetic": True,
            })
            mkey = (alias, ts.strftime("%Y-%m"))
            monthly_totals[mkey] = monthly_totals.get(mkey, 0.0) + kwh

    sb.upsert("readings", readings_batch, "meter_alias,interval_end")
    print(f"Seeded {len(readings_batch)} 15-min readings.")

    # 4. 12 months of monthly_billing per approved meter
    billing_rows: list[dict] = []
    for email, name, alias, div, approved, pkind, tariff, cat, load_kw, critical in CONSUMERS:
        if not approved:
            continue
        for m_offset in range(12):
            dt = (now_utc.replace(day=1) - timedelta(days=30 * m_offset))
            ym = dt.strftime("%Y-%m")
            units = monthly_totals.get((alias, ym))
            if units is None or units < 5.0:
                base_units = {
                    "normal_small": 145.0, "normal_medium": 310.0, "normal_large": 540.0,
                    "high_usage": 1150.0, "hospital_critical": 2100.0, "small_shop": 890.0,
                    "school": 740.0, "industrial_pump": 1420.0,
                }.get(pkind, 320.0)
                units = round(base_units * (1.0 + 0.12 * math.sin(m_offset)) * rng.uniform(0.92, 1.08), 2)
            bill = calculate_bill(units)
            billing_rows.append({
                "meter_alias": alias,
                "billing_month": ym,
                "units_kwh": round(units, 2),
                "energy_charge": bill["energyCharge"],
                "fixed_charge": bill["fixedCharge"],
                "duty": bill["duty"],
                "total_amount": bill["total"],
                "status": "pending" if m_offset == 0 else "paid",
                "is_synthetic": True,
                "is_test": False,
            })
    sb.upsert("monthly_billing", billing_rows, "meter_alias,billing_month")
    print(f"Seeded {len(billing_rows)} monthly_billing rows.")

    # 5. Meter events
    existing_events = sb.get("meter_events", {"select": "id", "limit": "1"})
    if not existing_events:
        event_rows: list[dict] = []
        event_types = ["Current Unbalance", "Low PF", "Phase Sequence Reverse", "Cover Open", "Tamper Alert"]
        for alias in [c[2] for c in CONSUMERS if c[4]]:
            if alias == "M016":
                for d in range(1, 6):
                    t_occ = now_utc - timedelta(days=d * 4, hours=5)
                    event_rows.append({
                        "meter_alias": alias, "event_type": "Power Failure", "event_category": "Occurrence",
                        "event_time": t_occ.isoformat(), "details": "Feeder outage detected", "is_synthetic": True,
                    })
                    event_rows.append({
                        "meter_alias": alias, "event_type": "Power Failure", "event_category": "Restoration",
                        "event_time": (t_occ + timedelta(hours=2)).isoformat(), "details": "Supply restored", "is_synthetic": True,
                    })
            else:
                ev = rng.choice(event_types)
                event_rows.append({
                    "meter_alias": alias, "event_type": ev, "event_category": "Occurrence",
                    "event_time": (now_utc - timedelta(days=rng.randint(1, 25))).isoformat(),
                    "details": f"Synthetic {ev.lower()} event", "is_synthetic": True,
                })
        sb.insert("meter_events", event_rows)
        print(f"Seeded {len(event_rows)} meter_events.")

    # 6. 12 tickets across all 8 statuses
    ticket_specs = [
        ("TKT-0001", "M001", "pending", "yellow", "voltage", "voltageFluctuation", "Cuttack North", None, False, False, False, "Lights flickering in evening"),
        ("TKT-0002", "M002", "assigned", "red", "meter", "meterFault", "Bhubaneswar South", "PM-4082", False, False, False, "Meter display blank"),
        ("TKT-0003", "M001", "solved", "green", "streetlight", "streetLightFault", "Bhubaneswar North", "PM-4083", True, True, False, "Street light out near market"),
        ("TKT-0004", "M003", "accepted", "yellow", "supply", "powerCut", "Bhubaneswar North", "PM-4082", False, False, False, "Frequent tripping on phase R"),
        ("TKT-0005", "M004", "in_progress", "red", "wire", "wireFault", "Bhubaneswar South", "PM-4085", False, False, False, "Sparking at service pole"),
        ("TKT-0006", "M005", "unable_to_complete", "yellow", "meter", "meterFault", "Bhubaneswar South", "PM-4086", False, False, False, "Premise gate locked during visit"),
        ("TKT-0007", "M006", "awaiting_consumer", "green", "billing", "billingQuery", "Bhubaneswar Central", "PM-4087", False, True, False, "Tariff slab verification completed"),
        ("TKT-0008", "M007", "awaiting_worker", "yellow", "voltage", "voltageFluctuation", "Bhubaneswar Central", "PM-4088", True, False, False, "Consumer confirmed stabilization"),
        ("TKT-0009", "M017", "in_progress", "red", "Emergency", "Emergency", "Bhubaneswar North", "PM-4084", False, False, True, "Hospital ICU backup feeder voltage drop"),
        ("TKT-0010", "M008", "pending", "green", "streetlight", "streetLightFault", "Bhubaneswar East", None, False, False, False, "Lane lamp flickering"),
        ("TKT-0011", "M009", "assigned", "yellow", "supply", "powerCut", "Bhubaneswar East", "PM-4089", False, False, False, "Low voltage in afternoon"),
        ("TKT-0012", "M010", "solved", "red", "wire", "wireFault", "Bhubaneswar North", "PM-4083", True, True, False, "Loose neutral terminal tightened"),
    ]
    ticket_rows: list[dict] = []
    for tno, alias, st, prio, ctype, ptype, office, wemp, cconf, wconf, crit, desc in ticket_specs:
        ticket_rows.append({
            "ticket_no": tno,
            "consumer_id": uid_by_alias[alias],
            "meter_alias": alias,
            "channel": "web",
            "subject": desc[:60],
            "description": desc,
            "complaint_type": ctype,
            "predicted_type": ptype,
            "confidence": 0.88,
            "priority": prio,
            "office": office,
            "predicted_hours": 2.0 if crit else 4.5,
            "critical_facility": crit,
            "status": st,
            "assigned_worker_id": uid_by_emp[wemp] if wemp else None,
            "consumer_confirmed": cconf,
            "worker_confirmed": wconf,
            "model_version": "ps6-seed-v1",
            "is_synthetic": True,
            "is_test": False,
            "assigned_at": (now_utc - timedelta(hours=12)).isoformat() if wemp else None,
            "solved_at": (now_utc - timedelta(hours=2)).isoformat() if st == "solved" else None,
        })
    sb.upsert("tickets", ticket_rows, "ticket_no")
    print(f"Seeded {len(ticket_rows)} tickets across all statuses.")

    # 7. Notifications, support_requests, department_reports (if empty)
    if not sb.get("support_requests", {"select": "id", "limit": "1"}):
        sb.insert("support_requests", [
            {
                "user_id": uid_by_alias["M001"],
                "category": "billing",
                "subject": "Clarification on fixed charge",
                "message": "Is the fixed charge ₹50 per month for 5 kW domestic?",
                "status": "answered",
                "response": "Yes, ₹50/month applies whenever monthly units > 0.",
                "is_synthetic": True,
            },
            {
                "user_id": uid_by_emp["PM-4082"],
                "category": "equipment",
                "subject": "Clamp meter calibration",
                "message": "Requesting calibration check for north division kit.",
                "status": "open",
                "is_synthetic": True,
            },
        ])
    if not sb.get("department_reports", {"select": "id", "limit": "1"}):
        sb.insert("department_reports", [
            {
                "worker_id": uid_by_emp["PM-4082"],
                "report_type": "feeder_inspection",
                "title": "Saheed Nagar DT-04 inspection",
                "body": "Oil level normal; LT bushing cleaned.",
                "division_id": "DIV-BBSR-N",
                "status": "submitted",
                "is_synthetic": True,
            },
            {
                "worker_id": uid_by_emp["PM-4085"],
                "report_type": "safety_hazard",
                "title": "Tree branch near 11kV line",
                "body": "Scheduled trimming crew for tomorrow morning.",
                "division_id": "DIV-BBSR-S",
                "status": "acknowledged",
                "is_synthetic": True,
            },
        ])
    if not sb.get("notifications", {"select": "id", "limit": "1"}):
        sb.insert("notifications", [
            {
                "user_id": uid_by_alias["M001"],
                "title": "Bill ready",
                "body": "Your current cycle summary has been updated.",
                "is_synthetic": True,
            },
            {
                "user_id": uid_by_emp["PM-4082"],
                "title": "New work assigned",
                "body": "Ticket TKT-0002 assigned to you.",
                "is_synthetic": True,
            },
        ])
    print("Seed complete (synthetic-only).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
