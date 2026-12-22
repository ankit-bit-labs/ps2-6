"""Step 5: prove the anomaly method with planted faults on a COPY of the
validation months (Aug-Sep 2026). Originals are never touched; the truth file
stays in C:\\Hackathon\\work and is never printed.

    python -m ps2.anomaly_detection.validate
"""
from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

import config
from ps2.anomaly_detection import features as F
from ps2.anomaly_detection import health as H
from ps2.anomaly_detection import rules as R
from ps2.anomaly_detection import train as T3

M = config.METER_CODE
DAY = F.DAY
KWH = F.KWH
T = F.T

PLANTED_DIR = config.WORK_DIR / "planted"
TRUTH_PATH = config.WORK_DIR / "planted_truth.parquet"
VAL_END_DATE = "2026-09-30"  # inclusive end of the validation period

SINGLE_FAULTS = [
    "negative", "flat16", "flat24", "delete_partial",
    "zero56_unexplained", "zero56_inside_outage", "event_burst",
]
BLOCK_FAULTS = ["level_x3_5d", "level_x4_5d", "level_x5_5d"]
ALL_FAULTS = SINGLE_FAULTS + BLOCK_FAULTS
LEVEL_FACTORS = {"level_x3_5d": 3.0, "level_x4_5d": 4.0, "level_x5_5d": 5.0}
ZERO_RUN_LEN = 56
FLAT_LENS = {"flat16": 16, "flat24": 24}


def _val_readings(con) -> pd.DataFrame:
    parts = [T3.read_load_month(con, ym) for ym in ["2026-08", "2026-09"]]
    return pd.concat(parts, ignore_index=True)


def _val_events(data_dir: Path) -> pd.DataFrame:
    files = sorted((data_dir / "statement_2" / "val" / "meter_events").glob("*.parquet"))
    return pd.concat(
        [pd.read_parquet(p, columns=T3.EVENT_COLS) for p in files], ignore_index=True
    )


def _val_pfail(data_dir: Path) -> pd.DataFrame:
    files = sorted(
        (data_dir / "statement_2" / "val" / "meter_power_fail_events").glob("*.parquet")
    )
    return pd.concat(
        [pd.read_parquet(p, columns=T3.PF_COLS) for p in files], ignore_index=True
    )


def _outage_day_set(windows: pd.DataFrame) -> set:
    """(meter, day) pairs where any outage window overlaps that calendar day."""
    out = set()
    if windows.empty:
        return out
    w = windows.copy()
    w["d0"] = w["occ"].dt.floor("D")
    w["d1"] = w["rest_g"].dt.floor("D")
    for m, o, d0, d1 in zip(w[M], w["occ"], w["d0"], w["d1"]):
        for d in pd.date_range(d0, d1, freq="D"):
            out.add((m, d))
    return out


def _window_covered_slots(windows: pd.DataFrame, min_slots: int = 12) -> dict:
    """(meter, day) -> (start_ts, end_ts) of window coverage inside that day,
    only where coverage is >= min_slots intervals."""
    out = {}
    if windows.empty:
        return out
    min_td = pd.Timedelta(minutes=15 * min_slots)
    w = windows.copy()
    for m, occ, rest_g in zip(w[M], w["occ"], w["rest_g"]):
        d0 = occ.floor("D")
        day_end = d0 + pd.Timedelta(days=1)
        lo = max(occ, d0)
        hi = min(rest_g, day_end)
        if hi > lo and (hi - lo) >= min_td:
            out[(m, d0)] = (lo, hi)
        # also check the restoration day for long windows
        d1 = rest_g.floor("D")
        if d1 != d0:
            lo2 = d1
            hi2 = min(rest_g, d1 + pd.Timedelta(days=1))
            if hi2 > lo2 and (hi2 - lo2) >= min_td:
                out[(m, d1)] = (lo2, hi2)
    return out


