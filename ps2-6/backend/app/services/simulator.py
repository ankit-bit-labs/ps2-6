"""Background simulated smart-meter feed (METER_SIMULATOR=true).

Appends the next 15-minute reading for every approved synthetic meter on each
tick (SIM_TICK_SECONDS, default 15 s) following its profile_kind.
"""
from __future__ import annotations

import asyncio
import random
from datetime import datetime, timedelta, timezone


def _next_reading(m: dict, prev: dict | None, rng: random.Random) -> dict | None:
    now = datetime.now(timezone.utc).replace(second=0, microsecond=0)
    if prev and prev.get("interval_end"):
        try:
            prev_ts = datetime.fromisoformat(str(prev["interval_end"]).replace("Z", "+00:00"))
            ts = max(now, prev_ts + timedelta(minutes=15))
        except Exception:
            ts = now
    else:
        ts = now

    pkind = m.get("profile_kind") or "normal_medium"
    h = ts.hour
    shape = 0.35 if h <= 5 else 1.15 if h <= 10 else 0.85 if h <= 16 else 1.65 if h <= 22 else 0.60
    base = {
        "normal_small": 0.08, "normal_medium": 0.14, "normal_large": 0.24,
        "high_usage": 0.55, "night_spike": 0.13, "sudden_drop": 0.004,
        "flatline": 0.125, "hospital_critical": 0.85, "small_shop": 0.38,
        "school": 0.42, "industrial_pump": 0.65,
    }.get(pkind, 0.14)

    if pkind == "flatline":
        kwh, voltage = 0.125, 230.0
    elif pkind == "night_spike" and 1 <= h <= 3:
        kwh, voltage = round(base * 7.2 * rng.uniform(0.9, 1.15), 4), 228.0
    else:
        kwh = round(max(0.0, base * shape * rng.uniform(0.85, 1.15)), 4)
        voltage = round(230.0 + rng.uniform(-5.0, 5.0), 2)

    current = round((kwh * 4000.0) / max(voltage * 0.92, 1.0), 3) if voltage > 0 else 0.0
    return {
        "meter_alias": m["meter_alias"],
        "interval_end": ts.isoformat(),
        "kwh": kwh,
        "voltage": voltage,
        "current": current,
        "is_synthetic": True,
    }


async def simulator_loop(app, tick_seconds: int = 15) -> None:
    rng = random.Random(101)
    while True:
        try:
            repo = app.state.repo
            meters = [m for m in repo.list_meters(approved_only=True, limit=100) if m.get("is_synthetic", True)]
            batch = []
            for m in meters:
                prev = repo.latest_reading(m["meter_alias"])
                row = _next_reading(m, prev, rng)
                if row:
                    batch.append(row)
            if batch:
                repo.append_readings(batch)
        except asyncio.CancelledError:
            raise
        except Exception as e:
            print(f"METER_SIMULATOR tick error: {e}")
        await asyncio.sleep(max(1, tick_seconds))
