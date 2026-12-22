"""Leakage-safe origin feature lookups for demand forecasting."""
from __future__ import annotations

import pandas as pd

PROF_COLS = ["prof28_slot", "prof28_wdslot", "prof90_slot", "mean28",
             "p95_28", "mean90", "trend", "zero_share_28"]

# Full origin-table feature list (calendar + profile + static columns).
# The shipped model drops "segment" (ablation showed no gain).
FEATS = ["slot", "hour", "isodow", "dom", "month", "weekend", "days_since_origin",
         "prof28_slot", "prof28_wdslot", "prof90_slot", "mean28", "p95_28",
         "mean90", "trend", "zero_share_28", "contract_load", "segment", "tariff_code"]


def profile_lookups(con, t0: str) -> dict[str, pd.DataFrame]:
    """Per-(meter,slot[/isodow]) means using ONLY slot_start < t0 (the origin).

    `con` must have a `base` table with columns METER_CODE, slot_start, slot,
    isodow, kwh. t0 is the first day of the target month (origin = day before).
    """
    d28 = f"'{t0}'::timestamp - interval '28 days'"
    d90 = f"'{t0}'::timestamp - interval '90 days'"
    return {
        "p28s": con.execute(f"select METER_CODE,slot,avg(kwh) v from base where slot_start>={d28} and slot_start<'{t0}'::timestamp group by 1,2").df(),
        "p28w": con.execute(f"select METER_CODE,slot,isodow,avg(kwh) v from base where slot_start>={d28} and slot_start<'{t0}'::timestamp group by 1,2,3").df(),
        "p90s": con.execute(f"select METER_CODE,slot,avg(kwh) v from base where slot_start>={d90} and slot_start<'{t0}'::timestamp group by 1,2").df(),
        "sc28": con.execute(f"select METER_CODE,avg(kwh) mean28,quantile_cont(kwh,0.95) p95_28,avg(case when kwh=0 then 1.0 else 0.0 end) zero_share_28 from base where slot_start>={d28} and slot_start<'{t0}'::timestamp group by 1").df(),
        "sc90": con.execute(f"select METER_CODE,avg(kwh) mean90 from base where slot_start>={d90} and slot_start<'{t0}'::timestamp group by 1").df(),
    }


def max_hist_slot_start(con, t0: str) -> pd.Timestamp:
    """Latest slot_start that features are allowed to use for origin t0."""
    return con.execute(f"select max(slot_start) from base where slot_start < '{t0}'::timestamp").fetchone()[0]
