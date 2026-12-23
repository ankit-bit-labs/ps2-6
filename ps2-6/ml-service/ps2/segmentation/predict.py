"""Predict consumer segments from the trained model."""
from __future__ import annotations

import functools
from pathlib import Path

import duckdb
import joblib
import numpy as np
import pandas as pd

from config import MODELS_DIR, PREPARED_DIR, TRAIN_END_EXCLUSIVE, TRAIN_START
from ps2.segmentation import features as seg_features

MODEL_PATH = Path(MODELS_DIR) / "segmentation.joblib"
LOAD_ALL = str(PREPARED_DIR / "load_all.parquet").replace("\\", "/")


@functools.lru_cache(maxsize=1)
def _bundle():
    if not MODEL_PATH.exists():
        raise FileNotFoundError(f"Missing {MODEL_PATH}; run training first.")
    return joblib.load(MODEL_PATH)


def _prepare(df: pd.DataFrame, bundle: dict) -> np.ndarray:
    X = df.reindex(columns=bundle["feature_list"]).fillna(0.0).copy()
    for c in bundle["log_features"]:
        X[c] = np.log1p(X[c].clip(lower=0))
    return bundle["scaler"].transform(X)


def segment_for_features(features_dict: dict):
    """Return (segment_name, segment_id) for a dict of raw feature values."""
    bundle = _bundle()
    df = pd.DataFrame([features_dict])
    label = int(bundle["model"].predict(_prepare(df, bundle))[0])
    name = bundle["name_mapping"].get(str(label), bundle["name_mapping"].get(label, str(label)))
    return name, label


def _meter_feature_row(meter_code: str) -> dict | None:
    sql = seg_features.FEATURE_SQL.replace(
        "AND kwh IS NOT NULL AND kwh >= 0",
        "AND kwh IS NOT NULL AND kwh >= 0 AND METER_CODE = ?",
    )
    con = duckdb.connect()
    try:
        df = con.execute(sql, [LOAD_ALL, TRAIN_START, TRAIN_END_EXCLUSIVE, meter_code, 1]).df()
    finally:
        con.close()
    if df.empty:
        return None
    return df.iloc[0].to_dict()


def segment_for_meter(meter_code: str):
    """Return (segment_name, segment_id) for a meter over the training period."""
    row = _meter_feature_row(meter_code)
    if row is None:
        return None, None
    return segment_for_features(row)


def segment_summary() -> pd.DataFrame:
    """Aggregates per group (n_members, names). Safe to print."""
    seg_path = Path(MODELS_DIR).parent / "features" / "segments_train.parquet"
    if not seg_path.exists():
        seg_path = seg_features.feature_path("train")
    df = pd.read_parquet(seg_path)
    if "segment_name" not in df.columns:
        bundle = _bundle()
        df["segment_name"] = df["segment_id"].map(bundle["name_mapping"])
    out = (df.groupby(["segment_id", "segment_name"]).size()
             .reset_index(name="n_members"))
    out["pct_members"] = 100.0 * out["n_members"] / out["n_members"].sum()
    return out[["segment_id", "segment_name", "n_members", "pct_members"]].sort_values("segment_id")
