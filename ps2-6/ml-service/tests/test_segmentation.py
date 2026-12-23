"""Tests for segmentation features/training on tiny FAKE data only."""
from __future__ import annotations

import numpy as np
import pandas as pd
import pytest
from sklearn.cluster import KMeans

from ps2.segmentation import features as segfeat
from ps2.segmentation import train as segtrain


def _write_load(path, rows):
    df = pd.DataFrame(rows, columns=["METER_CODE", "INTERVAL_END_TIME", "Int-kWh-I"])
    df["INTERVAL_END_TIME"] = pd.to_datetime(df["INTERVAL_END_TIME"])
    df.to_parquet(path, index=False)
    return str(path).replace("\\", "/")


def _one(rows, start, end, tmp_path, name="t"):
    src = _write_load(tmp_path / f"{name}.parquet", rows)
    out = segfeat.build_features(name, start, end, min_readings=1, source=src)
    df = pd.read_parquet(out)
    assert len(df) == 1
    return df.iloc[0]


@pytest.fixture(autouse=True)
def _fake_workdir(tmp_path, monkeypatch):
    monkeypatch.setattr(segfeat, "FEATURES_DIR", tmp_path)
    monkeypatch.setattr(segtrain, "FEATURES_DIR", tmp_path)


def test_mean_kwh_and_zero_share(tmp_path):
    rows = [("M1", "2026-01-05 10:00", 0.0), ("M1", "2026-01-05 11:00", 2.0),
            ("M1", "2026-01-05 12:00", 0.0), ("M1", "2026-01-05 13:00", 2.0)]
    r = _one(rows, "2026-01-05", "2026-01-06", tmp_path)
    assert r["mean_kwh"] == pytest.approx(1.0)
    assert r["zero_share"] == pytest.approx(0.5)


def test_peak_to_avg_is_p95_over_mean(tmp_path):
    rows = [("M1", "2026-01-05 10:00", 1.0), ("M1", "2026-01-05 11:00", 3.0),
            ("M1", "2026-01-05 12:00", 1.0), ("M1", "2026-01-05 13:00", 1.0)]
    r = _one(rows, "2026-01-05", "2026-01-06", tmp_path)
    assert r["peak_to_avg"] == pytest.approx(r["p95_kwh"] / r["mean_kwh"])


def test_evening_share_uses_interval_start(tmp_path):
    # END 18:00 -> start 17:45 (hour 17, NOT evening); END 22:00 -> start 21:45 (hour 21, evening)
    rows = [("M1", "2026-01-05 18:00", 2.0), ("M1", "2026-01-05 22:00", 1.0),
            ("M1", "2026-01-05 12:00", 1.0)]
    r = _one(rows, "2026-01-05", "2026-01-06", tmp_path)
    assert r["evening_share"] == pytest.approx(0.25)  # only the 22:00 reading counts


def test_morning_share(tmp_path):
    rows = [("M1", "2026-01-05 07:00", 1.0), ("M1", "2026-01-05 12:00", 1.0)]
    r = _one(rows, "2026-01-05", "2026-01-06", tmp_path)
    assert r["morning_share"] == pytest.approx(0.5)


def test_night_day_ratio(tmp_path):
    rows = [("M1", "2026-01-05 02:00", 4.0), ("M1", "2026-01-05 10:00", 1.0)]
    r = _one(rows, "2026-01-05", "2026-01-06", tmp_path)
    assert r["night_day_ratio"] == pytest.approx(4.0)


def test_weekend_ratio(tmp_path):
    # 2026-01-03 is Saturday, 2026-01-05 is Monday.
    rows = [("M1", "2026-01-03 12:00", 3.0), ("M1", "2026-01-05 12:00", 1.0)]
    r = _one(rows, "2026-01-03", "2026-01-06", tmp_path)
    assert r["weekend_ratio"] == pytest.approx(3.0)


