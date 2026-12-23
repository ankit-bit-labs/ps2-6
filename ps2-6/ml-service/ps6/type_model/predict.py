"""Predict complaint type(s) + Emergency probability + confidence for a
complaints feature frame. Handles both stored approaches (sub-type -> map,
or direct 7-class)."""
from __future__ import annotations

from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from config import MODELS_DIR
from ps6 import features as F
from ps6.labels import COMPLAINT_TYPES

ARTIFACT = "ps6_type_model.joblib"


def load_artifact(models_dir: Path | None = None) -> dict:
    return joblib.load(Path(models_dir or MODELS_DIR) / ARTIFACT)


def type_probabilities(feat: pd.DataFrame,
                       artifact: dict | None = None) -> np.ndarray:
    """(n, 7) probability matrix aligned with COMPLAINT_TYPES order."""
    if artifact is None:
        artifact = load_artifact()
    model = artifact["model"]
    proba = model.predict_proba(feat[F.FEATURE_COLUMNS])
    cols = list(model.classes_)
    out = np.zeros((len(feat), len(COMPLAINT_TYPES)))
    if artifact["approach"] == "subtype":
        sub_map = artifact["subtype_to_type"]
        for j, cls in enumerate(cols):
            t = sub_map.get(cls)
            if t in COMPLAINT_TYPES:
                out[:, COMPLAINT_TYPES.index(t)] += proba[:, j]
    else:
        for j, cls in enumerate(cols):
            if cls in COMPLAINT_TYPES:
                out[:, COMPLAINT_TYPES.index(cls)] = proba[:, j]
    # renormalise rows that summed to ~1 already; guard all-zero rows
    s = out.sum(axis=1, keepdims=True)
    s[s == 0] = 1.0
    return out / s


def predict_type(feat: pd.DataFrame,
                 artifact: dict | None = None) -> np.ndarray:
    proba = type_probabilities(feat, artifact)
    return np.array(COMPLAINT_TYPES)[proba.argmax(axis=1)]


def emergency_probability(feat: pd.DataFrame,
                          artifact: dict | None = None) -> np.ndarray:
    proba = type_probabilities(feat, artifact)
    return proba[:, COMPLAINT_TYPES.index("Emergency")]


def confidence(feat: pd.DataFrame, artifact: dict | None = None) -> np.ndarray:
    return type_probabilities(feat, artifact).max(axis=1)
