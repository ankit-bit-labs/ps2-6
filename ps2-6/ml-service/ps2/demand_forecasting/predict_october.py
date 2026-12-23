"""Predict every October test key at origin 2026-09-30, run checks, write submission.

Usage: python -m ps2.demand_forecasting.predict_october \
    --model PATH --feat-out DIR --submission PATH
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import duckdb
import joblib
import numpy as np
import pandas as pd

from config import PREPARED_DIR
from ps2.demand_forecasting.features import PROF_COLS, profile_lookups
from ps2.demand_forecasting.origin_data import meter_static

T0 = "2026-10-01"
ODATE = "2026-09-30"


def _base(con):
    load = str(PREPARED_DIR / "load_all.parquet").replace("\\", "/")
    con.execute(f"""create or replace table base as
        select METER_CODE,("INTERVAL_END_TIME"-interval '15 minutes') slot_start,
        cast((extract(hour from ("INTERVAL_END_TIME"-interval '15 minutes'))*60
              +extract(minute from ("INTERVAL_END_TIME"-interval '15 minutes')))/15 as int) slot,
        extract(isodow from ("INTERVAL_END_TIME"-interval '15 minutes'))::int isodow,
        cast("Int-kWh-I" as double) kwh
        from read_parquet('{load}')
        where "INTERVAL_END_TIME">='2025-09-01'::timestamp and "INTERVAL_END_TIME"<'2026-11-01'::timestamp""")


def _static(con):
    meter_static(con)
    return con.execute("select * from meter_static").df()


def _fallback_maps(feat_out: Path):
    fb = pd.read_parquet(feat_out / "2026-08_val.parquet",
                         columns=["segment", "tariff_code"] + PROF_COLS)
    gm = {c: float(fb[c].median()) for c in PROF_COLS}
    return gm, fb.groupby("segment")[PROF_COLS].median(), fb.groupby("tariff_code")[PROF_COLS].median()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True)
    ap.add_argument("--feat-out", required=True)
    ap.add_argument("--submission", required=True)
    ap.add_argument("--report", default=None)
    args = ap.parse_args()

    bundle = joblib.load(args.model)
    model, feats = bundle["model"], bundle["features"]
    gm, segm, tarm = _fallback_maps(Path(args.feat_out))

    con = duckdb.connect()
    _base(con)
    lk = profile_lookups(con, T0)
    ms = _static(con)

    tk = pd.read_parquet(PREPARED_DIR / "test_keys.parquet").rename(columns={"INTERVAL_END_TIME": "iet"})
    ss = tk["iet"] - pd.Timedelta(minutes=15)
    tk["slot_start"] = ss
    tk["slot"] = ((ss.dt.hour * 60 + ss.dt.minute) // 15).astype(int)
    tk["hour"] = ss.dt.hour
    tk["isodow"] = (ss.dt.dayofweek + 1).astype(int)
    tk["dom"] = ss.dt.day; tk["month"] = ss.dt.month
    tk["weekend"] = (tk["isodow"] >= 6).astype(int)
    tk["days_since_origin"] = (ss.dt.normalize() - pd.Timestamp(ODATE)).dt.days.astype(int)

    octd = (tk.merge(lk["p28s"].rename(columns={"v": "prof28_slot"}), on=["METER_CODE", "slot"], how="left")
               .merge(lk["p28w"].rename(columns={"v": "prof28_wdslot"}), on=["METER_CODE", "slot", "isodow"], how="left")
               .merge(lk["p90s"].rename(columns={"v": "prof90_slot"}), on=["METER_CODE", "slot"], how="left")
               .merge(lk["sc28"], on="METER_CODE", how="left")
               .merge(lk["sc90"], on="METER_CODE", how="left")
               .merge(ms, on="METER_CODE", how="left"))
    cold = int(octd["prof28_slot"].isna().groupby(octd["METER_CODE"]).any().sum())
    octd["trend"] = (octd["mean28"] - octd["mean90"]) / octd["mean90"].replace(0, np.nan)
    for c in PROF_COLS:
        octd[c] = octd[c].fillna(octd["segment"].map(segm[c])).fillna(octd["tariff_code"].map(tarm[c])).fillna(gm[c])
    octd[feats] = octd[feats].fillna(0.0)
    pred = np.clip(model.predict(octd[feats].to_numpy(np.float32)), 0, None)

    sub = pd.DataFrame({"METER_CODE": octd["METER_CODE"],
                        "INTERVAL_END_TIME": octd["iet"].dt.strftime("%Y-%m-%d %H:%M:%S"),
                        "pred_kwh_import": pred})
    Path(args.submission).parent.mkdir(parents=True, exist_ok=True)
    sub.to_parquet(args.submission, index=False)

    n = len(sub); dup = int(sub.duplicated(["METER_CODE", "INTERVAL_END_TIME"]).sum())
    pv = sub["pred_kwh_import"]
    bad = int((pv.isna() | np.isinf(pv) | (pv < 0)).sum())
    fmt = int((~sub["INTERVAL_END_TIME"].str.match(r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$")).sum())
    checks = {"rows==3001065": n == 3001065, "no_duplicates": dup == 0,
              "no_missing_inf_neg": bad == 0, "time_format": fmt == 0}
    counts = {"rows": n, "duplicates": dup, "bad_preds": bad, "bad_times": fmt}
    for k, ok in checks.items():
        print(("PASS" if ok else "FAIL"), k)

    sep = con.execute("""select sum(kwh) from base
        where slot_start>='2026-09-01' and slot_start<'2026-10-01'""").fetchone()[0]
    tot = float(pred.sum())
    slotprof = octd.assign(p=pred).groupby("slot")["p"].sum() / 31.0
    rep_dir = Path(args.report) if args.report else Path(args.submission).parent
    rep_dir.mkdir(parents=True, exist_ok=True)
    slotprof.to_csv(rep_dir / "oct_slot_profile.csv")
    es = octd.assign(p=pred, hr=octd["slot_start"].dt.hour)
    es = es[(es["hr"] >= 18) & (es["hr"] <= 21)]
    sy = es.groupby("slot_start")["p"].sum(); pk = sy.idxmax()
    report = {"oct_pred_total_kwh": round(tot, 1), "sep_actual_total_kwh": round(float(sep), 1),
              "ratio": round(tot / float(sep), 4), "cold_start_meters": cold,
              "checks": {k: ("PASS" if ok else "FAIL") for k, ok in checks.items()},
              "counts": counts,
              "evening_peak_system_kwh_per_interval": round(float(sy.max()), 2),
              "evening_peak_time": str(pk)}
    (rep_dir / "october_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
