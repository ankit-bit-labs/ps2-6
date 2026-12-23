"""Shared helpers for PS6 model training: deterministic LightGBM params,
class-weight settings and metric utilities. Keeps the tuning budget small."""
from __future__ import annotations

import numpy as np

from config import PS6_NUM_THREADS, PS6_SEED


def lgbm_clf_params(seed: int = PS6_SEED, n_estimators: int | None = None,
                    objective: str = "multiclass", num_class: int | None = None,
                    **extra) -> dict:
    p = {
        "objective": objective,
        "n_estimators": n_estimators if n_estimators is not None else 400,
        "learning_rate": 0.08,
        "num_leaves": 63,
        "min_child_samples": 40,
        "subsample": 0.9,
        "subsample_freq": 1,
        "colsample_bytree": 0.9,
        "reg_lambda": 1.0,
        "random_state": seed,
        "deterministic": True,
        "force_col_wise": True,
        "num_threads": PS6_NUM_THREADS,
        "verbose": -1,
    }
    if num_class:
        p["num_class"] = num_class
    p.update(extra)
    return p


def lgbm_reg_params(seed: int = PS6_SEED, objective: str = "regression",
                    n_estimators: int | None = None, **extra) -> dict:
    p = {
        "objective": objective,
        "n_estimators": n_estimators if n_estimators is not None else 400,
        "learning_rate": 0.08,
        "num_leaves": 63,
        "min_child_samples": 40,
        "subsample": 0.9,
        "subsample_freq": 1,
        "colsample_bytree": 0.9,
        "reg_lambda": 1.0,
        "random_state": seed,
        "deterministic": True,
        "force_col_wise": True,
        "num_threads": PS6_NUM_THREADS,
        "verbose": -1,
    }
    p.update(extra)
    return p


def class_weight_settings(y: np.ndarray) -> dict[str, dict | None]:
    """Three weight settings between none and fully balanced, as
    {label: weight} dicts aligned with np.unique(y) order."""
    classes, counts = np.unique(y, return_counts=True)
    n, k = len(y), len(classes)
    full = n / (k * counts)
    balanced = {c: float(w) for c, w in zip(classes, full)}
    sqrt_bal = {c: float(np.sqrt(w)) for c, w in zip(classes, full)}
    return {"none": None, "sqrt_balanced": sqrt_bal, "balanced": balanced}


def macro_f1(y_true, y_pred, labels=None) -> float:
    from sklearn.metrics import f1_score
    return float(f1_score(y_true, y_pred, labels=labels, average="macro",
                          zero_division=0))


def per_class_metrics(y_true, y_pred, labels) -> dict:
    from sklearn.metrics import precision_recall_fscore_support
    p, r, f, n = precision_recall_fscore_support(
        y_true, y_pred, labels=labels, zero_division=0)
    return {lab: {"precision": float(p[i]), "recall": float(r[i]),
                  "f1": float(f[i]), "n": int(n[i])}
            for i, lab in enumerate(labels)}
