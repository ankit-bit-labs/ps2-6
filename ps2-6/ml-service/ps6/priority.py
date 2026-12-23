"""Priority score - a FORMULA, not a model.

priority_score = min(100, 70 x P_emergency + 20 x impact_norm + 10 x delay_norm)
  P_emergency : type model's Emergency probability
  impact_norm : min(predicted_impact / PS6_IMPACT_NORM_DIV, 1)
  delay_norm  : percentile rank (0-1) of predicted resolution hours among
                TRAINING complaints (stored in the hours artifact)
queue_score  = priority_score + PS6_QUEUE_WAIT_WEIGHT x hours_waited,
               capped at +PS6_QUEUE_WAIT_CAP.

Weights are ASSUMED, TO BE SET BY THE UTILITY (see config.py).
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from config import (
    PS6_IMPACT_NORM_DIV, PS6_PRIORITY_CAP, PS6_PRIORITY_W_DELAY,
    PS6_PRIORITY_W_EMERGENCY, PS6_PRIORITY_W_IMPACT, PS6_QUEUE_WAIT_CAP,
    PS6_QUEUE_WAIT_WEIGHT,
)


def delay_norm(hours_pred: np.ndarray, train_hours_sorted: np.ndarray) -> np.ndarray:
    """Percentile rank (0-1) of each predicted-hours value within the
    training predictions distribution."""
    h = np.asarray(hours_pred, dtype=float)
    ref = np.asarray(train_hours_sorted, dtype=float)
    idx = np.searchsorted(ref, h, side="right")
    return idx / max(len(ref), 1)


def emergency_pct_rank(p_emergency: np.ndarray,
                       train_p_emergency_sorted: np.ndarray) -> np.ndarray:
    """Percentile rank (0-1) of each P(Emergency) within the training
    complaints' P(Emergency) distribution."""
    p = np.asarray(p_emergency, dtype=float)
    ref = np.asarray(train_p_emergency_sorted, dtype=float)
    idx = np.searchsorted(ref, p, side="right")
    return idx / max(len(ref), 1)


def priority_score(p_emergency: np.ndarray, impact_pred: np.ndarray,
                   hours_pred: np.ndarray,
                   train_hours_sorted: np.ndarray,
                   train_p_emergency_sorted: np.ndarray | None = None,
                   rank_emergency: bool = False) -> np.ndarray:
    """priority_score = min(100, 70 x P_emergency_term + 20 x impact_norm
    + 10 x delay_norm). When ``rank_emergency`` is True the raw probability
    is replaced by its percentile rank among training complaints."""
    p_e = np.asarray(p_emergency, dtype=float)
    if rank_emergency and train_p_emergency_sorted is not None:
        p_e = emergency_pct_rank(p_e, train_p_emergency_sorted)
    impact_norm = np.minimum(np.asarray(impact_pred, dtype=float)
                             / PS6_IMPACT_NORM_DIV, 1.0)
    d_norm = delay_norm(hours_pred, train_hours_sorted)
    score = (PS6_PRIORITY_W_EMERGENCY * p_e
             + PS6_PRIORITY_W_IMPACT * impact_norm
             + PS6_PRIORITY_W_DELAY * d_norm)
    return np.minimum(score, PS6_PRIORITY_CAP)


def queue_score(priority: np.ndarray, hours_waited: np.ndarray) -> np.ndarray:
    waited = np.minimum(np.asarray(hours_waited, dtype=float)
                        * PS6_QUEUE_WAIT_WEIGHT, PS6_QUEUE_WAIT_CAP)
    return np.asarray(priority, dtype=float) + waited


def reference_priority(actual_type, actual_impact, actual_hours) -> np.ndarray:
    """Reference ranking from ACTUAL values (validation only):
    70 x (type is Emergency) + 20 x min(actual_impact/20,1)
    + 10 x percentile of actual hours."""
    is_emerg = (np.asarray(actual_type).astype(str) == "Emergency").astype(float)
    impact_norm = np.minimum(np.asarray(actual_impact, dtype=float)
                             / PS6_IMPACT_NORM_DIV, 1.0)
    hrs = np.asarray(actual_hours, dtype=float)
    order = np.argsort(hrs, kind="mergesort")
    pct = np.empty(len(hrs))
    pct[order] = np.arange(len(hrs)) / max(len(hrs) - 1, 1)
    return (PS6_PRIORITY_W_EMERGENCY * is_emerg
            + PS6_PRIORITY_W_IMPACT * impact_norm
            + PS6_PRIORITY_W_DELAY * pct)
