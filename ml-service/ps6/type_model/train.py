"""Train the complaint-type model.

Two candidates, keep whichever gives better TYPE macro-F1 on validation:
  A) 11-class sub-type classifier -> fixed sub-type->type map
  B) direct 7-class type classifier
Class weights: none / sqrt-balanced / balanced for A; none / balanced for B
(keeps total tuning trials within PS6_TUNE_BUDGET together with the other
models). Deterministic LightGBM (fixed seed, threads, deterministic=True).

Run: python -m ps6.type_model.train
"""
from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier

from config import (
    FEATURES_DIR, MODELS_DIR, PS6_N_ESTIMATORS, PS6_SEED,
)
from ps6 import features as F
from ps6._lgbm import (class_weight_settings, lgbm_clf_params,
                               macro_f1, per_class_metrics)
from ps6.emergency_rules import emergency_threshold_report, safe_automation  # noqa
from ps6.labels import COMPLAINT_TYPES, subtype_to_type_map
from ps6.office_rules import office_for_type

ARTIFACT = "ps6_type_model.joblib"
PREDS = "val_preds_type.parquet"


def _xy(split_feat: pd.DataFrame, labels: pd.DataFrame, target: str):
    X = split_feat[F.FEATURE_COLUMNS]
    y = labels[target].astype(str)
    return X, y


