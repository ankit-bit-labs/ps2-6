"""PS6 features: intake-time fields + past-only complaint counts.

Leakage rules enforced here:
- Only the 9 intake fields present in the test file are used (plus derived
  time features). Label columns are never read as features.
- Count features count complaints BEFORE the current one, using intake rows
  of ALL splits sorted by time (allowed by spec). No outcomes are used.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

from config import (
    C_CATEGORY, C_CIRCLE, C_COMPLETION_DATE, C_COMPLETION_TIME, C_COMPLAINT_DATE,
    C_COMPLAINT_TIME, C_DIVISION, C_OFFICE, C_RURAL_URBAN, C_SECTION, C_SOURCE,
    C_STATUS, C_SUB_DIVISION, C_SUB_TYPE, C_TYPE,
    FEATURES_DIR, PS6_COUNT_WINDOWS_H, PS6_INTAKE_COLS, PS6_NUM_THREADS,
    PS6_RARE_MIN, PS6_SECTION_BASELINE_DAYS, PS6_SPLITS, PS6_TEST_PARQUET,
    PS6_TRAIN_PARQUET, PS6_VAL_PARQUET,
)
from ps6.labels import intake_ts

SPLIT_PARQUETS = {"train": PS6_TRAIN_PARQUET, "val": PS6_VAL_PARQUET,
                  "test": PS6_TEST_PARQUET}
PS6_CACHE = FEATURES_DIR / "ps6"
OTHER_LEVEL = "__OTHER__"

TIME_FEATURES = ["hour", "minute", "weekday", "dayofmonth", "month", "weekend"]
CAT_FEATURES = [C_SOURCE, C_CIRCLE, C_DIVISION, C_SUB_DIVISION, C_SECTION,
                C_RURAL_URBAN, C_CATEGORY]
# count features: per group level x window, plus section-relative
COUNT_GROUPS = {"sec": C_SECTION, "subdiv": C_SUB_DIVISION, "cat": C_CATEGORY}
COUNT_FEATURES = ([f"cnt_{g}_{w}h" for g in COUNT_GROUPS for w in PS6_COUNT_WINDOWS_H]
                  + ["sec_rel_24h"])
FEATURE_COLUMNS = TIME_FEATURES + CAT_FEATURES + COUNT_FEATURES


def load_split(split: str) -> pd.DataFrame:
    """Raw complaints for one split with an '_ts' intake timestamp column."""
    df = pd.read_parquet(SPLIT_PARQUETS[split])
    df = df.copy()
    df["_ts"] = intake_ts(df)
    return df


def _counts_parquet() -> Path:
    return PS6_CACHE / "_all_counts.parquet"


def all_intake_sorted() -> pd.DataFrame:
    """All splits' intake rows sorted by (ts, split, pos). Computed once and
    cached; used both for count features and (via merge) per-split features."""
    parts = []
    for split in PS6_SPLITS:
        df = load_split(split)
        parts.append(pd.DataFrame({
            "_split": split,
            "_pos": np.arange(len(df)),
            "_ts": df["_ts"].to_numpy(),
            C_SECTION: df[C_SECTION].astype(str).to_numpy(),
            C_SUB_DIVISION: df[C_SUB_DIVISION].astype(str).to_numpy(),
            C_CATEGORY: df[C_CATEGORY].astype(str).to_numpy(),
        }))
    comb = pd.concat(parts, ignore_index=True)
    comb = comb.sort_values(["_ts", "_split", "_pos"], kind="mergesort").reset_index(drop=True)
    return comb


def compute_count_features(comb: pd.DataFrame) -> pd.DataFrame:
    """Past-only counts on the sorted combined intake frame. For each row,
    counts complaints in the same group with ts in [t-w, t) (strictly before
    in sort order). Adds COUNT_FEATURES columns."""
    out = comb.copy()
    tsv = comb["_ts"].to_numpy()
    for gname, col in COUNT_GROUPS.items():
        # group members appear in ts order already (comb sorted by _ts)
        # NB: pandas 'str' dtype breaks pd.factorize -> cast to object first
        codes = np.asarray(comb[col].astype(str), dtype=object)
        inv, _ = pd.factorize(codes, sort=False)  # returns (codes, uniques)
        # positions of each group's rows in comb order
        order = np.argsort(inv, kind="mergesort")
        inv_sorted = inv[order]
        starts = np.flatnonzero(np.r_[True, inv_sorted[1:] != inv_sorted[:-1]])
        ends = np.r_[starts[1:], len(order)]
        cnt_cols = {w: np.zeros(len(comb), dtype=np.float64) for w in PS6_COUNT_WINDOWS_H}
        cnt28 = np.zeros(len(comb), dtype=np.float64)
        for s, e in zip(starts, ends):
            idx = order[s:e]
            st = tsv[idx]
            m = len(idx)
            pos = np.arange(m)
            for w in PS6_COUNT_WINDOWS_H:
                lo = np.searchsorted(st, st - np.timedelta64(w, "h"), side="left")
                cnt_cols[w][idx] = pos - lo
            lo28 = np.searchsorted(st, st - np.timedelta64(PS6_SECTION_BASELINE_DAYS, "D"),
                                   side="left")
            cnt28[idx] = pos - lo28
        for w in PS6_COUNT_WINDOWS_H:
            out[f"cnt_{gname}_{w}h"] = cnt_cols[w]
        if gname == "sec":
            avg_daily = cnt28 / PS6_SECTION_BASELINE_DAYS
            rel = np.zeros(len(comb), dtype=np.float64)
            np.divide(cnt_cols[PS6_COUNT_WINDOWS_H[-1]], avg_daily,
                      out=rel, where=avg_daily > 0)
            out["sec_rel_24h"] = rel
    return out


def counts_frame() -> pd.DataFrame:
    """Cached combined frame with count features (all splits)."""
    p = _counts_parquet()
    if p.exists():
        return pd.read_parquet(p)
    PS6_CACHE.mkdir(parents=True, exist_ok=True)
    comb = all_intake_sorted()
    res = compute_count_features(comb)
    keep = ["_split", "_pos"] + COUNT_FEATURES
    res[keep].to_parquet(p, index=False)
    return res[keep]


def add_time_features(df: pd.DataFrame) -> pd.DataFrame:
    ts = df["_ts"]
    out = df.copy()
    out["hour"] = ts.dt.hour.astype(np.int32)
    out["minute"] = ts.dt.minute.astype(np.int32)
    out["weekday"] = ts.dt.day_of_week.astype(np.int32)
    out["dayofmonth"] = ts.dt.day.astype(np.int32)
    out["month"] = ts.dt.month.astype(np.int32)
    out["weekend"] = (ts.dt.day_of_week >= 5).astype(np.int32)
    return out


def fit_category_maps(train_feat: pd.DataFrame) -> dict:
    """Learn kept levels per categorical (train frequency >= PS6_RARE_MIN),
    everything else -> OTHER_LEVEL. Categories sorted for determinism."""
    maps = {}
    for col in CAT_FEATURES:
        vc = train_feat[col].astype(str).value_counts()
        kept = sorted(vc[vc >= PS6_RARE_MIN].index.tolist())
        maps[col] = {"kept": kept, "categories": kept + [OTHER_LEVEL]}
    return maps


def apply_category_maps(df: pd.DataFrame, maps: dict) -> pd.DataFrame:
    out = df.copy()
    for col in CAT_FEATURES:
        kept = set(maps[col]["kept"])
        vals = out[col].astype(str).where(out[col].astype(str).isin(kept), OTHER_LEVEL)
        out[col] = pd.Categorical(vals, categories=maps[col]["categories"],
                                  ordered=False)
    return out


def raw_feature_frame(split: str) -> pd.DataFrame:
    """Intake + time + count features for one split; categorical columns are
    still plain strings (not yet mapped to categories)."""
    raw = load_split(split)
    feat = add_time_features(raw)
    counts = counts_frame()
    sub = counts[counts["_split"] == split][["_pos"] + COUNT_FEATURES]
    feat = feat.reset_index(drop=True)
    feat = feat.merge(sub, left_index=True, right_on="_pos", how="left")
    return feat.drop(columns=["_pos"])


def _cats_json() -> Path:
    return PS6_CACHE / "category_maps.json"


def ensure_category_maps() -> dict:
    """Fit rare-level grouping on TRAIN only; cached as JSON."""
    import json
    p = _cats_json()
    if p.exists():
        return json.loads(p.read_text(encoding="utf-8"))
    PS6_CACHE.mkdir(parents=True, exist_ok=True)
    train_raw = raw_feature_frame("train")
    maps = fit_category_maps(train_raw)
    p.write_text(json.dumps(maps), encoding="utf-8")
    return maps


def split_feature_frame(split: str, cats: dict | None = None,
                        fit_cats: bool = False) -> pd.DataFrame:
    """Feature frame for one split with categoricals applied.
    Returns df with FEATURE_COLUMNS plus '_ts' and 'complaint_id'."""
    feat = raw_feature_frame(split)
    if cats is None:
        cats = ensure_category_maps() if not fit_cats else fit_category_maps(feat)
    feat = apply_category_maps(feat, cats)
    return feat


def feature_frame_cached(split: str, cats: dict, cache_name: str | None = None) -> pd.DataFrame:
    """split_feature_frame with parquet caching under FEATURES_DIR/ps6.
    Category maps are ALWAYS re-applied so dtypes/categories match train
    exactly (parquet round-trips can lose category levels)."""
    PS6_CACHE.mkdir(parents=True, exist_ok=True)
    name = cache_name or f"{split}_features.parquet"
    p = PS6_CACHE / name
    if p.exists():
        df = pd.read_parquet(p)
    else:
        df = raw_feature_frame(split)
        df.to_parquet(p, index=False)
    return apply_category_maps(df, cats)


def labels_frame(split: str) -> pd.DataFrame:
    """Label columns for a split (train/val only), aligned 1:1 with rows."""
    df = load_split(split)
    keep = [c for c in ["complaint_id", C_TYPE, C_SUB_TYPE] if c in df.columns]
    out = df[keep].copy()
    out["_ts"] = df["_ts"]
    if C_COMPLETION_DATE in df.columns:
        from ps6.labels import resolution_hours, is_completed_not_cancelled
        out["resolution_hours"] = resolution_hours(df)
        out["completed_ok"] = is_completed_not_cancelled(df)
        out["cancelled"] = df[C_STATUS].astype(str).str.contains("Cancel", case=False, na=False)
    if C_OFFICE in df.columns:
        out["office"] = df[C_OFFICE].astype(str)
    from ps6.labels import impact_labels
    out["impact"] = impact_labels(df)
    return out
