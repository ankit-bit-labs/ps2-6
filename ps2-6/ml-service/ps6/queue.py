"""Queue view: rank complaints by queue_score and summarise the top-N as
aggregates only (counts by predicted type). Never prints complaint IDs."""
from __future__ import annotations

import numpy as np
import pandas as pd

from ps6.priority import queue_score


def queue_frame(df: pd.DataFrame, priority: np.ndarray,
                hours_waited: np.ndarray | None = None,
                n_top: int = 20) -> pd.DataFrame:
    """Return a copy of df's non-ID columns plus scores, sorted by
    queue_score desc. ``df`` must already carry 'pred_type'."""
    waited = (np.zeros(len(df)) if hours_waited is None
              else np.asarray(hours_waited, dtype=float))
    qs = queue_score(priority, waited)
    out = df.copy()
    out["priority_score"] = np.asarray(priority, dtype=float)
    out["queue_score"] = qs
    out["hours_waited"] = waited
    return out.sort_values("queue_score", ascending=False, kind="mergesort")


def queue_top_summary(df: pd.DataFrame, priority: np.ndarray,
                      hours_waited: np.ndarray | None = None,
                      n_top: int = 20) -> dict:
    """Aggregates only: counts by predicted type within the top-N queue."""
    q = queue_frame(df, priority, hours_waited, n_top=n_top)
    top = q.head(n_top)
    counts = top["pred_type"].astype(str).value_counts()
    return {
        "n_top": int(len(top)),
        "by_pred_type": {k: int(v) for k, v in counts.items()},
        "queue_score_min": float(top["queue_score"].min()) if len(top) else None,
        "queue_score_max": float(top["queue_score"].max()) if len(top) else None,
        "priority_score_mean": float(top["priority_score"].mean()) if len(top) else None,
    }
