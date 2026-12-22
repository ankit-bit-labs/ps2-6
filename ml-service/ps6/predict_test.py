"""Final PS6 predictions on the test split + submission files + checks.

Writes (under REPORTS_DIR/submissions, i.e. C:\\Hackathon\\work by default):
  TEAMID_S6_predictions.csv  - complaint_id, pred_complaint_type,
                               pred_office, pred_resolution_hours
  TEAMID_S6_priority.csv     - complaint_id, predicted_impact, priority_score
Prints pass/fail checks and aggregate shares only - never the files.

Run: python -m ps6.predict_test [--models-dir D] [--out-dir D]
"""
from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

import numpy as np
import pandas as pd

from config import FEATURES_DIR, MODELS_DIR, REPORTS_DIR, TEAM_ID
from ps6 import features as F
from ps6.office_rules import OFFICES
from ps6.predict import load_all, predict_all
from ps6.labels import COMPLAINT_TYPES

PRED_FILE = f"{TEAM_ID}_S6_predictions.csv"
PRIO_FILE = f"{TEAM_ID}_S6_priority.csv"
EXPECTED_ROWS = 122_466


def run_predict_test(models_dir: Path | None = None,
                     out_dir: Path | None = None,
                     features_dir: Path | None = None) -> dict:
    t0 = time.time()
    models_dir = Path(models_dir or MODELS_DIR)
    out_dir = Path(out_dir or (REPORTS_DIR / "submissions"))
    out_dir.mkdir(parents=True, exist_ok=True)

    cats = F.ensure_category_maps()
    test_feat = F.feature_frame_cached("test", cats)
    arts = load_all(models_dir)
    preds = predict_all(test_feat, arts)

    df = pd.DataFrame({
        "complaint_id": test_feat["complaint_id"].astype(str).to_numpy(),
        "pred_complaint_type": preds["pred_type"],
        "pred_office": preds["pred_office"],
        "pred_resolution_hours": np.round(preds["pred_hours"], 4),
    })
    prio = pd.DataFrame({
        "complaint_id": df["complaint_id"],
        "predicted_impact": np.round(preds["pred_impact"], 4),
        "priority_score": np.round(preds["priority_score"], 4),
    })

    pred_path = out_dir / PRED_FILE
    prio_path = out_dir / PRIO_FILE
    df.to_csv(pred_path, index=False)
    prio.to_csv(prio_path, index=False)

    # ---------- checks (pass/fail + counts only) ----------
    checks = {}
    checks["rows==122466"] = bool(len(df) == EXPECTED_ROWS)
    checks["unique_complaint_id"] = bool(df["complaint_id"].is_unique)
    checks["no_empty_values"] = bool(
        not df.isna().any().any() and not prio.isna().any().any()
        and (df.astype(str).apply(lambda s: s.str.strip() != "").all().all()))
    valid_types = set(COMPLAINT_TYPES)
    valid_offices = set(OFFICES)
    checks["type_labels_exact"] = bool(set(df["pred_complaint_type"]) <= valid_types)
    checks["office_labels_exact"] = bool(set(df["pred_office"]) <= valid_offices)
    checks["hours_nonneg"] = bool((df["pred_resolution_hours"] >= 0).all())
    checks["impact_nonneg"] = bool((prio["predicted_impact"] >= 0).all())

    # ---------- aggregate shares ----------
    pred_type_share = (df["pred_complaint_type"].value_counts(normalize=True)
                       .round(4).to_dict())
    # validation shares for comparison
    val_shares = None
    try:
        lab_va = F.labels_frame("val")
        val_shares = (lab_va["complaint_type"].astype(str)
                      .value_counts(normalize=True).round(4).to_dict())
    except Exception:
        pass
    report = {
        "generated": time.strftime("%Y-%m-%d %H:%M:%S"),
        "runtime_s": round(time.time() - t0, 1),
        "n_rows": int(len(df)),
        "files": {"predictions": str(pred_path), "priority": str(prio_path)},
        "checks": checks,
        "all_checks_pass": all(checks.values()),
        "predicted_type_share": pred_type_share,
        "validation_type_share": val_shares,
        "predicted_office_share": (df["pred_office"].value_counts(normalize=True)
                                   .round(4).to_dict()),
        "share_flagged_emergency_prob_ge_threshold": float(
            (preds["p_emergency"] >= arts["type"].get(
                "emergency_threshold", 0.5)).mean()),
        "emergency_threshold_used": arts["type"].get("emergency_threshold"),
        "predicted_impact_mean": float(prio["predicted_impact"].mean()),
        "priority_score_mean": float(prio["priority_score"].mean()),
        "predicted_hours_median": float(df["pred_resolution_hours"].median()),
    }
    report_path = out_dir / "ps6_test_report.json"
    report_path.write_text(json.dumps(report, indent=2, default=str),
                           encoding="utf-8")
    return report


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--models-dir", default=None)
    ap.add_argument("--out-dir", default=None)
    args = ap.parse_args()
    rep = run_predict_test(models_dir=args.models_dir, out_dir=args.out_dir)
    print(json.dumps({k: rep[k] for k in
                      ("n_rows", "checks", "all_checks_pass",
                       "share_flagged_emergency_prob_ge_threshold",
                       "predicted_impact_mean", "priority_score_mean",
                       "runtime_s")}, indent=2, default=str))
