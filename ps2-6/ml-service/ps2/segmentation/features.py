"""Per-meter behavioural features for segmentation (DuckDB only)."""
from __future__ import annotations

from pathlib import Path

import duckdb
import pandas as pd

from common.safe import safe_print
from config import (
    FEATURES_DIR,
    MIN_READINGS,
    PREPARED_DIR,
    TRAIN_END_EXCLUSIVE,
    TRAIN_START,
    VAL_END_EXCLUSIVE,
    VAL_START,
)

LOAD_ALL = str(PREPARED_DIR / "load_all.parquet").replace("\\", "/")
TRAIN_PERIOD_DAYS = 334  # 2025-09-01 .. 2026-07-31

FEATURE_SQL = """
WITH base AS (
    SELECT METER_CODE, "Int-kWh-I" AS kwh,
           INTERVAL_END_TIME - INTERVAL '15 minutes' AS slot_start
    FROM read_parquet(?, union_by_name = true)
),
src AS (
    SELECT * FROM base
    WHERE slot_start >= ?::TIMESTAMP AND slot_start < ?::TIMESTAMP
      AND kwh IS NOT NULL AND kwh >= 0
),
agg AS (
    SELECT
        METER_CODE,
        COUNT(*) AS n_readings,
        AVG(kwh) AS mean_kwh,
        QUANTILE_CONT(kwh, 0.95) AS p95_kwh,
        SUM(kwh) AS total_kwh,
        SUM(CASE WHEN EXTRACT(HOUR FROM slot_start) BETWEEN 18 AND 21 THEN kwh ELSE 0 END) AS evening_kwh,
        SUM(CASE WHEN EXTRACT(HOUR FROM slot_start) BETWEEN 6 AND 9 THEN kwh ELSE 0 END) AS morning_kwh,
        AVG(CASE WHEN EXTRACT(HOUR FROM slot_start) BETWEEN 0 AND 5 THEN kwh END) AS night_mean_kwh,
        AVG(CASE WHEN EXTRACT(HOUR FROM slot_start) BETWEEN 9 AND 16 THEN kwh END) AS day_mean_kwh,
        AVG(CASE WHEN ISODOW(slot_start) >= 6 THEN kwh END) AS weekend_mean_kwh,
        AVG(CASE WHEN ISODOW(slot_start) < 6 THEN kwh END) AS weekday_mean_kwh,
        AVG(CASE WHEN kwh = 0 THEN 1.0 ELSE 0.0 END) AS zero_share
    FROM src
    GROUP BY METER_CODE
)
SELECT
    METER_CODE,
    n_readings,
    mean_kwh,
    p95_kwh,
    COALESCE(p95_kwh / NULLIF(mean_kwh, 0), 0.0) AS peak_to_avg,
    COALESCE(evening_kwh / NULLIF(total_kwh, 0), 0.0) AS evening_share,
    COALESCE(morning_kwh / NULLIF(total_kwh, 0), 0.0) AS morning_share,
    COALESCE(night_mean_kwh / NULLIF(day_mean_kwh, 0), 0.0) AS night_day_ratio,
    COALESCE(weekend_mean_kwh / NULLIF(weekday_mean_kwh, 0), 0.0) AS weekend_ratio,
    zero_share
FROM agg
WHERE n_readings >= ?
ORDER BY METER_CODE
"""


def _scaled_min_readings(start: str, end_exclusive: str, override: int | None) -> int:
    if override is not None:
        return int(override)
    days = (pd.Timestamp(end_exclusive) - pd.Timestamp(start)).days
    return max(1, int(round(MIN_READINGS * days / TRAIN_PERIOD_DAYS)))


def _members_in_period(con, start: str, end_exclusive: str, source: str) -> int:
    return int(con.execute(
        """
        SELECT COUNT(DISTINCT METER_CODE)
        FROM read_parquet(?, union_by_name=true)
        WHERE INTERVAL_END_TIME - INTERVAL '15 minutes' >= ?::TIMESTAMP
          AND INTERVAL_END_TIME - INTERVAL '15 minutes' <  ?::TIMESTAMP
          AND "Int-kWh-I" IS NOT NULL AND "Int-kWh-I" >= 0
        """,
        [source, start, end_exclusive],
    ).fetchone()[0])


def build_features(name: str, start: str, end_exclusive: str,
                   min_readings: int | None = None, source: str = LOAD_ALL) -> Path:
    FEATURES_DIR.mkdir(parents=True, exist_ok=True)
    out = FEATURES_DIR / f"seg_{name}.parquet"
    mr = _scaled_min_readings(start, end_exclusive, min_readings)
    con = duckdb.connect()
    try:
        before = _members_in_period(con, start, end_exclusive, source)
        df = con.execute(FEATURE_SQL, [source, start, end_exclusive, mr]).df()
    finally:
        con.close()
    if df.empty:
        raise RuntimeError(f"No members met min_readings={mr} for {name}")
    df.to_parquet(out, index=False)
    dropped = before - len(df)
    print(f"[features:{name}] members={len(df)} dropped_below_min={dropped} "
          f"min_readings={mr} range={start}..{end_exclusive} -> {out}")
    _print_feature_spread(df)
    return out


def _print_feature_spread(df: pd.DataFrame) -> None:
    cols = [c for c in df.columns if c not in {"METER_CODE", "n_readings"}]
    rows = []
    for c in cols:
        s = df[c].astype(float)
        rows.append({"feature": c, "min": s.min(), "median": s.median(), "max": s.max()})
    safe_print(pd.DataFrame(rows))


def feature_path(name: str) -> Path:
    return FEATURES_DIR / f"seg_{name}.parquet"


def load_features(name: str) -> pd.DataFrame:
    path = feature_path(name)
    if not path.exists():
        raise FileNotFoundError(f"Missing {path}; run feature build first.")
    return pd.read_parquet(path)


def month_periods() -> list[tuple[str, str, str]]:
    """Return (name, start, end_exclusive) for each training month."""
    periods = pd.period_range(TRAIN_START[:7], "2026-07", freq="M")
    out = []
    for p in periods:
        start = p.start_time.strftime("%Y-%m-%d")
        end = (p.end_time.normalize() + pd.Timedelta(days=1)).strftime("%Y-%m-%d")
        out.append((f"m{p.strftime('%Y_%m')}", start, end))
    return out


def build_all() -> dict[str, Path]:
    paths = {
        "train": build_features("train", TRAIN_START, TRAIN_END_EXCLUSIVE),
        "val": build_features("val", VAL_START, VAL_END_EXCLUSIVE),
    }
    for name, start, end in month_periods():
        paths[name] = build_features(name, start, end)
    return paths
