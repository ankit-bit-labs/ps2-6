"""Predict resolution hours for a complaints feature frame.

Usage:
    from ps6.resolution_time.predict import predict_hours
    hours = predict_hours(feat_df)   # feat_df has FEATURE_COLUMNS
"""
from __future__ import annotations

from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from config import MODELS_DIR
from ps6 import features as F

ARTIFACT = "ps6_resolution_time.joblib"


def load_artifact(models_dir: Path | None = None) -> dict:
    return joblib.load(Path(models_dir or MODELS_DIR) / ARTIFACT)


def predict_hours(feat: pd.DataFrame,
                  artifact: dict | None = None) -> np.ndarray:
    """Predicted resolution hours (>=0) for each row of ``feat``."""
    if artifact is None:
        artifact = load_artifact()
    model = artifact["model"]
    raw = model.predict(feat[F.FEATURE_COLUMNS])
    return np.maximum(np.expm1(raw), 0.0)
