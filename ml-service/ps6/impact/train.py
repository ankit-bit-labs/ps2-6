"""Impact model: LightGBM Poisson regression predicting how many OTHER
complaints from the same section arrive within the 120 minutes AFTER this
one. Trains on rows with a valid impact label (last 120 min of each split
excluded)."""
from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from lightgbm import LGBMRegressor
from scipy.stats import spearmanr

from config import (
    FEATURES_DIR, MODELS_DIR, PS6_IMPACT_LARGE, PS6_N_ESTIMATORS, PS6_SEED,
)
from ps6 import features as F
from ps6._lgbm import lgbm_reg_params

ARTIFACT = "ps6_impact.joblib"
PREDS = "val_preds_impact.parquet"


def train_impact(models_dir: Path | None = None,
                 n_estimators: int | None = None,
                 include_val: bool = False) -> dict:
    t0 = time.time()
    models_dir = Path(models_dir or MODELS_DIR)
    models_dir.mkdir(parents=True, exist_ok=True)
    n_est = n_estimators or PS6_N_ESTIMATORS

    cats = F.ensure_category_maps()
    fit_splits = ["train", "val"] if include_val else ["train"]
    tr = pd.concat([F.feature_frame_cached(s, cats) for s in fit_splits],
                   ignore_index=True)
    lab_tr = pd.concat([F.labels_frame(s) for s in fit_splits],
                       ignore_index=True)
    va = F.feature_frame_cached("val", cats)
    lab_va = F.labels_frame("val")

    ytr = lab_tr["impact"].to_numpy(dtype=float)
    ok_tr = ~np.isnan(ytr)
    Xtr = tr.loc[ok_tr, F.FEATURE_COLUMNS]
    ytr_c = np.clip(ytr[ok_tr], 0, None)

    reg = LGBMRegressor(**lgbm_reg_params(objective="poisson",
                                          n_estimators=n_est))
    reg.fit(Xtr, ytr_c)

    def predict_impact(feat: pd.DataFrame) -> np.ndarray:
        return np.maximum(reg.predict(feat[F.FEATURE_COLUMNS]), 0.0)

    va_pred = predict_impact(va)
    yva = lab_va["impact"].to_numpy(dtype=float)
    ok_va = ~np.isnan(yva)
    pred_va = va_pred[ok_va]
    true_va = yva[ok_va]

    mae = float(np.mean(np.abs(pred_va - true_va)))
    spear = float(spearmanr(pred_va, true_va).statistic)
    # recall of large outages (actual >= PS6_IMPACT_LARGE) in top 5%/10%
    large = true_va >= PS6_IMPACT_LARGE
    order = np.argsort(-pred_va, kind="mergesort")
    n = len(pred_va)
    recall = {}
    for pct in (0.05, 0.10):
        k = max(int(round(n * pct)), 1)
        top = np.zeros(n, dtype=bool)
        top[order[:k]] = True
        recall[f"top_{int(pct*100)}pct"] = float(large[top].sum() / max(large.sum(), 1))
        recall[f"top_{int(pct*100)}pct_share_large"] = float(large[top].mean())

    artifact = {
        "model": reg,
        "feature_columns": F.FEATURE_COLUMNS,
        "category_maps": cats,
        "seed": PS6_SEED,
        "n_estimators": n_est,
        "objective": "poisson",
        "metrics": {"val_mae": mae, "val_spearman": spear,
                    "val_large_outage_recall": recall,
                    "n_train": int(len(Xtr)), "n_val_scored": int(n),
                    "impact_large_threshold": PS6_IMPACT_LARGE,
                    "include_val": include_val,
                    "val_is_in_sample": include_val,
                    "runtime_s": round(time.time() - t0, 1)},
    }
    joblib.dump(artifact, models_dir / ARTIFACT, compress=3)

    if not include_val:
        pred_dir = Path(FEATURES_DIR) / "ps6" / "preds"
        pred_dir.mkdir(parents=True, exist_ok=True)
        pd.DataFrame({
            "complaint_id": va["complaint_id"].to_numpy(),
            "pred_impact": va_pred,
        }).to_parquet(pred_dir / PREDS, index=False)

    return {"artifact": str(models_dir / ARTIFACT),
            "metrics": artifact["metrics"]}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--models-dir", default=None)
    ap.add_argument("--n-estimators", type=int, default=None)
    ap.add_argument("--include-val", action="store_true",
                    help="final model: fit on train+validation")
    args = ap.parse_args()
    res = train_impact(models_dir=args.models_dir,
                       n_estimators=args.n_estimators,
                       include_val=args.include_val)
    print(json.dumps(res["metrics"], indent=2))
