"""Predict impact (expected count of other same-section complaints in the
next 120 minutes) for a complaints feature frame."""
from __future__ import annotations

from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from config import MODELS_DIR
from ps6 import features as F

ARTIFACT = "ps6_impact.joblib"


def load_artifact(models_dir: Path | None = None) -> dict:
    return joblib.load(Path(models_dir or MODELS_DIR) / ARTIFACT)


def predict_impact(feat: pd.DataFrame,
                   artifact: dict | None = None) -> np.ndarray:
    if artifact is None:
        artifact = load_artifact()
    model = artifact["model"]
    return np.maximum(model.predict(feat[F.FEATURE_COLUMNS]), 0.0)
