"""Rule-based anomaly flags on daily meter features (Task 2).

Thresholds come from config. Zeros inside power-fail windows are
already excluded upstream via longest_unexplained_zero_run, so
UNEXPLAINED_ZERO never fires on explained outage zeros.
"""
from __future__ import annotations

import pandas as pd

import config

RULE_COLUMNS = [
    "NEGATIVE",
    "FLAT_LINE",
    "MISSING_DATA",
    "UNEXPLAINED_ZERO",
    "SUDDEN_JUMP",
    "SUDDEN_DROP",
    "EVENT_BURST",
]
HIGH_RULES = {"NEGATIVE", "UNEXPLAINED_ZERO", "FLAT_LINE", "SUDDEN_JUMP", "SUDDEN_DROP"}
MED_RULES = {"MISSING_DATA", "EVENT_BURST"}


def apply_rules(
    daily: pd.DataFrame,
    event_burst_min: float,
    cfg=config,
) -> pd.DataFrame:
    """Return boolean flag columns, one per rule, aligned to `daily`."""
    flags = pd.DataFrame(index=daily.index)
    flags["NEGATIVE"] = daily["n_negative"] > 0
    flags["FLAT_LINE"] = daily["longest_flat_run"] >= cfg.FLAT_RUN_MIN
    flags["MISSING_DATA"] = daily["n_missing"] >= cfg.SLOTS_PER_DAY * cfg.MISSING_SHARE_MIN
    flags["UNEXPLAINED_ZERO"] = daily["longest_unexplained_zero_run"] >= cfg.ZERO_RUN_MIN
    has_hist = daily["hist_days"] >= cfg.MIN_HISTORY_DAYS
    ratio = daily["ratio_to_median"]
    # A day with zero recorded consumption cannot have a meaningful ratio;
    # all-zero days are covered by UNEXPLAINED_ZERO / MISSING_DATA instead.
    positive = daily["daily_kwh"] > 0
    flags["SUDDEN_JUMP"] = has_hist & positive & (ratio >= cfg.JUMP_RATIO_MIN)
    flags["SUDDEN_DROP"] = has_hist & positive & (ratio <= cfg.DROP_RATIO_MAX)
    flags["EVENT_BURST"] = daily["n_events"] >= event_burst_min
    return flags[RULE_COLUMNS]
