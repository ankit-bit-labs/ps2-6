"""Top-level PS6 prediction helpers: run all three models on a feature
frame and explain single predictions with LightGBM pred_contrib."""
from __future__ import annotations

from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from config import MODELS_DIR
from ps6 import features as F
from ps6.impact.predict import predict_impact
from ps6.office_rules import office_for_type
from ps6.priority import delay_norm, priority_score
from ps6.resolution_time.predict import predict_hours
from ps6.type_model.predict import (confidence, emergency_probability,
                                            predict_type, type_probabilities)

TYPE_ART = "ps6_type_model.joblib"
HOURS_ART = "ps6_resolution_time.joblib"
IMPACT_ART = "ps6_impact.joblib"

FEATURE_GROUPS = {
    "time": {"hour", "minute", "weekday", "dayofmonth", "month", "weekend"},
    "place": {"circle_name", "division_name", "sub_division_name",
              "section_name", "segment_rural_urban"},
    "channel": {"source", "category"},
    "counts": {c for c in F.COUNT_FEATURES},
}


def _group_of(feature: str) -> str:
    for g, cols in FEATURE_GROUPS.items():
        if feature in cols:
            return g
    return "other"


def load_all(models_dir: Path | None = None) -> dict:
    d = Path(models_dir or MODELS_DIR)
    return {
        "type": joblib.load(d / TYPE_ART),
        "hours": joblib.load(d / HOURS_ART),
        "impact": joblib.load(d / IMPACT_ART),
    }


def predict_all(feat: pd.DataFrame, arts: dict | None = None) -> dict:
    """Return dict of prediction arrays for a feature frame."""
    if arts is None:
        arts = load_all()
    types = predict_type(feat, arts["type"])
    p_emerg = emergency_probability(feat, arts["type"])
    conf = confidence(feat, arts["type"])
    hours = predict_hours(feat, arts["hours"])
    impact = predict_impact(feat, arts["impact"])
    t_art = arts["type"]
    prio = priority_score(
        p_emerg, impact, hours,
        arts["hours"]["train_pred_hours_sorted"],
        train_p_emergency_sorted=t_art.get("train_p_emergency_sorted"),
        rank_emergency=t_art.get("priority_rank_emergency", False))
    return {
        "pred_type": types,
        "pred_office": office_for_type(types).to_numpy(),
        "p_emergency": p_emerg,
        "type_confidence": conf,
        "pred_hours": hours,
        "pred_impact": impact,
        "priority_score": prio,
    }


def explain(feat_row: pd.DataFrame, arts: dict | None = None,
            top_n: int = 3) -> list[dict]:
    """Top contributing features for one complaint via LightGBM
    pred_contrib (no extra package). ``feat_row`` = one-row feature frame."""
    if arts is None:
        arts = load_all()
    art = arts["type"]
    model = art["model"]
    X = feat_row[F.FEATURE_COLUMNS]
    # pred_contrib: (n, n_features+1) per class for multiclass -> reshape
    contrib = model.predict(X, pred_contrib=True)
    # LightGBM multiclass returns (n, (n_features+1)*n_classes)
    n_feat = X.shape[1]
    classes = list(model.classes_)
    if contrib.ndim == 2 and contrib.shape[1] == (n_feat + 1) * len(classes):
        # reshape to (n_classes, n_feat+1)
        contrib = contrib.reshape(len(classes), n_feat + 1)
        # pick the class with highest total contribution (approx predicted)
        cls_idx = int(np.argmax(contrib[:, :-1].sum(axis=1)))
        vals = contrib[cls_idx, :-1]
        names = list(X.columns)
    else:
        vals = contrib[0, :-1] if contrib.ndim == 2 else contrib[:-1]
        names = list(X.columns)
    order = np.argsort(-np.abs(vals))[:top_n]
    return [{"feature": names[i], "group": _group_of(names[i]),
             "contribution": float(vals[i])} for i in order]


def feature_importance(arts: dict | None = None, top_n: int = 10) -> list[dict]:
    """Plain-words top-N feature importance grouped by time/place/channel/
    counts, from the type model's gain importance."""
    if arts is None:
        arts = load_all()
    model = arts["type"]["model"]
    imp = model.booster_.feature_importance(importance_type="gain")
    names = list(F.FEATURE_COLUMNS)
    rows = [{"feature": names[i], "group": _group_of(names[i]),
             "importance": float(imp[i])} for i in range(len(names))]
    rows.sort(key=lambda r: -r["importance"])
    return rows[:top_n]
