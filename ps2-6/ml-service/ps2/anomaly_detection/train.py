"""Task 2 pipeline: event/outage checks, daily features, rules, Isolation
Forest, saved model + daily flags. One command:

    python -m ps2.anomaly_detection.train
"""
from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

import duckdb
import joblib
import numpy as np
import pandas as pd
import psutil
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler

import config
from ps2.anomaly_detection import features as F
from ps2.anomaly_detection import rules as R

M = config.METER_CODE
DAY = F.DAY

IF_FEATURES = [
    "daily_kwh", "daily_max", "daily_std", "n_zero", "zero_unexplained",
    "n_missing", "n_events", "ratio_to_median", "longest_flat_run", "peer_ratio",
]
LOG1P_COLS = [
    "daily_kwh", "daily_max", "daily_std", "n_zero", "zero_unexplained",
    "n_missing", "n_events", "longest_flat_run",
]
EVENT_COLS = [M, "MASTER_EVENT_DESCRIPTION", "EVENT_CATEGORY", config.EVENT_TIME]
PF_COLS = EVENT_COLS

PROC = psutil.Process()
_PEAK_RSS = [0]


def _rss_mb() -> float:
    rss = PROC.memory_info().rss / 1e6
    _PEAK_RSS[0] = max(_PEAK_RSS[0], rss)
    return rss


def month_range(start_ym: str, end_ym: str) -> list[str]:
    y, m = map(int, start_ym.split("-"))
    ey, em = map(int, end_ym.split("-"))
    out = []
    while (y, m) <= (ey, em):
        out.append(f"{y:04d}-{m:02d}")
        m += 1
        if m == 13:
            y, m = y + 1, 1
    return out


def ym_bounds(ym: str) -> tuple[str, str]:
    y, m = map(int, ym.split("-"))
    start = f"{y:04d}-{m:02d}-01"
    if m == 12:
        end = f"{y + 1:04d}-01-01"
    else:
        end = f"{y:04d}-{m + 1:02d}-01"
    return start, end


def read_load_month(con: duckdb.DuckDBPyConnection, ym: str) -> pd.DataFrame:
    start, end = ym_bounds(ym)
    return con.execute(
        f"""
        SELECT {M}, {config.INTERVAL_END_TIME}, "{config.ENERGY_IMPORT}"
        FROM read_parquet(?)
        WHERE ({config.INTERVAL_END_TIME} - INTERVAL '15 minutes') >= ?::TIMESTAMP
          AND ({config.INTERVAL_END_TIME} - INTERVAL '15 minutes') <  ?::TIMESTAMP
        """,
        [str(config.PREPARED_DIR / "load_all.parquet"), start, end],
    ).df()


def read_event_tables(data_dir: Path) -> tuple[pd.DataFrame, pd.DataFrame]:
    """All train+val meter_events and meter_power_fail_events (4 cols each)."""
    base = data_dir / "statement_2"
    ev_files = sorted(base.glob("train/meter_events/*.parquet")) + sorted(
        base.glob("val/meter_events/*.parquet")
    )
    pf_files = sorted(base.glob("train/meter_power_fail_events/*.parquet")) + sorted(
        base.glob("val/meter_power_fail_events/*.parquet")
    )
    events = pd.concat(
        [pd.read_parquet(p, columns=EVENT_COLS) for p in ev_files], ignore_index=True
    )
    pfail = pd.concat(
        [pd.read_parquet(p, columns=PF_COLS) for p in pf_files], ignore_index=True
    )
    return events, pfail


def top_descriptions(events: pd.DataFrame, k: int = config.TOP_EVENT_DESCRIPTIONS) -> list[str]:
    vc = events["MASTER_EVENT_DESCRIPTION"].value_counts()
    return vc.head(k).index.tolist()


def compute_base_month(
    readings: pd.DataFrame,
    windows: pd.DataFrame,
    ev_day: pd.DataFrame,
    pf_day: pd.DataFrame,
) -> pd.DataFrame:
    return F.base_features_month(readings, windows, ev_day, pf_day)


