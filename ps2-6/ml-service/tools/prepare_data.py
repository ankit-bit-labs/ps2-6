"""Prepare combined parquet tables in <WORK_DIR>/prepared.

Read-only sources:
  - load survey + consumer details: local parquet already on this PC
    (<PARQUET_SRC>, set via the PARQUET_SRC env var; default <DATA_DIR>/parquet)
  - October test keys: <DATA_DIR>/meter_load_survey.csv (keys only)

Prints aggregates only (counts, dates, sizes). Never prints rows or IDs.
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import duckdb
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from common.safe import safe_print
from config import DATA_DIR, PREPARED_DIR, REPORTS_DIR

# Read-only parquet source for the full load survey (train + validation).
PARQUET_SRC = Path(os.environ.get("PARQUET_SRC", str(DATA_DIR / "parquet")))


def _glob(parts: list[str]) -> str:
    return "', '".join(str(PARQUET_SRC / p).replace("\\", "/") for p in parts)


def _union_load_sql() -> str:
    train = _glob(["train/meter_load_survey/*.parquet"])
    val = _glob(["val/meter_load_survey/*.parquet"])
    return (
        "SELECT METER_CODE, INTERVAL_END_TIME, \"Int-kWh-I\" FROM "
        f"read_parquet('{train}', union_by_name=true) "
        "UNION ALL BY NAME "
        "SELECT METER_CODE, INTERVAL_END_TIME, \"Int-kWh-I\" FROM "
        f"read_parquet('{val}', union_by_name=true)"
    )


def _scalar(con, sql: str):
    return con.execute(sql).fetchone()[0]


def build_load_all(con) -> dict:
    src = _union_load_sql()
    total = int(_scalar(con, f"SELECT COUNT(*) FROM ({src})"))
    distinct_keys = int(_scalar(
        con, f"SELECT COUNT(*) FROM (SELECT DISTINCT METER_CODE, INTERVAL_END_TIME FROM ({src}))"
    ))
    members = int(_scalar(con, f"SELECT COUNT(DISTINCT METER_CODE) FROM ({src})"))
    dmin, dmax = con.execute(
        f"SELECT MIN(INTERVAL_END_TIME), MAX(INTERVAL_END_TIME) FROM ({src})"
    ).fetchone()

    out = PREPARED_DIR / "load_all.parquet"
    con.execute(
        f"""
        COPY (
            SELECT METER_CODE, INTERVAL_END_TIME, "Int-kWh-I"
            FROM ({src}) AS s
            QUALIFY ROW_NUMBER() OVER (
                PARTITION BY METER_CODE, INTERVAL_END_TIME
                ORDER BY "Int-kWh-I"
            ) = 1
        ) TO '{str(out).replace(chr(92), '/')}' (FORMAT PARQUET)
        """
    )
    rows_out = int(_scalar(con, f"SELECT COUNT(*) FROM read_parquet('{str(out).replace(chr(92), '/')}')"))
    return {
        "dataset": "load_all",
        "n_rows": rows_out,
        "duplicates_removed": total - rows_out,
        "n_members": members,
        "n_distinct_keys": distinct_keys,
        "date_min": str(dmin),
        "date_max": str(dmax),
        "path": str(out),
    }


def copy_consumer_details(con) -> dict:
    src = PARQUET_SRC / "reference" / "consumer_details.parquet"
    out = PREPARED_DIR / "consumer_details.parquet"
    con.execute(
        f"COPY (SELECT * FROM read_parquet('{str(src).replace(chr(92), '/')}')) "
        f"TO '{str(out).replace(chr(92), '/')}' (FORMAT PARQUET)"
    )
    n = int(_scalar(con, f"SELECT COUNT(*) FROM read_parquet('{str(out).replace(chr(92), '/')}')"))
    return {"dataset": "consumer_details", "n_rows": n, "duplicates_removed": 0,
            "n_members": None, "date_min": None, "date_max": None, "path": str(out)}


def build_test_keys(con) -> dict:
    src = DATA_DIR / "meter_load_survey.csv"
    out = PREPARED_DIR / "test_keys.parquet"
    pat = str(src).replace("\\", "/")
    con.execute(
        f"""
        COPY (
            SELECT METER_CODE, INTERVAL_END_TIME
            FROM read_csv('{pat}', header=true)
            QUALIFY ROW_NUMBER() OVER (
                PARTITION BY METER_CODE, INTERVAL_END_TIME
                ORDER BY INTERVAL_END_TIME
            ) = 1
        ) TO '{str(out).replace(chr(92), '/')}' (FORMAT PARQUET)
        """
    )
    n = int(_scalar(con, f"SELECT COUNT(*) FROM read_parquet('{str(out).replace(chr(92), '/')}')"))
    members = int(_scalar(
        con, f"SELECT COUNT(DISTINCT METER_CODE) FROM read_parquet('{str(out).replace(chr(92), '/')}')"
    ))
    dmin, dmax = con.execute(
        f"SELECT MIN(INTERVAL_END_TIME), MAX(INTERVAL_END_TIME) FROM read_parquet('{str(out).replace(chr(92), '/')}')"
    ).fetchone()
    return {"dataset": "test_keys_october", "n_rows": n, "duplicates_removed": 0,
            "n_members": members, "date_min": str(dmin), "date_max": str(dmax), "path": str(out)}


def main() -> None:
    PREPARED_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    con = duckdb.connect()
    results = []
    try:
        results.append(build_load_all(con))
        results.append(copy_consumer_details(con))
        results.append(build_test_keys(con))
    finally:
        con.close()

    summary = pd.DataFrame([{
        "dataset": r["dataset"],
        "n_rows": r["n_rows"],
        "n_members": r["n_members"] if r["n_members"] is not None else "",
        "duplicates_removed": r["duplicates_removed"],
        "date_min": r["date_min"] or "",
        "date_max": r["date_max"] or "",
    } for r in results])

    out_json = REPORTS_DIR / "data_prep.json"
    out_json.write_text(json.dumps({"prepared_from": str(PARQUET_SRC), "tables": results}, indent=2), encoding="utf-8")

    print("Prepared tables (aggregates only):")
    safe_print(summary)
    print(f"Details written to {out_json}")


if __name__ == "__main__":
    main()
