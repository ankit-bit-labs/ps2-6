"""Train the demand-forecasting LightGBM (raw kWh, L1, no segment) end to end.

Usage: python -m ps2.demand_forecasting.train [--out DIR] [--model PATH]
Builds origin-based features (if missing) into --out, assembles the final
origin set (month-ends 2025-11..2026-08, Jul/Aug meter-day sampled), trains and
saves the model. All paths/columns come from config.py / .env.
"""
from __future__ import annotations

import argparse
from pathlib import Path

import duckdb
import joblib
import numpy as np
import pandas as pd
import lightgbm as lgb

from config import MODELS_DIR
from ps2.demand_forecasting import origin_data as tb
from ps2.demand_forecasting.features import FEATS, PROF_COLS

TRAIN_M = ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"]
NEW_M = ["2026-07", "2026-08"]
FEATS_NOSEG = [f for f in FEATS if f != "segment"]
PARAMS = dict(objective="regression_l1", learning_rate=0.05, num_leaves=63,
              min_data_in_leaf=200, feature_fraction=0.8, bagging_fraction=0.8,
              bagging_freq=1, verbose=-1, num_threads=8)
N_ROUND = 300
SEED = 42


def _union(paths, cols):
    con = duckdb.connect()
    u = " union all by name ".join(
        f"select * from read_parquet('{str(p).replace(chr(92),'/')}')" for p in paths)
    df = con.execute(f"select {','.join(cols)} from ({u})").df()
    con.close()
    return df


def _sample_md(df, target_rows, seed=SEED):
    df = df.copy(); df["d"] = df["slot_start"].dt.date
    keys = df[["METER_CODE", "d"]].drop_duplicates().reset_index(drop=True)
    rng = np.random.default_rng(seed)
    frac = min(1.0, target_rows / max(len(df), 1))
    keep = keys.loc[rng.random(len(keys)) < frac, ["METER_CODE", "d"]]
    return df.merge(keep, on=["METER_CODE", "d"], how="inner").drop(columns=["d"])


def ensure_features(out: Path):
    needed = [f"{m}_train.parquet" for m in TRAIN_M] + [f"{m}_val.parquet" for m in NEW_M]
    if not all((out / n).exists() for n in needed):
        tb.build_all(out)


def build_final_xy(out: Path):
    base = _union([out / f"{m}_train.parquet" for m in TRAIN_M], FEATS + ["kwh"])
    adds = []
    for ym in NEW_M:
        d = pd.read_parquet(out / f"{ym}_val.parquet")
        adds.append(_sample_md(d, 1_000_000)[FEATS + ["kwh"]])
        del d
    fin = pd.concat([base] + adds, ignore_index=True)
    del base, adds
    y = fin["kwh"].to_numpy(np.float32)
    X = fin[FEATS_NOSEG].to_numpy(np.float32)
    del fin
    return X, y


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(Path(__file__).resolve().parents[3].parent.parent / "work" / "features" / "task3"))
    ap.add_argument("--model", default=str(MODELS_DIR / "demand_forecast.joblib"))
    args = ap.parse_args()
    out = Path(args.out); out.mkdir(parents=True, exist_ok=True)
    Path(args.model).parent.mkdir(parents=True, exist_ok=True)

    ensure_features(out)
    X, y = build_final_xy(out)
    print("final train rows:", len(y))
    model = lgb.train(PARAMS, lgb.Dataset(X, label=y, free_raw_data=False), num_boost_round=N_ROUND)
    joblib.dump({"model": model, "features": FEATS_NOSEG, "target": "raw_kwh",
                 "objective": "l1", "origin": "2026-09-30", "use_segment": False,
                 "feature_dir": str(out)}, Path(args.model))
    print("saved", args.model)


if __name__ == "__main__":
    main()