def build_base_features(
    base_dir: Path,
    load_path: Path,
    events: pd.DataFrame,
    pfail: pd.DataFrame,
    yms: list[str],
    force: bool = False,
    readings_override: dict[str, pd.DataFrame] | None = None,
    events_override: dict[str, pd.DataFrame] | None = None,
) -> dict[str, Path]:
    """Compute (or reuse cached) per-month base feature parquet files."""
    base_dir.mkdir(parents=True, exist_ok=True)
    windows, _ = F.pair_power_fail_events(pfail)
    top_descs = top_descriptions(events)
    ev_day = F.event_day_counts(events, top_descs)
    pf_day = F.powerfail_day_counts(windows)

    con = duckdb.connect()
    paths = {}
    for ym in yms:
        out = base_dir / f"anom_base_{ym}.parquet"
        if out.exists() and not force:
            paths[ym] = out
            continue
        if readings_override and ym in readings_override:
            readings = readings_override[ym]
        else:
            readings = read_load_month(con, ym)
        ev_m = events_override.get(ym) if events_override else None
        ev_day_m = (
            F.event_day_counts(ev_m, top_descs) if ev_m is not None else ev_day
        )
        part = compute_base_month(readings, windows, ev_day_m, pf_day)
        part.to_parquet(out, index=False)
        paths[ym] = out
        del readings, part
        _rss_mb()
    return paths


def assemble_from_parts(paths: list[Path], segments: pd.DataFrame,
                        start: str, end: str) -> pd.DataFrame:
    base = pd.concat(
        [pd.read_parquet(p) for p in paths], ignore_index=True
    )
    return F.assemble_daily(base, segments, start, end)


def fit_forecast(daily_train: pd.DataFrame):
    """Median-fill + StandardScaler + IsolationForest fitted on train only."""
    medians = daily_train[IF_FEATURES].median(numeric_only=True)
    Xtr = daily_train[IF_FEATURES].fillna(medians)
    for c in LOG1P_COLS:
        Xtr[c] = np.log1p(Xtr[c])
    scaler = StandardScaler().fit(Xtr)
    Xtr_s = scaler.transform(Xtr)
    n = len(Xtr_s)
    sample = Xtr_s if n <= config.FOREST_SAMPLE_MAX else Xtr_s[
        np.random.default_rng(config.FOREST_RANDOM_STATE).choice(
            n, config.FOREST_SAMPLE_MAX, replace=False
        )
    ]
    model = IsolationForest(
        n_estimators=config.IF_N_ESTIMATORS,
        contamination=config.CONTAMINATION,
        random_state=config.FOREST_RANDOM_STATE,
        n_jobs=-1,
    ).fit(sample)
    return {"model": model, "scaler": scaler, "medians": medians}


def transform_if(daily: pd.DataFrame, pipe) -> np.ndarray:
    X = daily[IF_FEATURES].fillna(pipe["medians"]).copy()
    for c in LOG1P_COLS:
        X[c] = np.log1p(X[c])
    return pipe["scaler"].transform(X)


def score_all(daily: pd.DataFrame, pipe, chunk: int = 200_000) -> np.ndarray:
    """Anomaly score (higher = more unusual), chunks, 0-1 vs train CDF later."""
    scores = np.empty(len(daily), dtype="float64")
    for lo in range(0, len(daily), chunk):
        hi = min(lo + chunk, len(daily))
        X = transform_if(daily.iloc[lo:hi], pipe)
        scores[lo:hi] = -pipe["model"].score_samples(X)
    return scores


def top_deviant_feature(X_scaled: np.ndarray) -> list[str]:
    idx = np.argmax(np.abs(X_scaled), axis=1)
    return [IF_FEATURES[i] for i in idx]


def severity_and_reasons(
    flags: pd.DataFrame, score01: np.ndarray
) -> pd.DataFrame:
    n = len(flags)
    high_hit = score01 > config.SCORE_HIGH_PCT
    med_hit = score01 > config.SCORE_MED_PCT
    low_hit = score01 > config.SCORE_LOW_PCT
    fired = flags[R.RULE_COLUMNS].to_numpy()
    rule_arr = np.array(R.RULE_COLUMNS)
    for j, col in enumerate(R.RULE_COLUMNS):
        f = fired[:, j]
        if col in R.HIGH_RULES:
            high_hit |= f
        if col in R.MED_RULES:
            med_hit |= f
    rule_part = np.array([
        "|".join(rule_arr[row]) for row in fired
    ], dtype=object)
    forest_tok = np.select(
        [score01 > config.SCORE_HIGH_PCT, score01 > config.SCORE_MED_PCT,
         score01 > config.SCORE_LOW_PCT],
        ["FOREST_P99", "FOREST_P97", "FOREST_P90"], "",
    )
    reason_codes = np.array([
        "|".join(x for x in (a, b) if x) for a, b in zip(rule_part, forest_tok)
    ], dtype=object)
    sev = np.full(n, "NONE", dtype=object)
    sev[low_hit & ~med_hit & ~high_hit] = "LOW"
    sev[med_hit & ~high_hit] = "MEDIUM"
    sev[high_hit] = "HIGH"
    return pd.DataFrame({"reason_codes": reason_codes, "severity": sev})


