"""Data-quality and consumer-link checks on the prepared tables.

Aggregates only. Writes C:\\Hackathon\\work\\reports\\data_quality.json.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import duckdb
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from common.safe import safe_print
from config import PREPARED_DIR, REPORTS_DIR

LOAD_ALL = str(PREPARED_DIR / "load_all.parquet").replace("\\", "/")
CONSUMER = str(PREPARED_DIR / "consumer_details.parquet").replace("\\", "/")


def _one(con, sql):
    return con.execute(sql).fetchone()


def quality(con) -> tuple[pd.DataFrame, dict]:
    # Per-member missing-interval share (span from first to last reading).
    miss = _one(con, f"""
        WITH per AS (
            SELECT METER_CODE, COUNT(*) AS n,
                   MIN(INTERVAL_END_TIME - INTERVAL '15 minutes') AS first_start,
                   MAX(INTERVAL_END_TIME - INTERVAL '15 minutes') AS last_start
            FROM read_parquet('{LOAD_ALL}')
            GROUP BY METER_CODE
        ), calc AS (
            SELECT GREATEST(
                1 - n / ((EXTRACT(EPOCH FROM (last_start - first_start)) / 900.0) + 1), 0
            ) AS missing_share
            FROM per
        )
        SELECT MIN(missing_share), MEDIAN(missing_share),
               QUANTILE_CONT(missing_share, 0.95), AVG(missing_share), COUNT(*)
        FROM calc
    """)
    total, zero, neg, members, min_reads, lt1000, n_days, dtype = _one(con, f"""
        WITH base AS (
            SELECT "Int-kWh-I" AS kwh,
                   INTERVAL_END_TIME - INTERVAL '15 minutes' AS slot_start
            FROM read_parquet('{LOAD_ALL}')
        ), per AS (
            SELECT COUNT(*) AS n FROM base
        )
        SELECT
            (SELECT COUNT(*) FROM base),
            (SELECT AVG(CASE WHEN kwh = 0 THEN 1.0 ELSE 0.0 END) FROM base),
            (SELECT COUNT(*) FROM base WHERE kwh < 0),
            (SELECT COUNT(DISTINCT METER_CODE) FROM read_parquet('{LOAD_ALL}')),
            (SELECT MIN(n) FROM (SELECT COUNT(*) AS n FROM read_parquet('{LOAD_ALL}') GROUP BY METER_CODE)),
            (SELECT COUNT(*) FROM (SELECT COUNT(*) AS n FROM read_parquet('{LOAD_ALL}') GROUP BY METER_CODE) WHERE n < 1000),
            (SELECT COUNT(DISTINCT CAST(slot_start AS DATE)) FROM base),
            (SELECT typeof(INTERVAL_END_TIME) FROM read_parquet('{LOAD_ALL}') LIMIT 1)
    """)
    ipd = total / (members * n_days) if members and n_days else float("nan")

    rows = [
        {"metric": "missing_share_per_member", "min": miss[0], "median": miss[1], "p95": miss[2], "mean": miss[3], "n_members": int(miss[4])},
        {"metric": "zero_reading_share", "min": None, "median": None, "p95": None, "mean": zero, "n_members": int(total)},
        {"metric": "negative_readings", "min": None, "median": None, "p95": None, "mean": neg, "n_members": int(total)},
        {"metric": "members_total", "min": None, "median": None, "p95": None, "mean": members, "n_members": int(members)},
        {"metric": "min_readings_per_member", "min": min_reads, "median": None, "p95": None, "mean": None, "n_members": int(members)},
        {"metric": "members_under_1000_readings", "min": None, "median": None, "p95": None, "mean": lt1000, "n_members": int(members)},
        {"metric": "intervals_per_day", "min": None, "median": None, "p95": None, "mean": ipd, "n_members": int(members)},
        {"metric": "distinct_days", "min": None, "median": None, "p95": None, "mean": n_days, "n_members": int(members)},
        {"metric": "interval_end_time_type", "min": None, "median": None, "p95": None, "mean": dtype, "n_members": ""},
    ]
    df = pd.DataFrame(rows)
    return df, {"rows": rows, "intervals_per_day": ipd}


def link_check(con) -> pd.DataFrame:
    matched, n_load, n_cons = _one(con, f"""
        WITH l AS (SELECT DISTINCT METER_CODE FROM read_parquet('{LOAD_ALL}')),
             c AS (SELECT DISTINCT meter_code FROM read_parquet('{CONSUMER}')),
             m AS (SELECT COUNT(*) AS n FROM l JOIN c ON l.METER_CODE = c.meter_code)
        SELECT m.n, (SELECT COUNT(*) FROM l), (SELECT COUNT(*) FROM c) FROM m
    """)
    return pd.DataFrame([
        {"side": "load_survey", "pct_matched": 100.0 * matched / n_load, "n_members": int(n_load), "n_reference": int(n_cons)},
        {"side": "consumer_details", "pct_matched": 100.0 * matched / n_cons, "n_members": int(n_cons), "n_reference": int(n_load)},
    ])


def main() -> None:
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    con = duckdb.connect()
    try:
        qdf, qjson = quality(con)
        ldf = link_check(con)
    finally:
        con.close()

    out = REPORTS_DIR / "data_quality.json"
    out.write_text(json.dumps({"quality": qjson["rows"], "link_check": ldf.to_dict("records")}, indent=2), encoding="utf-8")

    print("Data quality (aggregates only):")
    safe_print(qdf)
    print("Consumer link check (aggregates only):")
    safe_print(ldf)
    print(f"Details written to {out}")


if __name__ == "__main__":
    main()
