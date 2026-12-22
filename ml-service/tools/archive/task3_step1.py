"""Task 3 Step 1: data coverage by month + test-key check. Aggregates only."""
import sys
sys.path.insert(0, ".")

import duckdb
import pandas as pd

from common.safe import safe_print, safe_summary
from config import PREPARED_DIR


def main():
    con = duckdb.connect()
    load = str(PREPARED_DIR / "load_all.parquet").replace("\\", "/")
    q = f"""
        select strftime('%Y-%m', "INTERVAL_END_TIME" - interval '15 minutes') as month,
               count(*) as rows,
               count(distinct METER_CODE) as meters,
               count(distinct (METER_CODE, cast("INTERVAL_END_TIME" - interval '15 minutes' as date))) as meter_days
        from read_parquet('{load}')
        group by 1 order by 1
    """
    cov = con.execute(q).df()
    safe_print(safe_summary(cov.rename(columns={"rows": "readings", "meters": "members", "meter_days": "member_days", "month": "month"})))

    tk = pd.read_parquet(PREPARED_DIR / "test_keys.parquet")
    tk = tk.copy()
    tk["slot"] = tk["INTERVAL_END_TIME"] - pd.Timedelta(minutes=15)
    tk["date"] = tk["slot"].dt.date
    dup = int(tk.duplicated(subset=["METER_CODE", "INTERVAL_END_TIME"]).sum())
    per_day = tk.groupby("date").size()
    per_meter_day = tk.groupby(["METER_CODE", "date"]).size()
    # do all test meters exist in load_all?
    meters_load = set(con.execute(f"select distinct METER_CODE from read_parquet('{load}')").df()["METER_CODE"])
    meters_test = set(tk["METER_CODE"])
    summary = {
        "test_key_rows": int(len(tk)),
        "test_key_columns": list(tk.columns[:2]),
        "duplicate_meter_interval_keys": dup,
        "unique_meters": int(tk["METER_CODE"].nunique()),
        "date_min": str(tk["slot"].min()),
        "date_max": str(tk["slot"].max()),
        "days": int(per_day.size),
        "keys_per_day_min": int(per_day.min()),
        "keys_per_day_median": int(per_day.median()),
        "keys_per_day_max": int(per_day.max()),
        "intervals_per_meter_day_min": int(per_meter_day.min()),
        "intervals_per_meter_day_median": int(per_meter_day.median()),
        "intervals_per_meter_day_max": int(per_meter_day.max()),
        "test_meters_found_in_load_all_pct": round(100 * len(meters_test & meters_load) / max(len(meters_test), 1), 2),
        "load_all_unique_meters": int(len(meters_load)),
    }
    print("TEST-KEY CHECK (aggregates only):")
    for k, v in summary.items():
        print(f"  {k}: {v}")


if __name__ == "__main__":
    main()
