"""PS2 real-model inference service (anomaly, segmentation, demand forecast).

Loads the trained .joblib artifacts from PS2_MODEL_DIR (or MODEL_DIR/../models_v2).
Raises ModelUnavailable when artifacts are missing — never fakes predictions.
"""
from __future__ import annotations

import os
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd

from backend.app.services.ml_registry import ModelUnavailable


def resolve_ps2_model_dir(model_dir: str | Path | None = None) -> Path:
    env_ps2 = os.environ.get("PS2_MODEL_DIR", "").strip()
    if env_ps2:
        return Path(env_ps2)
    if model_dir:
        p = Path(model_dir)
        if (p / "anomaly.joblib").exists():
            return p
        sibling = p.parent / "models_v2"
        if (sibling / "anomaly.joblib").exists():
            return sibling
    return Path(r"C:\Hackathon\work\models_v2")


def _load_bundle(path: Path) -> dict:
    if not path.exists():
        raise ModelUnavailable(
            f"PS2 model artifact missing: {path}. "
            "Set PS2_MODEL_DIR (or MODEL_DIR) to the directory containing anomaly.joblib, "
            "segmentation.joblib, and demand_forecast.joblib."
        )
    return joblib.load(path)


def _longest_flat_run(values: np.ndarray) -> int:
    if len(values) < 2:
        return 0
    best = cur = 1
    for i in range(1, len(values)):
        if abs(values[i] - values[i - 1]) < 1e-4:
            cur += 1
            best = max(best, cur)
        else:
            cur = 1
    return best


def compute_segments(readings: list[dict], model_dir: Path, version: str = "ps2-v2") -> tuple[list[dict], list[dict]]:
    bundle = _load_bundle(model_dir / "segmentation.joblib")
    df = pd.DataFrame(readings)
    if df.empty:
        return [], []
    df["ts"] = pd.to_datetime(df["interval_end"], utc=True)
    df["kwh"] = df["kwh"].astype(float)
    df["hour"] = df["ts"].dt.hour
    df["is_weekend"] = df["ts"].dt.dayofweek >= 5

    rows = []
    for alias, g in df.groupby("meter_alias"):
        mean_kwh = float(g["kwh"].mean())
        p95 = float(g["kwh"].quantile(0.95))
        peak_to_avg = float(p95 / max(mean_kwh, 1e-4))
        total = float(g["kwh"].sum()) or 1e-4
        evening_share = float(g[g["hour"].between(17, 22)]["kwh"].sum() / total)
        morning_share = float(g[g["hour"].between(6, 10)]["kwh"].sum() / total)
        day_sum = float(g[g["hour"].between(6, 21)]["kwh"].sum())
        night_sum = float(g[(g["hour"] < 6) | (g["hour"] >= 22)]["kwh"].sum())
        night_day_ratio = float(night_sum / max(day_sum, 1e-4))
        wknd_mean = float(g[g["is_weekend"]]["kwh"].mean()) if g["is_weekend"].any() else mean_kwh
        wkdy_mean = float(g[~g["is_weekend"]]["kwh"].mean()) if (~g["is_weekend"]).any() else mean_kwh
        weekend_ratio = float(wknd_mean / max(wkdy_mean, 1e-4))
        zero_share = float((g["kwh"] <= 1e-4).mean())
        rows.append({
            "meter_alias": alias,
            "mean_kwh": mean_kwh,
            "p95_kwh": p95,
            "peak_to_avg": peak_to_avg,
            "evening_share": evening_share,
            "morning_share": morning_share,
            "night_day_ratio": night_day_ratio,
            "weekend_ratio": weekend_ratio,
            "zero_share": zero_share,
        })

    feat_df = pd.DataFrame(rows)
    X = feat_df.reindex(columns=bundle["feature_list"]).fillna(0.0).copy()
    for c in bundle.get("log_features", []):
        if c in X.columns:
            X[c] = np.log1p(X[c].clip(lower=0))
    Xs = bundle["scaler"].transform(X)
    labels = bundle["model"].predict(Xs)
    names = bundle.get("name_mapping", {})

    seg_profiles: dict[str, dict] = {}
    ml_segments: list[dict] = []
    for row, lbl in zip(rows, labels):
        lbl_i = int(lbl)
        seg_id = f"SEG-{lbl_i}"
        seg_name = names.get(str(lbl_i), names.get(lbl_i, f"Segment {lbl_i}"))
        ml_segments.append({
            "meter_alias": row["meter_alias"],
            "segment_id": seg_id,
            "segment_name": seg_name,
            "model_version": version,
        })
        if seg_id not in seg_profiles:
            seg_profiles[seg_id] = {
                "segment_id": seg_id,
                "segment_name": seg_name,
                "profile": {"avg_kwh_day": round(row["mean_kwh"] * 96, 2), "peak_to_avg": round(row["peak_to_avg"], 2)},
            }
    return list(seg_profiles.values()), ml_segments


