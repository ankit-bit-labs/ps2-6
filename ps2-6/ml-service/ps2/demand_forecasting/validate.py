"""Origin-based validation for demand forecasting (origins 2026-07-31 -> Aug,
2026-08-31 -> Sep). Trains the no-segment raw-kWh L1 model on the 8 tuning
origins and scores it plus baselines A, A2, A3, B, C. Aggregates only.

Usage: python -m ps2.demand_forecasting.validate --out DIR --report DIR
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import duckdb
import lightgbm as lgb
import numpy as np
import pandas as pd

from config import REPORTS_DIR
from ps2.demand_forecasting.evaluation import Eval, baseline_preds
from ps2.demand_forecasting.features import FEATS

TRAIN_M = ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"]
VAL_M = ["2026-07", "2026-08"]
FEATS_NOSEG = [f for f in FEATS if f != "segment"]
PARAMS = dict(objective="regression_l1", learning_rate=0.05, num_leaves=63,
              min_data_in_leaf=200, feature_fraction=0.8, bagging_fraction=0.8,
              bagging_freq=1, verbose=-1, num_threads=8)
N_ROUND = 300


def _union(paths, cols):
    con = duckdb.connect()
    u = " union all by name ".join(
        f"select * from read_parquet('{str(p).replace(chr(92),'/')}')" for p in paths)
    df = con.execute(f"select {','.join(cols)} from ({u})").df()
    con.close()
    return df


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True, help="feature dir containing *_train/_val.parquet")
    ap.add_argument("--report", default=str(REPORTS_DIR))
    args = ap.parse_args()
    out = Path(args.out); rep = Path(args.report); rep.mkdir(parents=True, exist_ok=True)

    tr = _union([out / f"{m}_train.parquet" for m in TRAIN_M], FEATS + ["kwh"])
    y = tr["kwh"].to_numpy(np.float32)
    X = tr[FEATS_NOSEG].to_numpy(np.float32)
    del tr
    model = lgb.train(PARAMS, lgb.Dataset(X, label=y, free_raw_data=False), num_boost_round=N_ROUND)
    del X, y

    con = duckdb.connect()
    base_preds = {ym: baseline_preds(con, ym) for ym in VAL_M}

    model_ev = {"A": Eval(), "B": Eval()}
    base_ev = {}
    for bname, col in [("A", "prof28_wdslot"), ("A2", "pA2"), ("A3", "prof28_slot"),
                       ("B", "pB"), ("C", "pC")]:
        base_ev[bname] = {"A": Eval(), "B": Eval()}

    for tag, ym in zip(["A", "B"], VAL_M):
        df = pd.read_parquet(out / f"{ym}_val.parquet")
        df["slot_start"] = pd.to_datetime(df["slot_start"])
        df = df.merge(base_preds[ym], on=["METER_CODE", "slot_start"], how="left")
        pred = np.clip(model.predict(df[FEATS_NOSEG].to_numpy(np.float32)), 0, None)
        model_ev[tag].add(df, pred)
        for bname, col in [("A", "prof28_wdslot"), ("A2", "pA2"), ("A3", "prof28_slot"),
                           ("B", "pB"), ("C", "pC")]:
            p = df[col].fillna(df["prof28_slot"]).fillna(df["mean28"]).fillna(0).clip(lower=0)
            base_ev[bname][tag].add(df, p.to_numpy(float))
        del df

    rows = []
    for bname in ["A", "A2", "A3", "B", "C"]:
        rA, rB = base_ev[bname]["A"].report(), base_ev[bname]["B"].report()
        rows.append({"method": bname, "wape_A": rA["wape"], "wape_B": rB["wape"],
                     "wape_avg": round((rA["wape"] + rB["wape"]) / 2, 4)})
    mA, mB = model_ev["A"].report(), model_ev["B"].report()
    result = {
        "model": "raw_kwh_L1_no_segment", "features": FEATS_NOSEG,
        "model_wape_A": mA["wape"], "model_wape_B": mB["wape"],
        "model_wape_avg": round((mA["wape"] + mB["wape"]) / 2, 4),
        "model_detail_A": mA, "model_detail_B": mB,
        "baselines": rows,
        "note": "reference with-segment model was A=0.2931 B=0.3012; no-segment is the shipped choice",
    }
    (rep / "demand_validation.json").write_text(json.dumps(result, indent=2, default=str), encoding="utf-8")
    pd.DataFrame(rows).to_csv(rep / "demand_baselines.csv", index=False)
    print("MODEL WAPE: A", mA["wape"], "B", mB["wape"], "avg", result["model_wape_avg"])
    print(pd.DataFrame(rows).to_string(index=False))


if __name__ == "__main__":
    main()
