"""Task 2 follow-up: meter-health labels (old vs new both-months rule),
priority scores, and segment breakdown of meters HIGH in both val months.
Aggregates only. Writes into reports/anomaly_results.json.

    python tools/task2_health.py
"""
from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

import joblib
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import config  # noqa: E402
from ps2.anomaly_detection import predict as P  # noqa: E402

VAL_START, VAL_END = "2026-08-01", "2026-09-30"


def main() -> None:
    flags = pd.read_parquet(config.FEATURES_DIR / "anomaly_flags.parquet")
    flags["day"] = pd.to_datetime(flags["day"])
    model = joblib.load(config.MODELS_DIR / "anomaly.joblib")
    cfg = model["config"]
    seg = pd.read_parquet(config.FEATURES_DIR / "segments_train.parquet")

    val = flags[
        (flags["day"] >= pd.Timestamp(VAL_START)) & (flags["day"] <= pd.Timestamp(VAL_END))
    ].copy()
    val["_m"] = val["day"].dt.to_period("M")

    # ---- health labels: old rule vs new both-months rule
    labels_old, labels_new = Counter(), Counter()
    aug = val[val["_m"] == pd.Period("2026-08", "M")]
    sep = val[val["_m"] == pd.Period("2026-09", "M")]
    for m, g in val.groupby("METER_CODE"):
        g_aug = g[g["_m"] == pd.Period("2026-08", "M")]
        g_sep = g[g["_m"] == pd.Period("2026-09", "M")]
        labels_old[P.health_label_old_rule(g, cfg)] += 1
        # new rule: Check meter needs HIGH share >= threshold in BOTH months
        ok = True
        for gm in (g_aug, g_sep):
            if gm.empty or float((gm["severity"] == "HIGH").mean()) <= cfg["HEALTH_HIGH_SHARE"]:
                ok = False
                break
        if ok:
            labels_new["Check meter"] += 1
        else:
            labels_new[P._health_label(g, cfg, VAL_START, VAL_END)] += 1
    n_meters = int(val["METER_CODE"].nunique())

    # ---- priority score = share of HIGH days x mean anomaly score (val period)
    per_meter = val.groupby("METER_CODE").agg(
        high_share=("severity", lambda s: float((s == "HIGH").mean())),
        mean_score=("score_01", "mean"),
        n_days=("severity", "size"),
    )
    per_meter["priority"] = per_meter["high_share"] * per_meter["mean_score"]
    p90 = float(per_meter["priority"].quantile(0.90))
    n_above = int((per_meter["priority"] > p90).sum())

    # ---- meters HIGH in both val months -> segment + reason breakdown
    high_aug = set(aug.loc[aug["severity"] == "HIGH", "METER_CODE"])
    high_sep = set(sep.loc[sep["severity"] == "HIGH", "METER_CODE"])
    both = sorted(high_aug & high_sep)
    seg_map = seg.drop_duplicates("METER_CODE").set_index("METER_CODE")["segment_id"]
    seg_counts = Counter(int(seg_map.get(m, -1)) for m in both)
    seg_total = seg["segment_id"].value_counts().to_dict()
    seg_name_of = seg.drop_duplicates("segment_id").set_index("segment_id")["segment_name"]
    seg_breakdown = {}
    for sid, cnt in sorted(seg_counts.items()):
        nm = str(seg_name_of.get(sid, "unknown"))
        seg_breakdown[str(sid)] = {
            "segment_name": nm,
            "meters_high_both_months": int(cnt),
            "pct_of_segment": round(100 * cnt / max(seg_total.get(sid, 1), 1), 2),
            "pct_of_flagged": round(100 * cnt / max(len(both), 1), 2),
        }
    intermittent = int(sum(1 for m in both if int(seg_map.get(m, -1)) == 3))
    # top-2 reason codes among HIGH days of these meters (val period)
    both_set = set(both)
    high_days = val[(val["severity"] == "HIGH") & val["METER_CODE"].isin(both_set)]
    rc = Counter()
    for codes in high_days["reason_codes"]:
        for c in str(codes).split("|"):
            if c:
                rc[c] += 1
    top2 = rc.most_common(2)

    out = {
        "period": [VAL_START, VAL_END],
        "health_labels_old_rule": {k: int(v) for k, v in labels_old.items()},
        "health_labels_new_rule_both_months": {k: int(v) for k, v in labels_new.items()},
        "health_label_pct_new": {
            k: round(100 * v / n_meters, 2) for k, v in labels_new.items()
        },
        "n_val_meters": n_meters,
        "priority_score": {
            "definition": "share of HIGH days x mean score_01 over validation period",
            "p90_threshold": round(p90, 6),
            "meters_above_p90": n_above,
            "pct_above_p90": round(100 * n_above / n_meters, 2),
        },
        "high_both_months": {
            "n_meters": int(len(both)),
            "share_of_val_meters": round(len(both) / n_meters, 4),
            "by_segment": seg_breakdown,
            "top2_reason_codes_high_days": {k: int(v) for k, v in top2},
            "intermittent_load_segment_count": intermittent,
        },
    }
    rep_path = config.REPORTS_DIR / "anomaly_results.json"
    rep = json.loads(rep_path.read_text(encoding="utf-8"))
    rep["health_and_priority"] = out
    rep_path.write_text(json.dumps(rep, indent=2, default=str), encoding="utf-8")
    print(json.dumps(out, indent=2, default=str))


if __name__ == "__main__":
    main()