def compute_anomalies(readings: list[dict], events: list[dict], model_dir: Path, version: str = "ps2-v2") -> list[dict]:
    bundle = _load_bundle(model_dir / "anomaly.joblib")
    df = pd.DataFrame(readings)
    if df.empty:
        return []
    df["ts"] = pd.to_datetime(df["interval_end"], utc=True)
    df["day"] = df["ts"].dt.date.astype(str)
    df["kwh"] = df["kwh"].astype(float)

    ev_df = pd.DataFrame(events) if events else pd.DataFrame(columns=["meter_alias", "event_time"])
    if not ev_df.empty:
        ev_df["day"] = pd.to_datetime(ev_df["event_time"], utc=True).dt.date.astype(str)
        ev_counts = ev_df.groupby(["meter_alias", "day"]).size().to_dict()
    else:
        ev_counts = {}

    daily_rows: list[dict] = []
    for (alias, day), g in df.groupby(["meter_alias", "day"]):
        vals = g.sort_values("ts")["kwh"].to_numpy()
        n_int = len(vals)
        n_zero = int((vals <= 1e-4).sum())
        n_ev = int(ev_counts.get((alias, day), 0))
        daily_rows.append({
            "meter_alias": alias,
            "day": day,
            "daily_kwh": float(vals.sum()),
            "daily_max": float(vals.max()),
            "daily_std": float(vals.std()) if n_int > 1 else 0.0,
            "n_zero": n_zero,
            "zero_unexplained": max(0, n_zero - n_ev * 2),
            "n_missing": max(0, 96 - n_int),
            "n_events": n_ev,
            "longest_flat_run": _longest_flat_run(vals),
        })

    ddf = pd.DataFrame(daily_rows)
    meter_med = ddf.groupby("meter_alias")["daily_kwh"].transform("median").clip(lower=0.1)
    day_med = ddf.groupby("day")["daily_kwh"].transform("median").clip(lower=0.1)
    ddf["ratio_to_median"] = ddf["daily_kwh"] / meter_med
    ddf["peer_ratio"] = ddf["daily_kwh"] / day_med

    X = ddf.reindex(columns=bundle["if_features"]).copy()
    medians = bundle.get("medians", {})
    for c in X.columns:
        X[c] = X[c].fillna(medians.get(c, 0.0))
    for c in bundle.get("log1p_cols", []):
        if c in X.columns:
            X[c] = np.log1p(X[c].clip(lower=0))

    Xs = bundle["scaler"].transform(X)
    raw_scores = -bundle["if_model"].score_samples(Xs)
    ref = np.asarray(bundle.get("train_scores_sorted", [0.4, 0.6]), dtype=float)
    pct_scores = np.searchsorted(ref, raw_scores, side="right") / max(len(ref), 1)

    cfg = bundle.get("config", {})
    flat_min = int(cfg.get("FLAT_RUN_MIN", 12))
    miss_min = float(cfg.get("MISSING_SHARE_MIN", 0.25))
    jump_min = float(cfg.get("JUMP_RATIO_MIN", 3.0))
    drop_max = float(cfg.get("DROP_RATIO_MAX", 0.2))

    out: list[dict] = []
    for row, sc in zip(ddf.to_dict("records"), pct_scores):
        reasons: list[str] = []
        if row["ratio_to_median"] >= jump_min or row["daily_max"] >= 10.0:
            reasons.append("spike")
        if row["ratio_to_median"] <= drop_max and row["daily_kwh"] < 1.5:
            reasons.append("sudden_drop")
        if row["longest_flat_run"] >= flat_min:
            reasons.append("flatline")
        if row["n_missing"] / 96.0 >= miss_min:
            reasons.append("comm_gap")
        if row["n_zero"] >= 8 and row["n_events"] > 0:
            reasons.append("outage")
        flag = bool(sc >= 0.85 or len(reasons) > 0)
        out.append({
            "meter_alias": row["meter_alias"],
            "day": row["day"],
            "score": round(float(sc), 4),
            "flag": flag,
            "reasons": reasons,
            "model_version": version,
        })
    return out


