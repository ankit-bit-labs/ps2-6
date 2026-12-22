"""Task 3 Steps 2-5: leakage-safe baselines + validation WAPE. No final model."""
import sys
sys.path.insert(0, ".")

import json

import duckdb
import numpy as np
import pandas as pd

from common.safe import safe_print, safe_summary
from config import PREPARED_DIR, REPORTS_DIR, VAL_END_EXCLUSIVE, VAL_START


def main():
    con = duckdb.connect()
    load = str(PREPARED_DIR / "load_all.parquet").replace("\\", "/")
    # base: one row per interval, slot_start timestamp + slot 0..95, through Sep-2026 (no Oct)
    con.execute(f"""
        create or replace table base as
        select METER_CODE,
               ("INTERVAL_END_TIME" - interval '15 minutes') as slot_start,
               cast((extract(hour from ("INTERVAL_END_TIME" - interval '15 minutes'))*60
                     + extract(minute from ("INTERVAL_END_TIME" - interval '15 minutes')))/15 as int) as slot,
               "Int-kWh-I" as kwh
        from read_parquet('{load}')
        where "INTERVAL_END_TIME" >= '2025-09-01'::timestamp
          and "INTERVAL_END_TIME" < '2026-10-01'::timestamp
    """)
    # leakage-safe rolling baselines: each window only uses rows BEFORE the current row
    con.execute("""
        create or replace table val as
        select METER_CODE, slot_start, slot, kwh,
               lag(kwh,1)  over w as prev_day_same_slot,
               lag(kwh,7)  over w as prev_week_same_slot,
               avg(kwh)    over (partition by METER_CODE, slot order by slot_start
                                 rows between 28 preceding and 1 preceding) as slot_mean_28d,
               avg(kwh)    over (partition by METER_CODE, slot order by slot_start
                                 rows between 56 preceding and 1 preceding) as slot_mean_56d
        from base
        where slot_start >= $1::timestamp and slot_start < $2::timestamp
        window w as (partition by METER_CODE, slot order by slot_start)
    """, [VAL_START, VAL_END_EXCLUSIVE])
    # fixed train-only aggregates (train ends before VAL_START -> no leakage for validation)
    con.execute(f"""
        create or replace table train_agg as
        select b.METER_CODE, b.slot,
               avg(b.kwh) as train_slot_mean
        from base b
        where b.slot_start < '{VAL_START}'::timestamp
        group by 1,2
    """)
    con.execute(f"""
        create or replace table meter_agg as
        select METER_CODE, avg(kwh) as train_meter_mean
        from base where slot_start < '{VAL_START}'::timestamp group by 1
    """)
    con.execute(f"""
        create or replace table slot_agg as
        select slot, avg(kwh) as global_slot_mean
        from base where slot_start < '{VAL_START}'::timestamp group by 1
    """)
    df = con.execute("""
        select v.METER_CODE, v.slot_start, v.slot, v.kwh,
               v.prev_day_same_slot, v.prev_week_same_slot,
               v.slot_mean_28d, v.slot_mean_56d,
               t.train_slot_mean, m.train_meter_mean, s.global_slot_mean
        from val v
        left join train_agg t on v.METER_CODE=t.METER_CODE and v.slot=t.slot
        left join meter_agg m on v.METER_CODE=m.METER_CODE
        left join slot_agg  s on v.slot=s.slot
    """).df()

    df["month"] = df["slot_start"].dt.strftime("%Y-%m")
    preds = {
        "prev_day_same_slot": df["prev_day_same_slot"],
        "prev_week_same_slot": df["prev_week_same_slot"],
        "slot_mean_28d": df["slot_mean_28d"],
        "slot_mean_56d": df["slot_mean_56d"],
        "train_slot_mean": df["train_slot_mean"],
        "train_meter_mean": df["train_meter_mean"],
        "global_slot_mean": df["global_slot_mean"],
        "zero": pd.Series(0.0, index=df.index),
    }
    # fall back to train_meter_mean then global_slot_mean then 0 for any null prediction
    fb1 = df["train_meter_mean"].fillna(df["global_slot_mean"]).fillna(0.0)
    for k, s in preds.items():
        preds[k] = s.fillna(fb1).clip(lower=0.0)

    y = df["kwh"].astype(float)
    denom = float(y.abs().sum())
    rows = []
    for name, p in preds.items():
        p = p.astype(float)
        rows.append({
            "baseline": name,
            "n": int(len(df)),
            "wape": round(float((y - p).abs().sum() / denom), 4),
            "mae": round(float((y - p).abs().mean()), 5),
        })
    wape_df = pd.DataFrame(rows).sort_values("wape")
    # by month for the top baselines
    by_month = {}
    for name in ["prev_week_same_slot", "slot_mean_28d", "slot_mean_56d", "train_slot_mean"]:
        p = preds[name].astype(float)
        tmp = pd.DataFrame({"month": df["month"], "a": y, "p": p})
        g = tmp.groupby("month").apply(lambda d: (d["a"] - d["p"]).abs().sum() / d["a"].abs().sum(), include_groups=False)
        by_month[name] = {m: round(float(v), 4) for m, v in g.items()}

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    wape_df.to_csv(REPORTS_DIR / "task3_baselines.csv", index=False)
    out = {"validation_window": f"{VAL_START}..{VAL_END_EXCLUSIVE}", "n_val_rows": int(len(df)),
           "wape": wape_df.to_dict("records"), "wape_by_month": by_month,
           "note": "All features use only data before each forecast origin (rolling windows) or train-only aggregates (before VAL_START). No October data used. HOLIDAYS empty -> no holiday features. TEAMID placeholder."}
    (REPORTS_DIR / "task3_baselines.json").write_text(json.dumps(out, indent=2), encoding="utf-8")

    print("VALIDATION WINDOW:", out["validation_window"], "rows:", len(df))
    print("WAPE TABLE (Step 5) - lower is better:")
    safe_print(wape_df.rename(columns={"baseline": "method", "wape": "wape", "mae": "mae"}))
    print("WAPE by month:")
    for m, d in by_month.items():
        print(" ", m, d)


if __name__ == "__main__":
    main()