def test_group_matching_follows_profile_not_id():
    """Names must follow the group PROFILE, not the cluster number."""
    feats = {c: 0.2 for c in segtrain.ALL_FEATURES}
    # Two clearly different saved profiles.
    heavy = {**feats, "mean_kwh": 5.0, "p95_kwh": 8.0, "zero_share": 0.0}
    light = {**feats, "mean_kwh": 0.05, "p95_kwh": 0.1, "zero_share": 0.0}
    saved = [{"name": "Heavy steady users (likely LT)", "signature": heavy, "n_members": 300},
             {"name": "Intermittent-load users", "signature": light, "n_members": 140}]
    train = pd.DataFrame([
        {**feats, "mean_kwh": 5.0, "p95_kwh": 8.0},
        {**feats, "mean_kwh": 0.05, "p95_kwh": 0.1},
    ])
    scaler = segtrain.fit_scaler(train)
    # New clustering numbers them the OTHER way round (0=light, 1=heavy).
    medians = pd.DataFrame(
        [{**light}, {**heavy}], columns=segtrain.ALL_FEATURES,
        index=pd.Index([0, 1], name="group"))
    names = segtrain.match_names_to_profiles(medians, saved, scaler)
    assert names[0] == "Intermittent-load users"
    assert names[1] == "Heavy steady users (likely LT)"


def test_select_k_rule_picks_best_silhouette_passing_groups():
    sweep = [
        {"K": 3, "silhouette": 0.24, "stability": 0.92, "all_groups_pass": True},
        {"K": 4, "silhouette": 0.25, "stability": 0.91, "all_groups_pass": False},
        {"K": 5, "silhouette": 0.29, "stability": 0.87, "all_groups_pass": True},
        {"K": 6, "silhouette": 0.31, "stability": 0.87, "all_groups_pass": True},
    ]
    choice = segtrain.select_k(sweep, fixed_k=0)
    assert choice["k"] == 5 and choice["rule_pick"] == 5
    # Fixed K overrides but the rule pick is still reported.
    fixed = segtrain.select_k(sweep, fixed_k=5)
    assert fixed["k"] == 5 and fixed["rule_pick"] == 5 and fixed["fixed"] is True


def test_scaler_is_fit_on_train_only():
    base = {c: 0.1 for c in segtrain.ALL_FEATURES}
    train = pd.DataFrame([{**base, "mean_kwh": 1.0}, {**base, "mean_kwh": 1.0}])
    val = pd.DataFrame([{**base, "mean_kwh": 100.0}, {**base, "mean_kwh": 100.0}])
    scaler = segtrain.fit_scaler(train)
    expected = segtrain._log_transform(segtrain._matrix(train)).mean().to_numpy()
    assert np.allclose(scaler.mean_, expected)
    Xv = segtrain.scale(val, scaler)
    idx = segtrain.ALL_FEATURES.index("mean_kwh")
    assert abs(Xv[:, idx].mean()) > 1.0  # validation is far from the train centre


def test_end_to_end_features_scale_cluster(tmp_path, monkeypatch):
    from tools.make_synthetic import make_fake_load_survey
    src = make_fake_load_survey(tmp_path / "fake.parquet", n_meters=3, days=6, seed=1)
    tr = segfeat.build_features("e2e_tr", "2026-01-01", "2026-01-04", min_readings=1,
                                source=str(src).replace("\\", "/"))
    va = segfeat.build_features("e2e_va", "2026-01-04", "2026-01-07", min_readings=1,
                                source=str(src).replace("\\", "/"))
    tr_df, va_df = pd.read_parquet(tr), pd.read_parquet(va)
    scaler = segtrain.fit_scaler(tr_df)
    Xtr, Xv = segtrain.scale(tr_df, scaler), segtrain.scale(va_df, scaler)
    km = KMeans(n_clusters=2, n_init=5, random_state=42).fit(Xtr)
    assert len(km.labels_) == len(tr_df)
    assert set(km.predict(Xv)).issubset({0, 1})
