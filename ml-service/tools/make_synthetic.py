"""Generate tiny FAKE data for unit tests. Never uses real data."""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd


def make_fake_load_survey(path: str | Path, n_meters: int = 4, days: int = 4,
                          seed: int = 42) -> Path:
    """Write a small fake load-survey parquet with a known daily pattern."""
    rng = np.random.default_rng(seed)
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    rows = []
    start = pd.Timestamp("2026-01-01")
    for m in range(n_meters):
        base = 0.2 + 0.1 * m
        for d in range(days):
            day = start + pd.Timedelta(days=d)
            for slot in range(96):
                # interval END time = slot_start + 15 minutes
                end = day + pd.Timedelta(minutes=15 * (slot + 1))
                hour = (slot * 15) // 60
                shape = 1.0 + 0.8 * np.sin(2 * np.pi * (hour - 8) / 24)
                kwh = max(0.0, base * shape + rng.normal(0, 0.02))
                rows.append((f"FAKE_M{m:03d}", end, round(float(kwh), 6)))
    df = pd.DataFrame(rows, columns=["METER_CODE", "INTERVAL_END_TIME", "Int-kWh-I"])
    df.to_parquet(path, index=False)
    return path


def make_fake_complaints(n: int = 400, seed: int = 42,
                         start: str = "2026-01-01") -> "pd.DataFrame":
    """Tiny FAKE complaints table (16 cols) for PS6 tests. Deterministic.
    Includes all 7 types, 11 sub-types, 3 offices and a few Emergencies."""
    rng = np.random.default_rng(seed)
    sub_to_type = {
        "No Power Supply-Individual": "No Power Supply-Individual",
        "No Power Supply-Area": "No Power Supply-Area",
        "Low Voltage": "Supply Issues",
        "Voltage Fluctuation": "Supply Issues",
        "High Voltage": "Supply Issues",
        "Meter Faulty": "Meter Management",
        "Meter Burnt": "Meter Management",
        "Bill Revision": "Billing Matters",
        "Arrears wrong": "Billing Matters",
        "Wrong Reading": "Meter Reading",
        "Fire/Accident/Hospital Electricity Issue": "Emergency",
    }
    type_to_office = {
        "Billing Matters": "Billing Group",
        "Meter Reading": "Billing Group",
        "Meter Management": "Meter Management Group",
    }
    subs = list(sub_to_type)
    weights = np.array([40, 25, 8, 5, 2, 6, 3, 4, 1, 1, 1][:len(subs)], dtype=float)
    # ensure weights length matches
    weights = np.resize(weights, len(subs)).astype(float)
    weights = weights / weights.sum()
    sources = ["Call Centre", "IVRS", "Mobile Application", "Website"]
    sections = [f"SEC{i}" for i in range(6)]
    cats = ["DOM_OTH", "LT_GENPRPS", "HT_IND_M"]
    t0 = pd.Timestamp(start)
    rows = []
    for i in range(n):
        ts = t0 + pd.Timedelta(minutes=int(rng.integers(0, n * 30)))
        sub = str(rng.choice(subs, p=weights))
        ty = sub_to_type[sub]
        office = type_to_office.get(ty, "Section Office")
        cancelled = bool(rng.random() < 0.02)
        status = "Notification Cancelled" if cancelled else "Notification Closed"
        # completion: intake + random hours (some missing/negative-free)
        hrs = float(np.clip(rng.lognormal(3.0, 1.2), 0.05, 24 * 40))
        comp = ts + pd.Timedelta(hours=hrs)
        rows.append({
            "complaint_id": f"FC{i:06d}",
            "complaint_date": ts.normalize(),
            "complaint_time": ts.strftime("%H:%M:%S"),
            "source": str(rng.choice(sources)),
            "complaint_type": ty,
            "complaint_sub_type": sub,
            "complaint_status": status,
            "completion_by_date": comp.normalize(),
            "completion_time": comp.strftime("%H:%M:%S"),
            "circle_name": "C1",
            "division_name": "D1",
            "sub_division_name": "SD1",
            "section_name": str(rng.choice(sections)),
            "segment_rural_urban": str(rng.choice(["RURAL", "URBAN"])),
            "category": str(rng.choice(cats)),
            "office_that_resolved_it": office,
        })
    df = pd.DataFrame(rows).sort_values(
        ["complaint_date", "complaint_time"]).reset_index(drop=True)
    return df


if __name__ == "__main__":
    out = Path(__file__).resolve().parents[2] / "tools" / "_fake_load.parquet"
    make_fake_load_survey(out)
    print(f"wrote fake data to {out}")
