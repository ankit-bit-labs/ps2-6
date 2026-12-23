"""Resolution-time model: LightGBM regression on log(hours).

Trains only on completed, not-cancelled complaints with valid hours.
Saves the model plus the sorted TRAIN predicted-hours distribution (needed
for delay_norm in the priority formula).

Run: python -m ps6.resolution_time.train
"""
from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from lightgbm import LGBMRegressor

from config import FEATURES_DIR, MODELS_DIR, PS6_N_ESTIMATORS, PS6_SEED
from ps6 import features as F
from ps6._lgbm import lgbm_reg_params

ARTIFACT = "ps6_resolution_time.joblib"
PREDS = "val_preds_hours.parquet"


def train_resolution(models_dir: Path | None = None,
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

    ok_tr = lab_tr["completed_ok"].to_numpy()
    ytr_hours = lab_tr["resolution_hours"].to_numpy(dtype=float)
    Xtr = tr.loc[ok_tr, F.FEATURE_COLUMNS]
    ytr_log = np.log(np.clip(ytr_hours[ok_tr], 1e-3, None))

    reg = LGBMRegressor(**lgbm_reg_params(n_estimators=n_est))
    reg.fit(Xtr, ytr_log)

    def predict_hours(feat: pd.DataFrame) -> np.ndarray:
        raw = reg.predict(feat[F.FEATURE_COLUMNS])
        return np.expm1(raw)  # log-hours -> hours, clip below

    # train predictions for delay_norm reference distribution
    tr_pred_log = reg.predict(Xtr)
    tr_pred_hours = np.expm1(tr_pred_log)
    train_hours_sorted = np.sort(tr_pred_hours.astype(np.float64))

    # validation predictions (all val rows get a prediction)
    va_pred_hours = predict_hours(va)

    # validation metrics on completed_ok rows only
    ok_va = lab_va["completed_ok"].to_numpy()
    yva_hours = lab_va["resolution_hours"].to_numpy(dtype=float)
    pred_va = va_pred_hours[ok_va]
    true_va = yva_hours[ok_va]
    mae = float(np.mean(np.abs(pred_va - true_va)))
    medae = float(np.median(np.abs(pred_va - true_va)))
    # MAE per type
    va_type = lab_va["complaint_type"].astype(str).to_numpy()[ok_va]
    per_type = {}
    for t in sorted(set(va_type)):
        m = va_type == t
        per_type[t] = float(np.mean(np.abs(pred_va[m] - true_va[m]))) if m.any() else None

    artifact = {
        "model": reg,
        "feature_columns": F.FEATURE_COLUMNS,
        "category_maps": cats,
        "train_pred_hours_sorted": train_hours_sorted,
        "seed": PS6_SEED,
        "n_estimators": n_est,
        "target": "log_hours",
        "metrics": {"val_mae_hours": mae, "val_median_ae_hours": medae,
                    "val_mae_per_type": per_type,
                    "n_train": int(len(Xtr)), "n_val_scored": int(len(pred_va)),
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
            "pred_hours": va_pred_hours,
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
    res = train_resolution(models_dir=args.models_dir,
                           n_estimators=args.n_estimators,
                           include_val=args.include_val)
    print(json.dumps(res["metrics"], indent=2))
