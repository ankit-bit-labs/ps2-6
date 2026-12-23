"""Meter-health reporting for Task 2 (aggregates only, never prints IDs).

Holds the logic that used to live in tools/task2_health.py:
- health labels under the OLD single-period rule vs the NEW rule where
  "Check meter" needs HIGH days on at least HEALTH_HIGH_SHARE of days in
  EVERY calendar month of the range;
- a per-meter priority score (share of HIGH days x mean anomaly score)
  with the 90th-percentile count;
- the breakdown of meters with HIGH days in EVERY month of the range
  (for the 2-month validation period = HIGH in both months) by segment
  and top reason codes.
"""
from __future__ import annotations

from collections import Counter
from pathlib import Path

import joblib
import pandas as pd

from ps2.anomaly_detection import predict as P

M = "METER_CODE"
DAY = "day"


def _period_flags(flags: pd.DataFrame, start: str, end: str) -> pd.DataFrame:
    f = flags.copy()
    f[DAY] = pd.to_datetime(f[DAY])
    end_excl = pd.Timestamp(end)
    if end_excl == end_excl.normalize():
        end_excl = end_excl + pd.Timedelta(days=1)
    return f[(f[DAY] >= pd.Timestamp(start)) & (f[DAY] < end_excl)]


def health_label_counts(sub: pd.DataFrame, cfg: dict, start: str, end: str) -> dict:
    """Old vs new health-label counts over the meters present in ``sub``."""
    labels_old: Counter = Counter()
    labels_new: Counter = Counter()
    for _, g in sub.groupby(M):
        labels_old[P.health_label_old_rule(g, cfg)] += 1
        labels_new[P._health_label(g, cfg, start, end)] += 1
    n = int(sub[M].nunique())
    return {
        "n_meters": n,
        "health_labels_old_rule": {k: int(v) for k, v in labels_old.items()},
        "health_labels_new_rule_both_months": {k: int(v) for k, v in labels_new.items()},
        "health_label_pct_new": {
            k: round(100 * v / max(n, 1), 2) for k, v in labels_new.items()
        },
    }


def priority_summary(sub: pd.DataFrame) -> dict:
    """Priority score = share of HIGH days x mean score_01; p90 exceedance."""
    per_meter = sub.groupby(M).agg(
        high_share=("severity", lambda s: float((s == "HIGH").mean())),
        mean_score=("score_01", "mean"),
        n_days=("severity", "size"),
    )
    per_meter["priority"] = per_meter["high_share"] * per_meter["mean_score"]
    p90 = float(per_meter["priority"].quantile(0.90))
    n_above = int((per_meter["priority"] > p90).sum())
    return {
        "definition": "share of HIGH days x mean score_01 over the period",
        "p90_threshold": round(p90, 6),
        "meters_above_p90": n_above,
        "pct_above_p90": round(100 * n_above / max(len(per_meter), 1), 2),
    }


def high_all_months_breakdown(sub: pd.DataFrame, segments: pd.DataFrame) -> dict:
    """Meters with >=1 HIGH day in EVERY calendar month of ``sub``.

    For the two-month validation period this is 'HIGH in both months'.
    Breakdown by Task-1 segment plus top reason codes on those HIGH days.
    """
    sub = sub.copy()
    sub["_m"] = pd.to_datetime(sub[DAY]).dt.to_period("M")
    months = sorted(sub["_m"].unique())
    high_by_month = {
        m: set(sub.loc[(sub["_m"] == m) & (sub["severity"] == "HIGH"), M])
        for m in months
    }
    common = set.intersection(*high_by_month.values()) if high_by_month else set()

    seg = segments.drop_duplicates(M).set_index(M)["segment_id"]
    seg_names = (segments.drop_duplicates("segment_id")
                 .set_index("segment_id")["segment_name"])
    seg_total = segments["segment_id"].value_counts().to_dict()

    seg_counts: Counter = Counter(int(seg.get(m, -1)) for m in common)
    by_segment = {}
    for sid, cnt in sorted(seg_counts.items()):
        by_segment[str(sid)] = {
            "segment_name": str(seg_names.get(sid, "unknown")),
            "meters_high_all_months": int(cnt),
            "pct_of_segment": round(100 * cnt / max(seg_total.get(sid, 1), 1), 2),
            "pct_of_flagged": round(100 * cnt / max(len(common), 1), 2),
        }

    rc: Counter = Counter()
    if common:
        high_days = sub[(sub["severity"] == "HIGH") & sub[M].isin(common)]
        for codes in high_days["reason_codes"]:
            for c in str(codes).split("|"):
                if c:
                    rc[c] += 1
    top2 = rc.most_common(2)
    n_meters = int(sub[M].nunique())
    intermittent = int(sum(
        1 for m in common
        if "intermittent" in str(seg_names.get(int(seg.get(m, -1)), "")).lower()
    ))
    return {
        "months": [str(m) for m in months],
        "n_meters": int(len(common)),
        "share_of_period_meters": round(len(common) / max(n_meters, 1), 4),
        "by_segment": by_segment,
        "top2_reason_codes_high_days": {k: int(v) for k, v in top2},
        "intermittent_load_segment_count": intermittent,
    }


def health_and_priority_report(flags: pd.DataFrame, cfg: dict,
                               segments: pd.DataFrame,
                               start: str, end: str) -> dict:
    """Full health_and_priority section for anomaly_results.json."""
    sub = _period_flags(flags, start, end)
    out = {
        "period": [start, end],
        **health_label_counts(sub, cfg, start, end),
        "priority_score": priority_summary(sub),
        "high_all_months": high_all_months_breakdown(sub, segments),
        "wording": "needs investigation only; no theft/tampering/fraud claims",
    }
    # convenience alias matching the earlier report shape
    out["high_both_months"] = out["high_all_months"]
    return out


def load_and_report(flags_path: str | Path, model_path: str | Path,
                    segments_path: str | Path, start: str, end: str) -> dict:
    """Read parquet/joblib inputs and build the report dict."""
    flags = pd.read_parquet(flags_path)
    model = joblib.load(model_path)
    segments = pd.read_parquet(segments_path)
    return health_and_priority_report(flags, model["config"], segments, start, end)


if __name__ == "__main__":
    import argparse
    import json

    import config

    ap = argparse.ArgumentParser()
    ap.add_argument("--flags", default=str(config.FEATURES_DIR / "anomaly_flags.parquet"))
    ap.add_argument("--model", default=str(config.MODELS_DIR / "anomaly.joblib"))
    ap.add_argument("--segments", default=str(config.FEATURES_DIR / "segments_train.parquet"))
    ap.add_argument("--start", default=config.VAL_START)
    ap.add_argument("--end", default="2026-09-30")
    args = ap.parse_args()
    rep = load_and_report(args.flags, args.model, args.segments, args.start, args.end)
    print(json.dumps(rep, indent=2, default=str))
