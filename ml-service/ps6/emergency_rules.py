"""Emergency decision threshold and safe-automation confidence rules.

Emergency is ~0.2% of complaints with no text, so separation is limited;
these functions pick thresholds on VALIDATION probabilities only and report
the precision/recall trade-off honestly.
"""
from __future__ import annotations

import numpy as np


def _pr_at_threshold(y_true: np.ndarray, proba: np.ndarray, thr: float):
    pred = proba >= thr
    tp = int(((pred == 1) & (y_true == 1)).sum())
    fp = int(((pred == 1) & (y_true == 0)).sum())
    fn = int(((pred == 0) & (y_true == 1)).sum())
    prec = tp / (tp + fp) if tp + fp else 0.0
    rec = tp / (tp + fn) if tp + fn else 0.0
    return prec, rec, float(pred.mean())


def emergency_threshold_report(y_emergency: np.ndarray,
                               p_emergency: np.ndarray,
                               target_recall: float = 0.90,
                               min_precision: float = 0.10) -> dict:
    """Choose the Emergency decision threshold on validation.

    Prefer the lowest threshold achieving recall >= target_recall; if none
    does, take the threshold with the best recall subject to
    precision >= min_precision. Returns threshold + metrics.
    """
    y = np.asarray(y_emergency, dtype=bool)
    p = np.asarray(p_emergency, dtype=float)
    candidates = np.unique(np.quantile(p, np.linspace(0.5, 1.0, 200)))
    candidates = np.unique(np.r_[candidates, 0.5, 0.9, 0.99])
    rows = []
    for thr in candidates:
        prec, rec, share = _pr_at_threshold(y, p, thr)
        rows.append({"threshold": float(thr), "precision": prec,
                     "recall": rec, "share_flagged": share})
    ok = [r for r in rows if r["recall"] >= target_recall]
    if ok:
        # lowest threshold = highest recall; among those pick best precision
        best_recall = max(r["recall"] for r in ok)
        pool = [r for r in ok if r["recall"] >= best_recall - 1e-9]
        chosen = max(pool, key=lambda r: r["precision"])
        mode = "recall_target"
    else:
        pool = [r for r in rows if r["precision"] >= min_precision]
        if pool:
            chosen = max(pool, key=lambda r: r["recall"])
        else:
            chosen = max(rows, key=lambda r: (r["recall"], r["precision"]))
        mode = "best_recall_at_min_precision" if pool else "best_recall_overall"
    chosen = dict(chosen)
    chosen["mode"] = mode
    chosen["target_recall"] = target_recall
    chosen["min_precision"] = min_precision
    chosen["n_emergency"] = int(y.sum())
    chosen["emergency_share"] = float(y.mean())
    return chosen


def safe_automation(y_true_type, y_pred_type, confidence,
                    target_acc: float = 0.95) -> dict:
    """Largest confidence threshold t such that accuracy on {conf >= t}
    is >= target_acc. Returns dict with threshold/share/accuracy/n."""
    y = np.asarray(y_true_type)
    p = np.asarray(y_pred_type)
    c = np.asarray(confidence, dtype=float)
    correct = (y == p).astype(np.float64)
    order = np.argsort(-c, kind="mergesort")
    cs = c[order]
    cum_correct = np.cumsum(correct[order])
    cum_n = np.arange(1, len(cs) + 1)
    acc = cum_correct / cum_n
    best = {"threshold": None, "share": 0.0, "accuracy": 0.0, "n": 0}
    # candidate cut positions: end of each distinct confidence value
    distinct_end = np.flatnonzero(np.r_[cs[1:] != cs[:-1], True])
    for end in distinct_end:
        n = int(end + 1)
        a = float(acc[end])
        if a >= target_acc and n > best["n"]:
            best = {"threshold": float(cs[end]), "share": float(n / len(cs)),
                    "accuracy": a, "n": n}
    if best["threshold"] is None:
        best = {"threshold": float(cs[0]) if len(cs) else None,
                "share": 0.0, "accuracy": 0.0, "n": 0}
    best["target_acc"] = target_acc
    return best