def step1_aggregates(events, pfail, windows, counts, daily, load_meters):
    ev = events.copy()
    ev[config.EVENT_TIME] = pd.to_datetime(ev[config.EVENT_TIME])
    ev["month"] = ev[config.EVENT_TIME].dt.strftime("%Y-%m")
    ev_agg = {
        "rows": int(len(ev)),
        "date_min": str(ev[config.EVENT_TIME].min()),
        "date_max": str(ev[config.EVENT_TIME].max()),
        "n_descriptions": int(ev["MASTER_EVENT_DESCRIPTION"].nunique()),
        "categories": sorted(ev["EVENT_CATEGORY"].dropna().unique().tolist()),
        "top10_by_share": {
            str(k): round(float(v), 5)
            for k, v in (ev["MASTER_EVENT_DESCRIPTION"].value_counts(normalize=True).head(10)).items()
        },
        "share_of_load_meters_present": round(
            float(ev[M].nunique() / max(len(load_meters), 1)), 5
        ),
        "rows_by_month": {k: int(v) for k, v in ev.groupby("month").size().items()},
    }
    pf = pfail.copy()
    pf[config.EVENT_TIME] = pd.to_datetime(pf[config.EVENT_TIME])
    pf_agg = {
        "rows": int(len(pf)),
        "date_min": str(pf[config.EVENT_TIME].min()),
        "date_max": str(pf[config.EVENT_TIME].max()),
        "share_of_load_meters_present": round(
            float(pf[M].nunique() / max(len(load_meters), 1)), 5
        ),
    }
    n_ev = daily["n_events"]
    ev_pm = {
        "median": float(n_ev.median()),
        "p95": float(n_ev.quantile(0.95)),
        "p99": float(n_ev.quantile(0.99)),
        "mean": float(n_ev.mean()),
    }
    durs = windows["dur_h"] if not windows.empty else pd.Series(dtype=float)
    outage = {
        **counts,
        "window_hours_median": float(durs.median()) if len(durs) else None,
        "window_hours_p95": float(durs.quantile(0.95)) if len(durs) else None,
        "window_hours_max": float(durs.max()) if len(durs) else None,
    }
    return {"meter_events": ev_agg, "power_fail_events": pf_agg,
            "events_per_meter_day": ev_pm, "power_fail_windows": outage}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data-dir", default=str(config.DATA_DIR))
    ap.add_argument("--base-dir", default=str(config.FEATURES_DIR / "anom_base"))
    ap.add_argument("--daily", default=str(config.FEATURES_DIR / "anom_daily.parquet"))
    ap.add_argument("--flags", default=str(config.FEATURES_DIR / "anomaly_flags.parquet"))
    ap.add_argument("--model", default=str(config.MODELS_DIR / "anomaly.joblib"))
    ap.add_argument("--segments", default=str(config.FEATURES_DIR / "segments_train.parquet"))
    ap.add_argument("--report", default=str(config.REPORTS_DIR / "anomaly_results.json"))
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    t0 = time.time()
    data_dir = Path(args.data_dir)
    base_dir = Path(args.base_dir)
    report_path = Path(args.report)
    report_path.parent.mkdir(parents=True, exist_ok=True)

    # ---------- Step 1: event + outage checks ----------
    events, pfail = read_event_tables(data_dir)
    windows, pf_counts = F.pair_power_fail_events(pfail)
    top_descs = top_descriptions(events)

    # ---------- Step 2: daily features ----------
    yms = month_range("2025-09", "2026-09")
    parts = build_base_features(
        base_dir, config.PREPARED_DIR / "load_all.parquet",
        events, pfail, yms, force=args.force,
    )
    segments = pd.read_parquet(args.segments)
    daily = assemble_from_parts(
        [parts[ym] for ym in yms], segments,
        config.TRAIN_START, config.VAL_END_EXCLUSIVE,
    )
    daily.to_parquet(args.daily, index=False)
    _rss_mb()

    # ---------- Step 3: rules ----------
    train_mask = daily[DAY] < pd.Timestamp(config.VAL_START)
    val_mask = (daily[DAY] >= pd.Timestamp(config.VAL_START)) & (
        daily[DAY] < pd.Timestamp(config.VAL_END_EXCLUSIVE)
    )
    daily_tr = daily[train_mask]
    p99_burst = float(daily_tr["n_events"].quantile(config.EVENT_BURST_PERCENTILE / 100.0))
    burst_min = config.EVENT_BURST_MIN_EVENTS if config.EVENT_BURST_MIN_EVENTS is not None else p99_burst
    config.EVENT_BURST_MIN_EVENTS = burst_min
    flags = R.apply_rules(daily, burst_min)
    flags.index = daily.index

    rule_shares = {}
    for period_name, mask in [("train", train_mask), ("validation", val_mask)]:
        sub = flags[mask]
        rule_shares[period_name] = {
            c: round(float(sub[c].mean()), 5) for c in R.RULE_COLUMNS
        }
        rule_shares[period_name]["any_rule"] = round(
            float(sub.any(axis=1).mean()), 5
        )

    # ---------- Step 4: Isolation Forest ----------
    pipe = fit_forecast(daily_tr)
    raw_scores = score_all(daily, pipe)
    tr_scores = raw_scores[train_mask.to_numpy()]
    tr_sorted = np.sort(tr_scores)
    score01 = np.searchsorted(tr_sorted, raw_scores, side="right") / len(tr_sorted)

    sev_df = severity_and_reasons(flags, score01)
    Xall = transform_if(daily, pipe)
    top_feat = top_deviant_feature(Xall)

    flag_df = pd.DataFrame({
        M: daily[M].to_numpy(),
        DAY: daily[DAY].dt.strftime("%Y-%m-%d").to_numpy(),
        "severity": sev_df["severity"].to_numpy(),
        "reason_codes": sev_df["reason_codes"].to_numpy(),
        "top_feature": top_feat,
        "score_01": np.round(score01, 5),
    })
    for c in R.RULE_COLUMNS:
        flag_df[c] = flags[c].to_numpy()
    flag_df.to_parquet(args.flags, index=False)

    model = {
        "if_model": pipe["model"],
        "scaler": pipe["scaler"],
        "medians": pipe["medians"],
        "if_features": IF_FEATURES,
        "log1p_cols": LOG1P_COLS,
        "train_scores_sorted": tr_sorted,
        "event_burst_min": burst_min,
        "config": {
            "FLAT_RUN_MIN": config.FLAT_RUN_MIN,
            "ZERO_RUN_MIN": config.ZERO_RUN_MIN,
            "MISSING_SHARE_MIN": config.MISSING_SHARE_MIN,
            "JUMP_RATIO_MIN": config.JUMP_RATIO_MIN,
            "DROP_RATIO_MAX": config.DROP_RATIO_MAX,
            "MIN_HISTORY_DAYS": config.MIN_HISTORY_DAYS,
            "HEALTH_HIGH_SHARE": config.HEALTH_HIGH_SHARE,
            "MAX_OUTAGE_HOURS": config.MAX_OUTAGE_HOURS,
            "GRACE_MINUTES": config.GRACE_MINUTES,
        },
    }
    Path(args.model).parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, args.model)

    # ---------- Step 1 aggregates (needs daily for events/meter-day) ----------
    load_meters = daily[M].unique().tolist()
    step1 = step1_aggregates(events, pfail, windows, pf_counts, daily, load_meters)

    sev_share = {
        period: {
            s: round(float((flag_df.loc[mask, "severity"] == s).mean()), 5)
            for s in ["HIGH", "MEDIUM", "LOW", "NONE"]
        }
        for period, mask in [("train", train_mask), ("validation", val_mask)]
    }

    elapsed = time.time() - t0
    report = {
        "purpose": "flag meters/days that look unusual -> needs investigation",
        "wording": "needs investigation only; no theft/tampering/fraud claims; event meanings unconfirmed",
        "step1": step1,
        "step3_rules": {
            "thresholds": {
                "FLAT_RUN_MIN": config.FLAT_RUN_MIN,
                "ZERO_RUN_MIN": config.ZERO_RUN_MIN,
                "MISSING_SHARE_MIN": config.MISSING_SHARE_MIN,
                "JUMP_RATIO_MIN": config.JUMP_RATIO_MIN,
                "DROP_RATIO_MAX": config.DROP_RATIO_MAX,
                "MIN_HISTORY_DAYS": config.MIN_HISTORY_DAYS,
                "EVENT_BURST_MIN_EVENTS": burst_min,
                "EVENT_BURST_PERCENTILE": config.EVENT_BURST_PERCENTILE,
            },
            "flag_share_of_meter_days": rule_shares,
        },
        "step4_forest": {
            "n_train_rows": int(len(daily_tr)),
            "n_all_rows": int(len(daily)),
            "features": IF_FEATURES,
            "log1p_cols": LOG1P_COLS,
            "severity_share_of_meter_days": sev_share,
        },
        "timing": {"seconds": round(elapsed, 1), "peak_rss_mb": round(_PEAK_RSS[0], 1)},
        "n_meter_days": int(len(daily)),
        "n_meters": int(daily[M].nunique()),
    }
    report_path.write_text(json.dumps(report, indent=2, default=str), encoding="utf-8")
    print(json.dumps({"done": True, "seconds": round(elapsed, 1),
                      "peak_rss_mb": round(_PEAK_RSS[0], 1),
                      "meter_days": len(daily), "meters": daily[M].nunique()}, indent=2))


if __name__ == "__main__":
    main()
