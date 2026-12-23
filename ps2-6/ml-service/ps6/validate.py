"""PS6 validation report (Step 5): baselines + model metrics + priority
evaluation + breakdowns + no-count-features ablation. Aggregates only.

Run: python -m ps6.validate [--models-dir D] [--report PATH]
"""
from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier, LGBMRegressor
from scipy.stats import spearmanr
from sklearn.metrics import (accuracy_score, f1_score, mean_absolute_error,
                             precision_recall_fscore_support)

from common.safe import safe_print
from config import (C_CIRCLE, C_SOURCE, FEATURES_DIR, MODELS_DIR,
                            PS6_IMPACT_LARGE, PS6_IMPACT_NORM_DIV,
                            PS6_N_ESTIMATORS, PS6_PRIORITY_W_DELAY,
                            PS6_PRIORITY_W_EMERGENCY, PS6_PRIORITY_W_IMPACT,
                            REPORTS_DIR)
from ps6 import features as F
from ps6._lgbm import lgbm_clf_params, lgbm_reg_params, macro_f1
from ps6.emergency_rules import emergency_threshold_report
from ps6.office_rules import (OFFICES, office_for_type,
                                      office_macro_f1,
                                      verify_office_mapping)
from ps6.priority import (delay_norm, priority_score,
                                  reference_priority)
from ps6.predict import load_all, predict_all
from ps6.queue import queue_top_summary
from ps6.labels import COMPLAINT_TYPES, is_completed_not_cancelled


def _per_class(y_true, y_pred, labels):
    p, r, f, n = precision_recall_fscore_support(
        y_true, y_pred, labels=labels, zero_division=0)
    return {lab: {"precision": float(p[i]), "recall": float(r[i]),
                  "f1": float(f[i]), "n": int(n[i])}
            for i, lab in enumerate(labels)}


def _topk_recall(mask_true: np.ndarray, score: np.ndarray, fracs) -> dict:
    """Recall of mask_true items within top fraction of score ranking."""
    n = len(score)
    order = np.argsort(-score, kind="mergesort")
    out = {}
    total = int(mask_true.sum())
    for frac in fracs:
        k = max(int(round(n * frac)), 1)
        top = np.zeros(n, dtype=bool)
        top[order[:k]] = True
        rec = float(mask_true[top].sum() / total) if total else 0.0
        out[f"top_{int(frac*100)}pct"] = {
            "recall": rec,
            "lift_vs_random": rec / frac,
            "n_in_top": int(mask_true[top].sum()),
        }
    return out


def _ndcg(y_true_labels, scores, gains, k=None):
    """NDCG against reference gains (higher gain = more relevant)."""
    order = np.argsort(-scores, kind="mergesort")
    g = np.asarray(gains, dtype=float)[order]
    discounts = 1.0 / np.log2(np.arange(2, len(g) + 2))
    dcg = float((g * discounts).sum())
    ideal = np.sort(np.asarray(gains, dtype=float))[::-1]
    idcg = float((ideal * discounts).sum())
    return dcg / idcg if idcg > 0 else 0.0


def _spearman(a, b):
    return float(spearmanr(np.asarray(a, float), np.asarray(b, float)).statistic)


def _group_macro_f1(y_true, y_pred, groups, labels=COMPLAINT_TYPES):
    out = {}
    for name, m in groups.items():
        if m.sum() == 0:
            continue
        out[name] = {
            "n": int(m.sum()),
            "macro_f1": float(f1_score(y_true[m], y_pred[m], labels=labels,
                                       average="macro", zero_division=0)),
            "accuracy": float(accuracy_score(y_true[m], y_pred[m])),
        }
    return out