def train_type_model(models_dir: Path | None = None,
                     features_dir: Path | None = None,
                     n_estimators: int | None = None,
                     include_val: bool = False,
                     fixed_config: dict | None = None) -> dict:
    t0 = time.time()
    models_dir = Path(models_dir or MODELS_DIR)
    models_dir.mkdir(parents=True, exist_ok=True)
    n_est = n_estimators or PS6_N_ESTIMATORS

    cats = F.ensure_category_maps()
    fit_splits = ["train", "val"] if include_val else ["train"]
    frames = {s: F.feature_frame_cached(s, cats) for s in ("train", "val")}
    labs = {s: F.labels_frame(s) for s in ("train", "val")}
    tr = pd.concat([frames[s] for s in fit_splits], ignore_index=True)
    lab_tr = pd.concat([labs[s] for s in fit_splits], ignore_index=True)
    va = frames["val"]
    lab_va = labs["val"]
    assert len(tr) == len(lab_tr) and len(va) == len(lab_va)

    sub_map = subtype_to_type_map(
        pd.DataFrame({"complaint_sub_type": lab_tr["complaint_sub_type"],
                      "complaint_type": lab_tr["complaint_type"]}))

    trials = []
    best = None

    # --- Candidate A: sub-type classifier (11 classes) ---
    ytr_sub = lab_tr["complaint_sub_type"].astype(str)
    yva_sub = lab_va["complaint_sub_type"].astype(str)
    sub_classes = sorted(ytr_sub.unique())
    Xtr = tr[F.FEATURE_COLUMNS]
    Xva = va[F.FEATURE_COLUMNS]
    if fixed_config and fixed_config.get("approach") != "subtype":
        sub_weight_items = []
    else:
        sub_weight_items = list(class_weight_settings(ytr_sub.to_numpy()).items())
        if fixed_config and fixed_config.get("approach") == "subtype":
            sub_weight_items = [(fixed_config["weights"],
                                 class_weight_settings(ytr_sub.to_numpy())
                                 [fixed_config["weights"]])]
    for wname, weights in sub_weight_items:
        clf = LGBMClassifier(**lgbm_clf_params(
            n_estimators=n_est, num_class=len(sub_classes),
            class_weight=weights))
        clf.fit(Xtr, ytr_sub)
        pred_sub_va = clf.predict(Xva)
        # map sub-type -> type
        pred_type_va = pd.Series(pred_sub_va).map(sub_map).astype(str)
        f1 = macro_f1(lab_va["complaint_type"], pred_type_va, COMPLAINT_TYPES)
        trials.append({"approach": "subtype", "weights": wname,
                       "val_type_macro_f1": f1})
        if best is None or f1 > best["val_type_macro_f1"]:
            best = {"approach": "subtype", "weights": wname, "val_type_macro_f1": f1,
                    "model": clf, "pred_va_type": pred_type_va.to_numpy(),
                    "pred_va_sub": pred_sub_va,
                    "sub_classes": sub_classes}

    # --- Candidate B: direct type classifier (7 classes) ---
    ytr_ty = lab_tr["complaint_type"].astype(str)
    ty_weights_all = class_weight_settings(ytr_ty.to_numpy())
    ty_weight_names = ([fixed_config["weights"]] if fixed_config
                       and fixed_config.get("approach") == "direct_type"
                       else (["none", "balanced"] if not fixed_config
                             else []))
    for wname in ty_weight_names:
        clf = LGBMClassifier(**lgbm_clf_params(
            n_estimators=n_est, num_class=len(COMPLAINT_TYPES),
            class_weight=ty_weights_all[wname]))
        clf.fit(Xtr, ytr_ty)
        pred_va = clf.predict(Xva).astype(str)
        f1 = macro_f1(lab_va["complaint_type"], pred_va, COMPLAINT_TYPES)
        trials.append({"approach": "direct_type", "weights": wname,
                       "val_type_macro_f1": f1})
        if best is None or f1 > best["val_type_macro_f1"]:
            best = {"approach": "direct_type", "weights": wname, "val_type_macro_f1": f1,
                    "model": clf, "pred_va_type": pred_va,
                    "pred_va_sub": None, "sub_classes": None}

    chosen = best
    yva_type = lab_va["complaint_type"].astype(str)
    pred_va_type = pd.Series(chosen["pred_va_type"], index=va.index).astype(str)

    # probabilities for Emergency (needed by priority + emergency threshold)
    if chosen["approach"] == "subtype":
        proba_sub = chosen["model"].predict_proba(Xva)
        cols = list(chosen["model"].classes_)
        # build type-level emergency prob via sub-type -> type map
        p_emerg = np.zeros(len(va))
        for j, cls in enumerate(cols):
            if sub_map.get(cls) == "Emergency":
                p_emerg += proba_sub[:, j]
        # full type probs for confidence
        type_proba = np.zeros((len(va), len(COMPLAINT_TYPES)))
        for j, cls in enumerate(cols):
            t = sub_map.get(cls)
            if t in COMPLAINT_TYPES:
                type_proba[:, COMPLAINT_TYPES.index(t)] += proba_sub[:, j]
        pred_conf = type_proba.max(axis=1)
        pred_type_from_proba = np.array(COMPLAINT_TYPES)[type_proba.argmax(axis=1)]
    else:
        proba = chosen["model"].predict_proba(Xva)
        cols = list(chosen["model"].classes_)
        type_proba = np.zeros((len(va), len(COMPLAINT_TYPES)))
        for j, cls in enumerate(cols):
            if cls in COMPLAINT_TYPES:
                type_proba[:, COMPLAINT_TYPES.index(cls)] = proba[:, j]
        p_emerg = type_proba[:, COMPLAINT_TYPES.index("Emergency")]
        pred_conf = type_proba.max(axis=1)
        pred_type_from_proba = np.array(COMPLAINT_TYPES)[type_proba.argmax(axis=1)]

    y_emerg = (yva_type == "Emergency").to_numpy()
    emerg = emergency_threshold_report(y_emerg, p_emerg)
    auto = safe_automation(yva_type.to_numpy(), pred_type_from_proba,
                           pred_conf)

    metrics = {
        "approach": chosen["approach"],
        "weights": chosen["weights"],
        "val_type_macro_f1": float(macro_f1(yva_type, pred_va_type, COMPLAINT_TYPES)),
        "val_type_accuracy": float((pred_va_type.to_numpy() == yva_type.to_numpy()).mean()),
        "per_class": per_class_metrics(yva_type, pred_va_type, COMPLAINT_TYPES),
        "emergency": emerg,
        "safe_automation": auto,
        "trials": trials,
        "n_train": int(len(tr)), "n_val": int(len(va)),
        "include_val": include_val,
        "val_is_in_sample": include_val,
        "runtime_s": round(time.time() - t0, 1),
    }

    # train P(Emergency) distribution -> reference for priority percentile rank
    if chosen["approach"] == "subtype":
        trp = chosen["model"].predict_proba(Xtr)
        tcols = list(chosen["model"].classes_)
        p_tr_emerg = np.zeros(len(tr))
        for j, cls in enumerate(tcols):
            if sub_map.get(cls) == "Emergency":
                p_tr_emerg += trp[:, j]
    else:
        trp = chosen["model"].predict_proba(Xtr)
        tcols = list(chosen["model"].classes_)
        p_tr_emerg = np.zeros(len(tr))
        if "Emergency" in tcols:
            p_tr_emerg = trp[:, tcols.index("Emergency")]
    train_p_emerg_sorted = np.sort(p_tr_emerg.astype(np.float64))

    artifact = {
        "model": chosen["model"],
        "approach": chosen["approach"],
        "weights": chosen["weights"],
        "subtype_to_type": sub_map,
        "sub_classes": chosen["sub_classes"],
        "complaint_types": COMPLAINT_TYPES,
        "feature_columns": F.FEATURE_COLUMNS,
        "category_maps": cats,
        "emergency_threshold": emerg["threshold"],
        "train_p_emergency_sorted": train_p_emerg_sorted,
        "seed": PS6_SEED,
        "n_estimators": n_est,
        "metrics": {k: v for k, v in metrics.items() if k != "trials"},
    }
    joblib.dump(artifact, models_dir / ARTIFACT, compress=3)

    # save validation predictions for validate.py (honest models only)
    if not include_val:
        out = pd.DataFrame({
            "complaint_id": va["complaint_id"].to_numpy(),
            "pred_type": pred_va_type.to_numpy(),
            "p_emergency": p_emerg,
            "type_confidence": pred_conf,
        })
        pred_dir = Path(FEATURES_DIR) / "ps6" / "preds"
        pred_dir.mkdir(parents=True, exist_ok=True)
        out.to_parquet(pred_dir / PREDS, index=False)

    return {"artifact": str(models_dir / ARTIFACT), "metrics": metrics}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--models-dir", default=None)
    ap.add_argument("--n-estimators", type=int, default=None)
    ap.add_argument("--include-val", action="store_true",
                    help="final model: fit on train+validation")
    ap.add_argument("--approach", default=None,
                    choices=["subtype", "direct_type"],
                    help="with --weights: train only this config (final retrain)")
    ap.add_argument("--weights", default=None,
                    choices=["none", "sqrt_balanced", "balanced"])
    args = ap.parse_args()
    fixed = ({"approach": args.approach, "weights": args.weights}
             if args.approach and args.weights else None)
    res = train_type_model(models_dir=args.models_dir,
                           n_estimators=args.n_estimators,
                           include_val=args.include_val,
                           fixed_config=fixed)
    m = res["metrics"]
    print(json.dumps({k: m[k] for k in
                      ("approach", "weights", "val_type_macro_f1",
                       "val_type_accuracy", "runtime_s")}, indent=2))
    print("trials:", json.dumps(m["trials"]))