def compute_forecasts(readings: list[dict], model_dir: Path, days: int = 7, version: str = "ps2-v2") -> list[dict]:
    bundle = _load_bundle(model_dir / "demand_forecast.joblib")
    model = bundle["model"]
    feat_cols: list[str] = list(bundle["features"])

    df = pd.DataFrame(readings)
    if df.empty:
        return []
    df["ts"] = pd.to_datetime(df["interval_end"], utc=True)
    df["kwh"] = df["kwh"].astype(float)
    df["slot"] = (df["ts"].dt.hour * 60 + df["ts"].dt.minute) // 15
    df["isodow"] = df["ts"].dt.dayofweek + 1

    today = datetime.now(timezone.utc).date()
    out: list[dict] = []
    for alias, g in df.groupby("meter_alias"):
        mean28 = float(g["kwh"].mean())
        p95_28 = float(g["kwh"].quantile(0.95))
        slot_prof = g.groupby("slot")["kwh"].mean().to_dict()
        wd_prof = g.groupby(["isodow", "slot"])["kwh"].mean().to_dict()

        for d_off in range(1, days + 1):
            target_d = today + timedelta(days=d_off)
            isodow = target_d.isoweekday()
            rows = []
            for s in range(96):
                r: dict[str, Any] = {c: 0.0 for c in feat_cols}
                r["slot"] = s
                r["hour"] = s // 4
                r["isodow"] = isodow
                r["dom"] = target_d.day
                r["month"] = target_d.month
                r["weekend"] = 1 if isodow >= 6 else 0
                r["days_since_origin"] = d_off
                r["prof28_slot"] = float(slot_prof.get(s, mean28))
                r["prof28_wdslot"] = float(wd_prof.get((isodow, s), r["prof28_slot"]))
                r["prof90_slot"] = r["prof28_slot"]
                r["mean28"] = mean28
                r["p95_28"] = p95_28
                r["mean90"] = mean28
                rows.append(r)
            X = pd.DataFrame(rows).reindex(columns=feat_cols).fillna(0.0)
            preds = np.clip(model.predict(X), 0.0, None)
            out.append({
                "meter_alias": alias,
                "day": target_d.isoformat(),
                "predicted_kwh": round(float(preds.sum()), 3),
                "model_version": version,
            })
    return out


def recompute_all(repo, model_dir: str | Path | None = None, days: int = 7) -> dict:
    mdir = resolve_ps2_model_dir(model_dir)
    meters = repo.list_meters(approved_only=True, limit=200)
    readings: list[dict] = []
    for m in meters:
        readings.extend(repo.list_readings(m["meter_alias"]))
    events = repo.list_meter_events() if hasattr(repo, "list_meter_events") else []

    seg_profiles, ml_segs = compute_segments(readings, mdir)
    anoms = compute_anomalies(readings, events, mdir)
    forecasts = compute_forecasts(readings, mdir, days=days)

    if hasattr(repo, "save_ps2_outputs"):
        repo.save_ps2_outputs(seg_profiles, ml_segs, anoms, forecasts)
    return {
        "meters": len(meters),
        "segments": len(ml_segs),
        "anomalies": len(anoms),
        "flagged_anomalies": sum(1 for a in anoms if a["flag"]),
        "forecasts": len(forecasts),
        "model_dir": str(mdir),
    }
