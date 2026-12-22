"""Query helpers for Task 2 anomaly results (aggregates only for area views).

    health_for(meter_code, start, end)   -> "Check meter" | "Data missing" | "Normal"
    anomalies_for(meter_code, start, end)-> DataFrame of flagged days (needs investigation)
    area_summary(start, end)             -> aggregate counts only, no IDs
"""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path

import joblib
import pandas as pd

import config

_FLAGS_PATH = config.FEATURES_DIR / "anomaly_flags.parquet"
_MODEL_PATH = config.MODELS_DIR / "anomaly.joblib"


@lru_cache(maxsize=1)
def _flags() -> pd.DataFrame:
    df = pd.read_parquet(_FLAGS_PATH)
    df["day"] = pd.to_datetime(df["day"])
    return df


@lru_cache(maxsize=1)
def _model() -> dict:
    return joblib.load(_MODEL_PATH)


def _end_exclusive(end: str) -> pd.Timestamp:
    ts = pd.Timestamp(end)
    return ts + pd.Timedelta(days=1) if ts == ts.normalize() else ts


def _slice(meter_code: str, start: str, end: str) -> pd.DataFrame:
    f = _flags()
    m = (f["METER_CODE"] == meter_code) & (f["day"] >= pd.Timestamp(start)) & (
        f["day"] < _end_exclusive(end)
    )
    return f[m]


def _health_label(sub: pd.DataFrame, cfg: dict, start: str, end: str) -> str:
    if sub.empty:
        return "Normal"
    expected = pd.period_range(
        pd.Timestamp(start).to_period("M"), pd.Timestamp(end).to_period("M"), freq="M"
    )
    sub = sub.copy()
    sub["_m"] = sub["day"].dt.to_period("M")
    check_ok = True
    for m in expected:
        sm = sub[sub["_m"] == m]
        if sm.empty or float((sm["severity"] == "HIGH").mean()) <= cfg["HEALTH_HIGH_SHARE"]:
            check_ok = False
            break
    if check_ok:
        return "Check meter"
    high_share = float((sub["severity"] == "HIGH").mean())
    missing_share = float(sub["reason_codes"].str.contains("MISSING_DATA").mean())
    if len(sub[sub["severity"] != "NONE"]) and missing_share >= 0.25 and missing_share > high_share:
        return "Data missing"
    return "Normal"


def health_for(meter_code: str, start: str, end: str) -> str:
    """Meter-health label for [start, end] (end date inclusive).

    "Check meter" requires HIGH days on at least HEALTH_HIGH_SHARE of days in
    EVERY calendar month covered by the range (e.g. both validation months).
    "Data missing" when MISSING_DATA days dominate; else "Normal".
    """
    cfg = _model()["config"]
    return _health_label(_slice(meter_code, start, end), cfg, start, end)


def health_label_old_rule(sub: pd.DataFrame, cfg: dict) -> str:
    """Previous rule (single-period HIGH share) - for before/after comparison."""
    if sub.empty:
        return "Normal"
    if float((sub["severity"] == "HIGH").mean()) > cfg["HEALTH_HIGH_SHARE"]:
        return "Check meter"
    high_share = float((sub["severity"] == "HIGH").mean())
    missing_share = float(sub["reason_codes"].str.contains("MISSING_DATA").mean())
    if len(sub[sub["severity"] != "NONE"]) and missing_share >= 0.25 and missing_share > high_share:
        return "Data missing"
    return "Normal"


def anomalies_for(meter_code: str, start: str, end: str) -> pd.DataFrame:
    """Flagged days for one meter in [start, end]; 'needs investigation' only."""
    sub = _slice(meter_code, start, end)
    return sub[sub["severity"] != "NONE"].copy()


def area_summary(start: str, end: str) -> dict:
    """Aggregate-only summary over a date range. No meter IDs."""
    f = _flags()
    m = (f["day"] >= pd.Timestamp(start)) & (f["day"] < _end_exclusive(end))
    sub = f[m]
    sev_counts = sub["severity"].value_counts().to_dict()
    reason_counts = {}
    for codes in sub.loc[sub["severity"] != "NONE", "reason_codes"]:
        for c in str(codes).split("|"):
            if c:
                reason_counts[c] = reason_counts.get(c, 0) + 1
    top_reasons = dict(
        sorted(reason_counts.items(), key=lambda kv: -kv[1])[:15]
    )
    return {
        "period": [start, end],
        "meter_days": int(len(sub)),
        "meters": int(sub["METER_CODE"].nunique()),
        "severity_counts": {k: int(v) for k, v in sev_counts.items()},
        "severity_share": {
            k: round(v / max(len(sub), 1), 5) for k, v in sev_counts.items()
        },
        "top_reason_codes": {k: int(v) for k, v in top_reasons.items()},
        "wording": "needs investigation; no theft/tampering/fraud claims",
    }
