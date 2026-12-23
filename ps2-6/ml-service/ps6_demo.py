"""Shared synthetic-data helpers for demo_app.py and api.py.

Builds feature frames for PS6 complaints using ONLY synthetic history
(tools/make_synthetic) - never challenge data. Kept at repo root because
backend/ must not import tools/.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from ps6 import features as F
from ps6.labels import intake_ts


def build_synthetic_history(n: int = 1500, seed: int = 7) -> pd.DataFrame:
    """Fake complaints -> comb frame for past-only count features."""
    from tools.make_synthetic import make_fake_complaints
    df = make_fake_complaints(n=n, seed=seed)
    df["_ts"] = intake_ts(df)
    return pd.DataFrame({
        "_split": "demo",
        "_pos": np.arange(len(df)),
        "_ts": df["_ts"].to_numpy(),
        "section_name": df["section_name"].astype(str).to_numpy(),
        "sub_division_name": df["sub_division_name"].astype(str).to_numpy(),
        "category": df["category"].astype(str).to_numpy(),
    })


def features_for_row(vals: dict, hist: pd.DataFrame) -> pd.DataFrame:
    """One-row PS6 feature frame from intake values.

    vals keys: complaint_date (Timestamp/str), complaint_time (time/str),
    source, circle_name, division_name, sub_division_name, section_name,
    segment_rural_urban, category. Count features are past-only counts over
    the synthetic history with this row appended."""
    d = pd.Timestamp(vals["complaint_date"])
    ct = vals["complaint_time"]
    if isinstance(ct, str):
        ct = pd.Timestamp(f"2000-01-01 {ct}").time()
    ts = d + pd.Timedelta(hours=ct.hour, minutes=ct.minute,
                          seconds=ct.second)
    row = {c: vals.get(c, "") for c in
           ["source", "circle_name", "division_name", "sub_division_name",
            "section_name", "segment_rural_urban", "category"]}
    feat = pd.DataFrame([row])
    feat["_ts"] = [ts]
    feat = F.add_time_features(feat)
    qpos = len(hist)
    comb = pd.concat([hist, pd.DataFrame({
        "_split": "demo", "_pos": [qpos], "_ts": [ts],
        "section_name": [str(vals["section_name"])],
        "sub_division_name": [str(vals["sub_division_name"])],
        "category": [str(vals["category"])],
    })], ignore_index=True).sort_values("_ts", kind="mergesort")
    counted = F.compute_count_features(comb)
    qrow = counted[counted["_pos"] == qpos].iloc[0]
    for c in F.COUNT_FEATURES:
        feat[c] = float(qrow[c])
    cats = F.ensure_category_maps()
    feat = F.apply_category_maps(feat, cats)
    return feat[F.FEATURE_COLUMNS]


def features_for_rows(vals_list: list[dict],
                      hist: pd.DataFrame) -> list[pd.DataFrame]:
    """Batch version of features_for_row: past-only counts for many new
    rows at once (they may see each other when earlier in time order)."""
    cat_cols = ["source", "circle_name", "division_name", "sub_division_name",
                "section_name", "segment_rural_urban", "category"]
    rows = []
    tss = []
    for vals in vals_list:
        d = pd.Timestamp(vals["complaint_date"])
        ct = vals["complaint_time"]
        if isinstance(ct, str):
            ct = pd.Timestamp(f"2000-01-01 {ct}").time()
        tss.append(d + pd.Timedelta(hours=ct.hour, minutes=ct.minute,
                                    seconds=ct.second))
        rows.append({c: vals.get(c, "") for c in cat_cols})
    n = len(vals_list)
    base = len(hist)
    new = pd.DataFrame({
        "_split": "demo",
        "_pos": np.arange(base, base + n),
        "_ts": tss,
        "section_name": [r["section_name"] for r in rows],
        "sub_division_name": [r["sub_division_name"] for r in rows],
        "category": [r["category"] for r in rows],
    })
    comb = pd.concat([hist, new], ignore_index=True).sort_values(
        "_ts", kind="mergesort")
    counted = F.compute_count_features(comb)
    pos_to_counts = counted.set_index("_pos")
    cats = F.ensure_category_maps()
    out = []
    for j, (vals, ts) in enumerate(zip(vals_list, tss)):
        feat = pd.DataFrame([{c: vals.get(c, "") for c in cat_cols}])
        feat["_ts"] = [ts]
        feat = F.add_time_features(feat)
        q = pos_to_counts.loc[base + j]
        for c in F.COUNT_FEATURES:
            feat[c] = float(q[c])
        feat = F.apply_category_maps(feat, cats)
        out.append(feat[F.FEATURE_COLUMNS])
    return out