def run_validation(models_dir: Path | None = None,
                   report_path: Path | None = None,
                   ablate: bool = True) -> dict:
    t0 = time.time()
    models_dir = Path(models_dir or MODELS_DIR)
    report_path = Path(report_path or (REPORTS_DIR / "ps6_validation.json"))
    report_path.parent.mkdir(parents=True, exist_ok=True)

    arts = load_all(models_dir)
    cats = F.ensure_category_maps()
    va = F.feature_frame_cached("val", cats)
    tr = F.feature_frame_cached("train", cats)
    lab_va = F.labels_frame("val")
    lab_tr = F.labels_frame("train")
    assert len(va) == len(lab_va) and len(tr) == len(lab_tr)

    yva_type = lab_va["complaint_type"].astype(str).to_numpy()
    yva_sub = lab_va["complaint_sub_type"].astype(str).to_numpy()
    yva_office = lab_va["office"].astype(str).to_numpy()
    yva_hours = lab_va["resolution_hours"].to_numpy(dtype=float)
    ok_va_hours = lab_va["completed_ok"].to_numpy()
    yva_impact = lab_va["impact"].to_numpy(dtype=float)
    ok_va_impact = ~np.isnan(yva_impact)

    # ---------- model predictions on validation ----------
    preds = predict_all(va, arts)
    pred_type = preds["pred_type"]
    pred_office = preds["pred_office"]
    pred_hours = preds["pred_hours"]
    pred_impact = preds["pred_impact"]
    p_emerg = preds["p_emergency"]

    # ---------- office (mapping, not a model) ----------
    office_check_val = verify_office_mapping(
        pd.DataFrame({"complaint_type": yva_type, "office_that_resolved_it": yva_office}))
    tr_type = lab_tr["complaint_type"].astype(str)
    tr_office = lab_tr["office"].astype(str)
    office_check_train = verify_office_mapping(
        pd.DataFrame({"complaint_type": tr_type, "office_that_resolved_it": tr_office}))
    office_metrics = {
        "macro_f1": office_macro_f1(yva_office, pred_office),
        "accuracy": float(accuracy_score(yva_office, pred_office)),
        "mapping_exact_train": office_check_train["share_exact"],
        "mapping_exact_val": office_check_val["share_exact"],
        "mapping_violations_train": office_check_train["n_violating_pairs"],
        "mapping_violations_val": office_check_val["n_violating_pairs"],
    }

    # ---------- type metrics ----------
    type_metrics = {
        "macro_f1": macro_f1(yva_type, pred_type, COMPLAINT_TYPES),
        "accuracy": float(accuracy_score(yva_type, pred_type)),
        "per_class": _per_class(yva_type, pred_type, COMPLAINT_TYPES),
    }

    # ---------- baselines ----------
    tr_src = tr[C_SOURCE] if C_SOURCE in tr.columns else None
    # per-channel majority type (train) + global majority
    src_majority = (lab_tr.assign(src=tr[C_SOURCE].astype(str))
                    .groupby("src")["complaint_type"]
                    .agg(lambda s: s.astype(str).value_counts().idxmax()))
    global_majority = str(tr_type.value_counts().idxmax())
    va_src = va[C_SOURCE].astype(str)
    base_chan = va_src.map(src_majority).fillna(global_majority).to_numpy()
    base_global = np.repeat(global_majority, len(va))

    def _type_eval(pred):
        pred = np.asarray(pred).astype(str)
        emerg_true = yva_type == "Emergency"
        emerg_pred = pred == "Emergency"
        return {
            "macro_f1": macro_f1(yva_type, pred, COMPLAINT_TYPES),
            "accuracy": float(accuracy_score(yva_type, pred)),
            "emergency_recall": float(emerg_true[emerg_pred].sum() / max(emerg_true.sum(), 1))
                if emerg_true.sum() else 0.0,
            "emergency_pred_share": float(emerg_pred.mean()),
            "per_class": _per_class(yva_type, pred, COMPLAINT_TYPES),
            "office_macro_f1": office_macro_f1(
                yva_office, office_for_type(pred).to_numpy()),
        }

    baselines = {
        "global_majority": _type_eval(base_global),
        "channel_majority": _type_eval(base_chan),
    }
    model_type_eval = _type_eval(pred_type)
    model_type_eval["office_macro_f1"] = office_metrics["macro_f1"]

    # ---------- hours ----------
    ok_h = ok_va_hours
    mae_h = float(mean_absolute_error(yva_hours[ok_h], pred_hours[ok_h]))
    medae_h = float(np.median(np.abs(pred_hours[ok_h] - yva_hours[ok_h])))
    per_type_h = {}
    for t in COMPLAINT_TYPES:
        m = ok_h & (yva_type == t)
        if m.sum():
            per_type_h[t] = float(np.mean(np.abs(pred_hours[m] - yva_hours[m])))
    # baseline: per-type median hours from train (completed_ok)
    ok_tr_h = lab_tr["completed_ok"].to_numpy()
    tr_type_arr = lab_tr["complaint_type"].astype(str).to_numpy()
    tr_hours = lab_tr["resolution_hours"].to_numpy(dtype=float)
    med_by_type = {}
    for t in COMPLAINT_TYPES:
        m = ok_tr_h & (tr_type_arr == t) & np.isfinite(tr_hours)
        med_by_type[t] = float(np.median(tr_hours[m])) if m.sum() else float(np.nanmedian(tr_hours[ok_tr_h & np.isfinite(tr_hours)]))
    base_hours = np.array([med_by_type.get(t, np.nanmedian(tr_hours[ok_tr_h])) for t in yva_type])
    mae_h_base = float(mean_absolute_error(yva_hours[ok_h], base_hours[ok_h]))
    hours_metrics = {"model_mae": mae_h, "model_median_ae": medae_h,
                     "baseline_per_type_median_mae": mae_h_base,
                     "mae_per_type": per_type_h}

    # ---------- impact ----------
    ok_i = ok_va_impact
    pred_i = pred_impact[ok_i]
    true_i = yva_impact[ok_i]
    mae_i = float(np.mean(np.abs(pred_i - true_i)))
    spear_i = _spearman(pred_i, true_i)
    large_true = true_i >= PS6_IMPACT_LARGE
    order_i = np.argsort(-pred_i, kind="mergesort")
    n_i = len(pred_i)
    imp_recall = {}
    for pct in (0.05, 0.10):
        k = max(int(round(n_i * pct)), 1)
        top = np.zeros(n_i, dtype=bool)
        top[order_i[:k]] = True
        imp_recall[f"top_{int(pct*100)}pct"] = {
            "recall_of_large": float(large_true[top].sum() / max(large_true.sum(), 1)),
            "precision_large": float(large_true[top].mean()),
        }
    # baseline: section average impact from train labels
    tr_impact = lab_tr["impact"].to_numpy(dtype=float)
    tr_sec = tr[F.C_SECTION].astype(str).to_numpy()
    sec_sum = pd.Series(tr_impact).groupby(tr_sec).sum()
    sec_cnt = pd.Series(~np.isnan(tr_impact).astype(int)).groupby(tr_sec).sum()
    sec_avg = (sec_sum / sec_cnt.replace(0, np.nan)).fillna(float(np.nanmean(tr_impact)))
    va_sec = va[F.C_SECTION].astype(str)
    base_impact = va_sec.map(sec_avg).fillna(float(np.nanmean(tr_impact))).to_numpy()
    mae_i_base = float(np.mean(np.abs(base_impact[ok_i] - true_i)))
    spear_i_base = _spearman(base_impact[ok_i], true_i)
    impact_metrics = {"model_mae": mae_i, "model_spearman": spear_i,
                      "large_outage_recall": imp_recall,
                      "baseline_section_avg_mae": mae_i_base,
                      "baseline_section_avg_spearman": spear_i_base}

    # ---------- emergency threshold + safe automation ----------
    y_emerg = (yva_type == "Emergency")
    emerg_report = emergency_threshold_report(np.asarray(y_emerg), p_emerg)
    # confidence from type probabilities
    type_art = arts["type"]
    from ps6.type_model.predict import type_probabilities
    tprob = type_probabilities(va, type_art)
    conf = tprob.max(axis=1)
    pred_from_proba = np.array(COMPLAINT_TYPES)[tprob.argmax(axis=1)]
    safe_auto = None
    from ps6.emergency_rules import safe_automation
    safe_auto = safe_automation(yva_type, pred_from_proba, conf,
                                target_acc=0.95)

    # ---------- priority evaluation ----------
    train_hours_sorted = arts["hours"]["train_pred_hours_sorted"]
    train_p_emerg_sorted = arts["type"].get("train_p_emergency_sorted")
    actual_impact = np.where(ok_va_impact, yva_impact, 0.0)
    actual_hours_for_ref = np.where(ok_va_hours & np.isfinite(yva_hours),
                                     yva_hours, np.nanmedian(yva_hours[ok_va_hours]))
    ref = reference_priority(yva_type, actual_impact, actual_hours_for_ref)

    actual_emerg = np.asarray(yva_type == "Emergency")
    actual_large = ok_va_impact & (yva_impact >= PS6_IMPACT_LARGE)
    fracs = (0.01, 0.05, 0.10, 0.20)

    def _eval_score(score, label):
        return {
            "emergency": _topk_recall(actual_emerg, score, fracs),
            "large_outages": _topk_recall(actual_large, score, fracs),
            "ndcg_vs_reference": _ndcg(yva_type, score, ref),
            "spearman_vs_reference": _spearman(score, ref),
        }

    prio_old = priority_score(p_emerg, pred_impact, pred_hours,
                              train_hours_sorted)
    prio_new = (priority_score(p_emerg, pred_impact, pred_hours,
                               train_hours_sorted,
                               train_p_emergency_sorted=train_p_emerg_sorted,
                               rank_emergency=True)
                if train_p_emerg_sorted is not None else prio_old)
    rng = np.random.default_rng(42)
    prio_eval = {
        "old_score_raw_p_emergency": _eval_score(prio_old, "old"),
        "new_score_ranked_p_emergency": _eval_score(prio_new, "new"),
        "emergency_prob_only": _eval_score(p_emerg, "emerg_only"),
        "random": _eval_score(rng.random(len(prio_old)), "random"),
    }
    # does the impact model add? (old-form score without the impact term)
    prio_noimpact = (PS6_PRIORITY_W_EMERGENCY * p_emerg
                     + PS6_PRIORITY_W_DELAY * delay_norm(pred_hours, train_hours_sorted))
    prio_noimpact = np.minimum(prio_noimpact, 100.0)
    prio_eval["no_impact_term"] = _eval_score(prio_noimpact, "noimpact")
    # safety lane: share of actual Emergencies caught by top-x% Emergency prob
    prio_eval["safety_lane_emergency_prob"] = {
        "top_10pct_emergency_recall": prio_eval["emergency_prob_only"]
            ["emergency"]["top_10pct"]["recall"],
        "top_20pct_emergency_recall": prio_eval["emergency_prob_only"]
            ["emergency"]["top_20pct"]["recall"],
    }
    prio = prio_new  # downstream queue example uses the chosen score

    # ---------- queue for one validation day (aggregates only) ----------
    # pick the validation day with the most complaints
    day_counts = va["_ts"].dt.date.value_counts()
    top_day = day_counts.idxmax()
    day_mask = (va["_ts"].dt.date == top_day).to_numpy()
    # hours waited = time from intake to end of that day
    day_end = pd.Timestamp(top_day) + pd.Timedelta(days=1)
    waited = np.maximum((day_end - va["_ts"]).dt.total_seconds().to_numpy() / 3600.0, 0.0)
    day_df = pd.DataFrame({
        "pred_type": pred_type[day_mask],
        "_ts": va["_ts"].to_numpy()[day_mask],
    })
    day_prio = prio[day_mask]
    day_waited = waited[day_mask]
    queue_summary = queue_top_summary(day_df, day_prio, day_waited, n_top=20)
    queue_summary["date"] = str(top_day)
    queue_summary["n_complaints_that_day"] = int(day_mask.sum())

    # ---------- breakdowns ----------
    month = va["_ts"].dt.strftime("%Y-%m").to_numpy()
    breakdowns = {
        "by_month": _group_macro_f1(yva_type, pred_type,
                                    {m: month == m for m in sorted(set(month))}),
        "by_source": _group_macro_f1(yva_type, pred_type,
                                     {s: (va[F.C_SOURCE].astype(str) == s).to_numpy()
                                      for s in sorted(va[F.C_SOURCE].astype(str).unique())}),
        "by_circle": _group_macro_f1(yva_type, pred_type,
                                     {c: (va[F.C_CIRCLE].astype(str) == c).to_numpy()
                                      for c in sorted(va[F.C_CIRCLE].astype(str).unique())}),
    }

    # ---------- ablation: no count features ----------
    ablation = None
    if ablate:
        ablation = _run_ablation(tr, va, lab_tr, lab_va, yva_type, yva_hours,
                                 ok_va_hours, yva_impact, ok_va_impact)

    report = {
        "generated": time.strftime("%Y-%m-%d %H:%M:%S"),
        "runtime_s": round(time.time() - t0, 1),
        "n_train": int(len(tr)), "n_val": int(len(va)),
        "type": {"model": model_type_eval, "baselines": baselines},
        "office": office_metrics,
        "hours": hours_metrics,
        "impact": impact_metrics,
        "emergency": emerg_report,
        "safe_automation": safe_auto,
        "priority": prio_eval,
        "queue_example": queue_summary,
        "breakdowns": breakdowns,
        "ablation_no_count_features": ablation,
        "type_model_info": {k: arts["type"]["metrics"].get(k)
                            for k in ("approach", "weights")},
    }
    report_path.write_text(json.dumps(report, indent=2, default=str),
                           encoding="utf-8")
    return report