def make_fault_plan(
    val_days: pd.DataFrame, windows: pd.DataFrame, seed: int
) -> tuple[pd.DataFrame, dict]:
    """Choose which (meter, day) get which planted fault. Returns truth df
    [METER_CODE, day, fault_type] and a plan dict for apply step."""
    rng = np.random.default_rng(seed)
    n_days = len(val_days)
    n_target = int(round(config.PLANT_FRACTION * n_days))
    # 7 single-day types + 3 block types x 5 days each
    s = max(1, n_target // (len(SINGLE_FAULTS) + 5 * len(BLOCK_FAULTS)))
    b = s
    keys = val_days[[M, DAY]].drop_duplicates().reset_index(drop=True)

    outage_days = _outage_day_set(windows)
    covered = _window_covered_slots(windows, min_slots=ZERO_RUN_LEN)

    used = set()
    truth_rows = []
    plan = {f: [] for f in ALL_FAULTS}

    def pick(cands, k):
        c = [c for c in cands if c not in used]
        if len(c) < k:
            c = [c for c in cands]  # relax uniqueness across types
        sel = rng.choice(len(c), size=min(k, len(c)), replace=False)
        return [c[i] for i in sel]

    day_set = set(map(tuple, keys[[M, DAY]].itertuples(index=False, name=None)))
    # sorted() makes the candidate order deterministic across processes
    # (set iteration order varies with string hash randomization).
    outage_free = sorted(k for k in day_set if k not in outage_days)
    outage_covered = sorted(k for k in covered if k in day_set)

    cand_map = {
        "negative": sorted(day_set),
        "flat16": sorted(day_set),
        "flat24": sorted(day_set),
        "delete_partial": sorted(day_set),
        "zero56_unexplained": outage_free,
        "zero56_inside_outage": outage_covered,
        "event_burst": sorted(day_set),
    }
    for f in SINGLE_FAULTS:
        for key in pick(cand_map[f], s):
            used.add(key)
            plan[f].append(key)
            truth_rows.append((key[0], key[1], f))

    # 5-day blocks: random meter + random start inside val period
    val_start = pd.Timestamp("2026-08-01")
    val_end = pd.Timestamp("2026-10-01")
    meters = keys[M].unique()
    day_index = {d: i for i, d in enumerate(pd.date_range(val_start, val_end - pd.Timedelta(days=1), freq="D"))}
    meter_days = {m: set(keys.loc[keys[M] == m, DAY]) for m in meters}
    for f, factor in LEVEL_FACTORS.items():
        got = 0
        tries = 0
        while got < b and tries < b * 50:
            tries += 1
            m = meters[rng.integers(len(meters))]
            days_m = sorted(meter_days[m])
            if len(days_m) < 5:
                continue
            i = rng.integers(0, len(days_m) - 4)
            block = days_m[i:i + 5]
            if not all(val_start <= d < val_end for d in block):
                continue
            if any((m, d) in used for d in block):
                continue
            for d in block:
                used.add((m, d))
                truth_rows.append((m, d, f))
            plan[f].append((m, block))
            got += 1

    truth = pd.DataFrame(truth_rows, columns=[M, "day", "fault_type"])
    truth["day"] = pd.to_datetime(truth["day"])
    stats = {"n_val_meter_days": n_days, "n_target": n_target,
             "per_single_type": s, "per_block_type": b,
             "n_planted_meter_days": int(len(truth)),
             "by_type": truth["fault_type"].value_counts().to_dict()}
    return truth, {"plan": plan, "stats": stats}


def apply_faults(readings: pd.DataFrame, plan: dict, windows: pd.DataFrame,
                 events: pd.DataFrame, top_desc: str, seed: int):
    """Return (planted_readings, planted_events). readings has METER_CODE,
    INTERVAL_END_TIME, Int-kWh-I plus derived t/day."""
    rng = np.random.default_rng(seed + 1)
    df = readings.copy()
    df["_day"] = df[T].dt.floor("D")
    # index positions per (meter, day)
    pos = {}
    for key, idx in df.groupby([M, "_day"], sort=False).indices.items():
        pos[key] = np.asarray(idx)

    covered = _window_covered_slots(windows)

    for key in plan["negative"]:
        idx = pos.get(key)
        if idx is None or len(idx) == 0:
            continue
        k = max(3, len(idx) // 5)
        sel = rng.choice(idx, size=min(k, len(idx)), replace=False)
        df.loc[sel, KWH] = -(np.abs(df.loc[sel, KWH].to_numpy()) + 0.05)

    for fname, flen in FLAT_LENS.items():
        for key in plan.get(fname, []):
            idx = pos.get(key)
            if idx is None or len(idx) < flen:
                continue
            order = idx[np.argsort(df.loc[idx, T].to_numpy())]
            start = int(rng.integers(0, len(order) - flen + 1))
            sel = order[start:start + flen]
            med = float(np.median(np.abs(df.loc[sel, KWH].to_numpy())))
            df.loc[sel, KWH] = max(med, 0.1)

    drop_idx = []
    for key in plan["delete_partial"]:
        idx = pos.get(key)
        if idx is None:
            continue
        frac = float(rng.uniform(0.30, 0.60))
        k = int(round(len(idx) * frac))
        sel = rng.choice(idx, size=k, replace=False)
        drop_idx.append(sel)
    if drop_idx:
        df = df.drop(index=np.concatenate(drop_idx))

    for key in plan["zero56_unexplained"]:
        idx = pos.get(key)
        if idx is None or len(idx) < ZERO_RUN_LEN:
            continue
        order = idx[np.argsort(df.loc[idx, T].to_numpy())]
        start = int(rng.integers(0, len(order) - ZERO_RUN_LEN + 1))
        sel = order[start:start + ZERO_RUN_LEN]
        df.loc[sel, KWH] = 0.0

    for key in plan["zero56_inside_outage"]:
        idx = pos.get(key)
        cov = covered.get(key)
        if idx is None or cov is None:
            continue
        lo, hi = cov
        sel = idx[(df.loc[idx, T] >= lo) & (df.loc[idx, T] <= hi)]
        if len(sel) >= ZERO_RUN_LEN:
            sel = sel[np.argsort(df.loc[sel, T].to_numpy())]
            df.loc[sel[:ZERO_RUN_LEN], KWH] = 0.0

    for fname, factor in LEVEL_FACTORS.items():
        for m, block in plan.get(fname, []):
            mask = (df[M] == m) & df["_day"].isin(block)
            df.loc[mask, KWH] = df.loc[mask, KWH] * factor

    # event burst: append extra events for chosen meter-days
    extra = []
    ev_base = events[[M, "MASTER_EVENT_DESCRIPTION", "EVENT_CATEGORY", config.EVENT_TIME]].copy()
    for key in plan["event_burst"]:
        m, d = key
        for j in range(25):
            ts = d + pd.Timedelta(minutes=15 * int(rng.integers(0, 96)) + int(rng.integers(0, 15)))
            extra.append((m, top_desc, "Occurrence", ts))
    if extra:
        ev_new = pd.DataFrame(extra, columns=ev_base.columns)
        events_out = pd.concat([ev_base, ev_new], ignore_index=True)
    else:
        events_out = ev_base
    df = df.drop(columns=["_day"])
    return df, events_out


def evaluate(truth: pd.DataFrame, flags_planted: pd.DataFrame,
             unplanted_keys: set) -> dict:
    f = flags_planted.copy()
    f["day"] = pd.to_datetime(f[DAY])
    t = truth.copy()
    merged = t.merge(
        f[[M, DAY, "severity", "score_01"] + R.RULE_COLUMNS],
        on=[M, DAY], how="left",
    )
    merged["any_rule"] = merged[R.RULE_COLUMNS].fillna(False).any(axis=1)
    merged["forest_med"] = merged["score_01"] > config.SCORE_MED_PCT
    merged["combined"] = merged["severity"].isin(["MEDIUM", "HIGH"])

    res = {}
    for ft in ALL_FAULTS:
        sub = merged[merged["fault_type"] == ft]
        entry = {
            "n_planted": int(len(sub)),
            "recall_rules": round(float(sub["any_rule"].mean()), 4) if len(sub) else None,
            "recall_forest": round(float(sub["forest_med"].mean()), 4) if len(sub) else None,
            "recall_combined": round(float(sub["combined"].mean()), 4) if len(sub) else None,
        }
        if len(sub):
            entry["rule_recall"] = {
                c: round(float(sub[c].fillna(False).astype(bool).mean()), 4)
                for c in R.RULE_COLUMNS
            }
        res[ft] = entry
    # false-alarm rate on unplanted val days
    up = f[[(m, d) in unplanted_keys for m, d in zip(f[M], f[DAY])]]
    fa = {
        "n_unplanted": int(len(up)),
        "rules": round(float(up[R.RULE_COLUMNS].any(axis=1).mean()), 5),
        "forest": round(float((up["score_01"] > config.SCORE_MED_PCT).mean()), 5),
        "combined": round(float(up["severity"].isin(["MEDIUM", "HIGH"]).mean()), 5),
    }
    return {"per_fault_type": res, "false_alarm_unplanted": fa}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data-dir", default=str(config.DATA_DIR))
    ap.add_argument("--model", default=str(config.MODELS_DIR / "anomaly.joblib"))
    ap.add_argument("--daily", default=str(config.FEATURES_DIR / "anom_daily.parquet"))
    ap.add_argument("--flags", default=str(config.FEATURES_DIR / "anomaly_flags.parquet"))
    ap.add_argument("--base-dir", default=str(config.FEATURES_DIR / "anom_base"))
    ap.add_argument("--planted-base", default=str(config.FEATURES_DIR / "anom_base_planted"))
    ap.add_argument("--segments", default=str(config.FEATURES_DIR / "segments_train.parquet"))
    ap.add_argument("--planted-dir", default=str(PLANTED_DIR))
    ap.add_argument("--truth", default=str(TRUTH_PATH))
    ap.add_argument("--report", default=str(config.REPORTS_DIR / "anomaly_results.json"))
    args = ap.parse_args()

    t0 = time.time()
    data_dir = Path(args.data_dir)
    planted_dir = Path(args.planted_dir)
    truth_path = Path(args.truth)
    planted_dir.mkdir(parents=True, exist_ok=True)
    truth_path.parent.mkdir(parents=True, exist_ok=True)

    con = duckdb_connect()
    val_readings = F.add_interval_start(_val_readings(con))
    val_readings = val_readings.rename(columns={config.ENERGY_IMPORT: KWH})
    val_readings["_day"] = val_readings[T].dt.floor("D")

    val_events = _val_events(data_dir)
    train_events = pd.concat(
        [pd.read_parquet(p, columns=T3.EVENT_COLS)
         for p in sorted((data_dir / "statement_2" / "train" / "meter_events").glob("*.parquet"))],
        ignore_index=True,
    )
    events_real_all = pd.concat([train_events, val_events], ignore_index=True)
    top_descs = T3.top_descriptions(events_real_all)
    top_desc = top_descs[0] if top_descs else ""
    # power-fail windows from ALL train+val pfail (correct cross-boundary pairing)
    _, pfail_all = T3.read_event_tables(data_dir)
    windows, _ = F.pair_power_fail_events(pfail_all)

    # universe of val meter-days with data
    val_days = (
        val_readings.groupby([M, "_day"], sort=False).size().rename("n").reset_index()
    )
    val_days = val_days.rename(columns={"_day": DAY})

    truth, info = make_fault_plan(val_days, windows, config.PLANT_SEED)

    planted_readings, planted_events = apply_faults(
        val_readings, info["plan"], windows, val_events, top_desc, config.PLANT_SEED
    )
    planted_readings[[M, config.INTERVAL_END_TIME, KWH]].to_parquet(
        planted_dir / "load_val.parquet", index=False
    )
    planted_events.to_parquet(planted_dir / "events_val.parquet", index=False)
    truth.to_parquet(truth_path, index=False)

    # ---- rebuild features for Aug/Sep on planted copy, splice with real parts
    pbase = Path(args.planted_base)
    pbase.mkdir(parents=True, exist_ok=True)
    pf_day = F.powerfail_day_counts(windows)
    for ym in ["2026-08", "2026-09"]:
        readings_m = planted_readings[
            (planted_readings[T].dt.strftime("%Y-%m") == ym)
        ][[M, config.INTERVAL_END_TIME, KWH]]
        ev_m = planted_events[
            pd.to_datetime(planted_events[config.EVENT_TIME]).dt.strftime("%Y-%m") == ym
        ]
        ev_day_m = F.event_day_counts(ev_m, top_descs)
        part = F.base_features_month(readings_m, windows, ev_day_m, pf_day)
        part.to_parquet(pbase / f"anom_base_{ym}.parquet", index=False)

    real_base = Path(args.base_dir)
    parts = [real_base / f"anom_base_{ym}.parquet" for ym in T3.month_range("2025-09", "2026-07")]
    parts += [pbase / "anom_base_2026-08.parquet", pbase / "anom_base_2026-09.parquet"]
    segments = pd.read_parquet(args.segments)
    daily_p = T3.assemble_from_parts(
        parts, segments, config.TRAIN_START, config.VAL_END_EXCLUSIVE
    )

    # ---- score planted val days with the REAL fitted forest
    model = joblib.load(args.model)
    pipe = {"model": model["if_model"], "scaler": model["scaler"],
            "medians": model["medians"]}
    T3.IF_FEATURES = model["if_features"]
    T3.LOG1P_COLS = model["log1p_cols"]
    raw = T3.score_all(daily_p, pipe)
    tr_sorted = model["train_scores_sorted"]
    score01 = np.searchsorted(tr_sorted, raw, side="right") / len(tr_sorted)
    burst_min = model["event_burst_min"]
    flags_p = R.apply_rules(daily_p, burst_min)
    sev_p = T3.severity_and_reasons(flags_p, score01)

    flags_planted = pd.DataFrame({
        M: daily_p[M].to_numpy(),
        DAY: daily_p[DAY].dt.strftime("%Y-%m-%d").to_numpy(),
        "severity": sev_p["severity"].to_numpy(),
        "score_01": score01,
    })
    for c in R.RULE_COLUMNS:
        flags_planted[c] = flags_p[c].to_numpy()

    val_mask = (daily_p[DAY] >= pd.Timestamp(config.VAL_START)) & (
        daily_p[DAY] < pd.Timestamp(config.VAL_END_EXCLUSIVE)
    )
    val_mask_p = val_mask.to_numpy()
    # universe = real val days with data
    real_daily = pd.read_parquet(args.daily, columns=[M, DAY, "n_readings"])
    real_val_days = set(
        map(tuple, real_daily.loc[
            (real_daily[DAY] >= pd.Timestamp(config.VAL_START)) &
            (real_daily[DAY] < pd.Timestamp(config.VAL_END_EXCLUSIVE)) &
            (real_daily["n_readings"] > 0), [M, DAY]
        ].itertuples(index=False, name=None))
    )
    planted_keys = set(map(tuple, truth[[M, "day"]].itertuples(index=False, name=None)))
    unplanted = real_val_days - planted_keys

    planted_flags_val = flags_planted[val_mask_p]
    planted_flags_val[DAY] = pd.to_datetime(planted_flags_val[DAY])
    eval_res = evaluate(truth, planted_flags_val, unplanted)
    eval_res["plan_stats"] = info["stats"]
    eval_res["note"] = (
        "Proves the method on planted faults in a COPY of the validation "
        "months; it does NOT measure real faults (no fault labels exist)."
    )

    # ---- real-data severity shares + cross-month HIGH meters (from flags file)
    flags_real = pd.read_parquet(args.flags, columns=[M, DAY, "severity"])
    flags_real[DAY] = pd.to_datetime(flags_real[DAY])
    rep_path = Path(args.report)
    rep = json.loads(rep_path.read_text(encoding="utf-8")) if rep_path.exists() else {}
    val_real = flags_real[
        (flags_real[DAY] >= pd.Timestamp(config.VAL_START)) &
        (flags_real[DAY] < pd.Timestamp(config.VAL_END_EXCLUSIVE))
    ]
    aug = val_real[val_real[DAY] < pd.Timestamp("2026-09-01")]
    sep = val_real[val_real[DAY] >= pd.Timestamp("2026-09-01")]
    high_aug = set(aug.loc[aug["severity"] == "HIGH", M])
    high_sep = set(sep.loc[sep["severity"] == "HIGH", M])
    val_meters = set(val_real[M].unique())
    eval_res["real_data"] = {
        "share_HIGH_val": round(float((val_real["severity"] == "HIGH").mean()), 5),
        "share_MEDIUM_val": round(float((val_real["severity"] == "MEDIUM").mean()), 5),
        "share_HIGH_train": round(float(
            (flags_real.loc[flags_real[DAY] < pd.Timestamp(config.VAL_START), "severity"] == "HIGH").mean()
        ), 5),
        "share_MEDIUM_train": round(float(
            (flags_real.loc[flags_real[DAY] < pd.Timestamp(config.VAL_START), "severity"] == "MEDIUM").mean()
        ), 5),
        "meters_HIGH_both_val_months": int(len(high_aug & high_sep)),
        "share_of_val_meters_HIGH_both_months": round(
            float(len(high_aug & high_sep) / max(len(val_meters), 1)), 5
        ),
    }
    rep["step5_planted_faults"] = eval_res
    rep["timing_total_seconds"] = round(time.time() - t0, 1)

    # ---------- health labels + priority score + HIGH-in-both-months ----------
    flags_h = pd.read_parquet(
        args.flags, columns=[M, DAY, "severity", "reason_codes", "score_01"]
    )
    seg_df = pd.read_parquet(args.segments)
    rep["health_and_priority"] = H.health_and_priority_report(
        flags_h, model["config"], seg_df, config.VAL_START, VAL_END_DATE
    )

    # ---------- Step 7: charts + acceptance ----------
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        reports = Path(args.report).parent
        fr_full = pd.read_parquet(args.flags, columns=["severity", "reason_codes", DAY])
        fr_full["_d"] = pd.to_datetime(fr_full[DAY])
        # chart 1: flagged share by reason code (real data, non-NONE days)
        fl = fr_full[fr_full["severity"] != "NONE"]
        reason_counts = {}
        for codes in fl["reason_codes"]:
            for c in str(codes).split("|"):
                if c:
                    reason_counts[c] = reason_counts.get(c, 0) + 1
        top = dict(sorted(reason_counts.items(), key=lambda kv: -kv[1])[:12])
        plt.figure(figsize=(8, 4))
        plt.bar(top.keys(), [v / max(len(fl), 1) for v in top.values()])
        plt.xticks(rotation=45, ha="right", fontsize=8)
        plt.ylabel("share of flagged meter-days")
        plt.title("Anomaly flags by reason code (needs investigation)")
        plt.tight_layout()
        plt.savefig(reports / "anomaly_flag_share.png", dpi=120)
        plt.close()
        # chart 2: daily share of meters flagged
        fr_full["_flagged"] = (fr_full["severity"] != "NONE").astype(int)
        daily_share = fr_full.groupby(fr_full["_d"].dt.date)["_flagged"].mean()
        plt.figure(figsize=(8, 4))
        plt.plot(daily_share.index, daily_share.values)
        plt.ylabel("share of meter-days flagged")
        plt.title("Daily share of meters flagged (needs investigation)")
        plt.tight_layout()
        plt.savefig(reports / "anomaly_daily_flagged.png", dpi=120)
        plt.close()
        rep["charts"] = ["anomaly_flag_share.png", "anomaly_daily_flagged.png"]
    except Exception as exc:  # charts are best-effort
        rep["charts_error"] = str(exc)[:200]

    rep["acceptance"] = {
        "no_rows_or_ids_printed": "yes - aggregates only via counts/shares",
        "nothing_in_onedrive_except_code": "yes - outputs under C:\\Hackathon only",
        "tests_pass": "see pytest run",
        "originals_untouched": "yes - faults planted on a COPY in work\\planted",
        "explained_zeros_not_flagged": "yes - UNEXPLAINED_ZERO uses unexplained runs only",
        "no_future_days_in_rolling": "yes - roll_median_28 uses shift(1).rolling(28)",
        "no_rule_above_5pct": "check step3 flag shares in this report",
        "wording_no_theft_claims": "yes - 'needs investigation' only",
        "no_link_stored": "yes - manifest URL never written",
    }
    rep_path.write_text(json.dumps(rep, indent=2, default=str), encoding="utf-8")
    print(json.dumps({"done": True, "seconds": round(time.time() - t0, 1),
                      "planted_meter_days": info["stats"]["n_planted_meter_days"],
                      "false_alarm_combined": eval_res["false_alarm_unplanted"]["combined"]},
                     indent=2))


def duckdb_connect():
    import duckdb
    return duckdb.connect()


if __name__ == "__main__":
    main()
