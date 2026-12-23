"""Labels for the complaint models: exact spellings, sub-type->type map,
resolution hours and the impact label. Never prints rows or IDs."""
from __future__ import annotations

import numpy as np
import pandas as pd

from config import (
    C_CATEGORY, C_COMPLETION_DATE, C_COMPLETION_TIME, C_COMPLAINT_DATE,
    C_COMPLAINT_TIME, C_RURAL_URBAN, C_SECTION, C_SOURCE, C_STATUS, C_SUB_DIVISION,
    C_SUB_TYPE, C_TYPE, PS6_CANCELLED_MARK, PS6_IMPACT_WINDOW_MIN, PS6_LABEL_COLS,
)

# The 7 complaint types, spelled exactly as in the data.
COMPLAINT_TYPES = [
    "No Power Supply-Individual",
    "No Power Supply-Area",
    "Supply Issues",
    "Meter Management",
    "Billing Matters",
    "Emergency",
    "Meter Reading",
]
EMERGENCY_TYPE = "Emergency"

# Intake timestamp helpers -------------------------------------------------

def intake_ts(df: pd.DataFrame) -> pd.Series:
    """Complaint intake timestamp = complaint_date (midnight) + complaint_time."""
    d = pd.to_datetime(df[C_COMPLAINT_DATE]).dt.normalize()
    t = pd.to_timedelta(df[C_COMPLAINT_TIME].astype(str))
    return d + t


def completion_ts(df: pd.DataFrame) -> pd.Series:
    """Completion timestamp, NaT where either part is missing."""
    d = pd.to_datetime(df[C_COMPLETION_DATE], errors="coerce")
    t = pd.to_timedelta(df[C_COMPLETION_TIME].astype(str), errors="coerce")
    out = d.dt.normalize() + t
    out = out.where(d.notna() & t.notna(), pd.NaT)
    return out


# Sub-type -> type ---------------------------------------------------------

def subtype_to_type_map(df: pd.DataFrame) -> dict[str, str]:
    """Build the sub-type -> type map from labelled rows and verify each
    sub-type belongs to exactly one type. Raises on violation."""
    pairs = (df[[C_SUB_TYPE, C_TYPE]].dropna()
             .drop_duplicates())
    counts = pairs.groupby(C_SUB_TYPE)[C_TYPE].nunique()
    bad = counts[counts > 1]
    if len(bad):
        raise ValueError(f"sub-types with >1 type: {len(bad)}")
    return pairs.drop_duplicates(C_SUB_TYPE).set_index(C_SUB_TYPE)[C_TYPE].to_dict()


def type_for_subtype(subtype, mapping: dict[str, str]) -> str:
    return mapping.get(subtype)


# Resolution hours ---------------------------------------------------------

def resolution_hours(df: pd.DataFrame) -> pd.Series:
    """Hours from intake to completion. NaN where completion is missing."""
    delta = (completion_ts(df) - intake_ts(df)).dt.total_seconds() / 3600.0
    return delta


def is_cancelled(df: pd.DataFrame) -> pd.Series:
    return df[C_STATUS].astype(str).str.contains(PS6_CANCELLED_MARK, case=False, na=False)


def is_completed_not_cancelled(df: pd.DataFrame) -> pd.Series:
    """Rows usable for the resolution-time model: has a completion timestamp,
    is not cancelled, and hours are non-negative."""
    hrs = resolution_hours(df)
    return (~is_cancelled(df)) & hrs.notna() & (hrs >= 0)


# Impact label -------------------------------------------------------------

def impact_labels(df: pd.DataFrame, window_min: int = PS6_IMPACT_WINDOW_MIN,
                  unlabelled_tail_min: int = PS6_IMPACT_WINDOW_MIN) -> pd.Series:
    """For each complaint, count OTHER complaints in the SAME section whose
    intake time falls in (t, t + window_min]. Uses intake times only (never
    outcomes). Rows in the last ``unlabelled_tail_min`` of the split get NaN.

    ``df`` must contain C_SECTION; intake time comes from intake_ts().
    Returns a Series aligned to df.index."""
    ts = intake_ts(df)
    work = pd.DataFrame({
        "pos": np.arange(len(df)),
        "sec": df[C_SECTION].astype(str).to_numpy(),
        "ts": pd.to_datetime(ts).to_numpy(),
    })
    work = work.sort_values(["sec", "ts"], kind="mergesort").reset_index(drop=True)
    n = len(work)
    result = np.zeros(n, dtype=np.float64)
    tsv = work["ts"].to_numpy()
    # per-section contiguous slices (sorted by sec then ts)
    sec_arr = work["sec"].to_numpy()
    bounds = np.flatnonzero(np.r_[True, sec_arr[1:] != sec_arr[:-1], True])
    for lo_i, hi_i in zip(bounds[:-1], bounds[1:]):
        st = tsv[lo_i:hi_i]
        # for each row j: others with ts in (st_j, st_j + window]
        # lo = first idx with ts > t_j (excludes self and same-ts rows)
        # hi = first idx with ts > t_j + window
        # others in (t_j, t_j+win] = indices lo..hi-1
        lo = np.searchsorted(st, st, side="right")
        hi = np.searchsorted(st, st + np.timedelta64(window_min, "m"),
                             side="right")
        cnt = hi - lo
        result[lo_i:hi_i] = np.maximum(cnt, 0)
    out_sorted = pd.Series(result)
    # unlabel the last `unlabelled_tail_min` of the split
    tmax = work["ts"].max()
    tail = work["ts"] > (tmax - pd.Timedelta(minutes=unlabelled_tail_min))
    out_sorted = out_sorted.mask(tail.to_numpy(), np.nan)
    # map back to original positions
    final = pd.Series(np.nan, index=np.arange(len(df)), dtype="float64")
    final.iloc[work["pos"].to_numpy()] = out_sorted.to_numpy()
    final.index = df.index
    return final