def _run_ablation(tr, va, lab_tr, lab_va, yva_type, yva_hours, ok_va_hours,
                  yva_impact, ok_va_impact, n_est: int = 200) -> dict:
    """Retrain quick models WITHOUT the count features and report the drop."""
    count_cols = F.COUNT_FEATURES
    # all FEATURE_COLUMNS minus count cols
    keep = [c for c in F.FEATURE_COLUMNS if c not in count_cols]
    Xtr = tr[keep]
    Xva = va[keep]
    out = {}
    # type (direct 7-class, no weights - quick)
    ytr_t = lab_tr["complaint_type"].astype(str)
    clf = LGBMClassifier(**lgbm_clf_params(n_estimators=n_est,
                                           num_class=len(COMPLAINT_TYPES)))
    clf.fit(Xtr, ytr_t)
    pred_t = clf.predict(Xva).astype(str)
    out["type_macro_f1"] = macro_f1(yva_type, pred_t, COMPLAINT_TYPES)
    # hours
    ok_tr_h = lab_tr["completed_ok"].to_numpy()
    ytr_h = np.log(np.clip(lab_tr["resolution_hours"].to_numpy(dtype=float),
                           1e-3, None))
    reg = LGBMRegressor(**lgbm_reg_params(n_estimators=n_est))
    reg.fit(Xtr.loc[ok_tr_h], ytr_h[ok_tr_h])
    pred_h = np.expm1(reg.predict(Xva))
    out["hours_mae"] = float(np.mean(np.abs(pred_h[ok_va_hours]
                                          - yva_hours[ok_va_hours])))
    # impact
    ytr_i = lab_tr["impact"].to_numpy(dtype=float)
    ok_tr_i = ~np.isnan(ytr_i)
    reg2 = LGBMRegressor(**lgbm_reg_params(objective="poisson",
                                           n_estimators=n_est))
    reg2.fit(Xtr.loc[ok_tr_i], np.clip(ytr_i[ok_tr_i], 0, None))
    pred_i = np.maximum(reg2.predict(Xva), 0.0)
    ok_i = ok_va_impact
    out["impact_mae"] = float(np.mean(np.abs(pred_i[ok_i] - yva_impact[ok_i])))
    out["note"] = "models retrained without count features, n_estimators=200"
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--models-dir", default=None)
    ap.add_argument("--report", default=None)
    ap.add_argument("--no-ablate", action="store_true")
    args = ap.parse_args()
    rep = run_validation(models_dir=args.models_dir,
                         report_path=args.report, ablate=not args.no_ablate)
    # print safe aggregate summary only
    print(json.dumps({
        "type_macro_f1": rep["type"]["model"]["macro_f1"],
        "type_accuracy": rep["type"]["model"]["accuracy"],
        "office_macro_f1": rep["office"]["macro_f1"],
        "hours_mae": rep["hours"]["model_mae"],
        "impact_mae": rep["impact"]["model_mae"],
        "impact_spearman": rep["impact"]["model_spearman"],
        "emergency": {k: rep["emergency"][k] for k in
                      ("threshold", "precision", "recall", "share_flagged", "mode")},
        "safe_automation_share": rep["safe_automation"]["share"],
        "runtime_s": rep["runtime_s"],
    }, indent=2, default=str))
