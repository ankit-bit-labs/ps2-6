"""PS6 tests on tiny FAKE complaints only - never real data."""
from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from ps6 import features as F
from ps6 import labels as L
from ps6.office_rules import (OFFICES, office_for_type,
                                      verify_office_mapping)
from ps6.priority import delay_norm, priority_score, queue_score
from ps6.emergency_rules import emergency_threshold_report
from ps6.labels import COMPLAINT_TYPES
from tools.make_synthetic import make_fake_complaints


def _fake(n=300, seed=1, start="2026-01-01"):
    return make_fake_complaints(n=n, seed=seed, start=start)


# ---------- no-leakage ----------

def test_no_label_column_changes_features():
    df = _fake(60)
    feat1 = _features_for_df(df)
    df2 = df.copy()
    df2["complaint_type"] = "Emergency"          # change a label
    df2["complaint_status"] = "Notification Cancelled"
    df2["completion_by_date"] = pd.Timestamp("2030-01-01")
    df2["office_that_resolved_it"] = "Billing Group"
    feat2 = _features_for_df(df2)
    cols = [c for c in F.FEATURE_COLUMNS]
    pd.testing.assert_frame_equal(
        feat1[cols].reset_index(drop=True),
        feat2[cols].reset_index(drop=True))


def _features_for_df(df: pd.DataFrame) -> pd.DataFrame:
    """Feature frame for an in-memory complaints df (same code path)."""
    feat = F.add_time_features(df.assign(_ts=L.intake_ts(df)))
    # count features need the combined context; for the no-leakage test we
    # compare time+cat columns which are per-row deterministic, plus counts
    # computed on THIS df only via compute_count_features.
    comb = pd.DataFrame({
        "_split": "x", "_pos": np.arange(len(df)), "_ts": feat["_ts"].to_numpy(),
        "section_name": df[F.C_SECTION].astype(str).to_numpy(),
        "sub_division_name": df[F.C_SUB_DIVISION].astype(str).to_numpy(),
        "category": df[F.C_CATEGORY].astype(str).to_numpy(),
    })
    comb = comb.sort_values(["_ts", "_split", "_pos"], kind="mergesort").reset_index(drop=True)
    counted = F.compute_count_features(comb)
    counts = counted[counted["_split"] == "x"][["_pos"] + F.COUNT_FEATURES]
    feat = feat.reset_index(drop=True).merge(counts, left_index=True,
                                              right_on="_pos", how="left")
    feat = feat.drop(columns=["_pos"])
    return feat


# ---------- past-only counts ----------

def test_counts_are_past_only():
    # three complaints same section: t0, t0+30min, t0+2h
    rows = []
    base = pd.Timestamp("2026-01-01 10:00:00")
    for i, mins in enumerate([0, 30, 120]):
        ts = base + pd.Timedelta(minutes=mins)
        rows.append({
            "complaint_id": f"T{i}", "complaint_date": ts.normalize(),
            "complaint_time": ts.strftime("%H:%M:%S"), "source": "Call Centre",
            "complaint_type": "Supply Issues", "complaint_sub_type": "Low Voltage",
            "complaint_status": "Notification Closed",
            "completion_by_date": ts.normalize(), "completion_time": "12:00:00",
            "circle_name": "C", "division_name": "D", "sub_division_name": "SD",
            "section_name": "S1", "segment_rural_urban": "RURAL",
            "category": "DOM_OTH", "office_that_resolved_it": "Section Office",
        })
    df = pd.DataFrame(rows)
    feat = _features_for_df(df).sort_values("_ts").reset_index(drop=True)
    # row0: no prior -> all counts 0; row1: 1 prior in 1h/6h/24h; row2: 2 prior in 1h? no - 30min+2h => 2 in 6h/24h, 1 in 1h (only t+30? t0 is 2h before -> not in 1h)
    c1 = feat.loc[0, "cnt_sec_1h"]; c2 = feat.loc[1, "cnt_sec_1h"]; c3 = feat.loc[2, "cnt_sec_1h"]
    # t=0,30,120min: at t=120 only t=30 is NOT within 1h (it's 90min back? no:
    # 120-30=90min > 60min) -> 0; at t=30, t=0 is within -> 1
    assert c1 == 0 and c2 == 1 and c3 == 0
    assert feat.loc[2, "cnt_sec_6h"] == 2 and feat.loc[2, "cnt_sec_24h"] == 2
    # a LATER complaint must not affect earlier counts (past-only): add one at t+3h
    df2 = pd.concat([df, df.iloc[[2]].assign(
        complaint_id="T3",
        complaint_date=(base + pd.Timedelta(hours=3)).normalize(),
        complaint_time=(base + pd.Timedelta(hours=3)).strftime("%H:%M:%S"))],
        ignore_index=True)
    feat2 = _features_for_df(df2)
    first_two = feat2[feat2["complaint_id"].isin(["T0", "T1"])]
    assert (first_two["cnt_sec_24h"].to_numpy() == [0, 1]).all()


# ---------- office mapping ----------

def test_office_mapping_exact():
    df = _fake(200)
    res = verify_office_mapping(df)
    assert res["share_exact"] == 1.0 and res["n_violating_pairs"] == 0
    # spot-check the rule itself
    assert office_for_type(["Billing Matters"]).iloc[0] == "Billing Group"
    assert office_for_type(["Meter Reading"]).iloc[0] == "Billing Group"
    assert office_for_type(["Meter Management"]).iloc[0] == "Meter Management Group"
    assert office_for_type(["Emergency"]).iloc[0] == "Section Office"
    assert set(OFFICES) == {"Section Office", "Meter Management Group",
                            "Billing Group"}


# ---------- impact label ----------

def test_impact_label_counts_and_tail():
    # 4 complaints same section at 0,30,60,300 min -> impacts 2,1,0,? 
    base = pd.Timestamp("2026-01-01 00:00:00")
    rows = []
    for i, mins in enumerate([0, 30, 60, 300]):
        ts = base + pd.Timedelta(minutes=mins)
        rows.append({
            "complaint_id": f"I{i}", "complaint_date": ts.normalize(),
            "complaint_time": ts.strftime("%H:%M:%S"), "source": "Call Centre",
            "complaint_type": "Supply Issues", "complaint_sub_type": "Low Voltage",
            "complaint_status": "Notification Closed",
            "completion_by_date": ts.normalize(), "completion_time": "12:00:00",
            "circle_name": "C", "division_name": "D", "sub_division_name": "SD",
            "section_name": "S1", "segment_rural_urban": "RURAL",
            "category": "DOM_OTH", "office_that_resolved_it": "Section Office",
        })
    # plus one in a DIFFERENT section inside the window (must not count)
    r = dict(rows[1]); r["complaint_id"] = "I9"; r["section_name"] = "S2"
    rows.append(r)
    df = pd.DataFrame(rows)
    imp = L.impact_labels(df, window_min=120, unlabelled_tail_min=120)
    by_id = df.assign(impact=imp).set_index("complaint_id")["impact"]
    assert by_id["I0"] == 2   # I1(30m), I2(60m) within 120m; I3(300m) no; I9 other sec
    assert by_id["I1"] == 1   # I2(60m) within; I0 is before not after
    assert by_id["I2"] == 0
    # last 120 min of split unlabelled: max ts = 05:00 -> rows after 03:00 NaN
    assert pd.isna(by_id["I3"]) or by_id["I3"] == 0  # I3 at 05:00 is in tail -> NaN
    assert pd.isna(by_id["I3"])


# ---------- labels / spellings ----------

def test_label_spellings_and_subtype_map():
    assert set(COMPLAINT_TYPES) == {
        "No Power Supply-Individual", "No Power Supply-Area", "Supply Issues",
        "Meter Management", "Billing Matters", "Emergency", "Meter Reading"}
    df = _fake(200)
    m = L.subtype_to_type_map(df)
    assert len(m) == df["complaint_sub_type"].nunique()
    for st, ty in m.items():
        assert ty in COMPLAINT_TYPES
    hrs = L.resolution_hours(df)
    assert hrs.notna().all() and (hrs >= 0).all()


# ---------- priority / emergency ----------

def test_priority_and_emergency_threshold():
    rng = np.random.default_rng(0)
    n = 1000
    p_em = rng.random(n) * 0.01
    p_em[:20] = 0.9  # 20 strong emergency signals
    y_em = np.zeros(n, dtype=bool); y_em[:20] = True
    rep = emergency_threshold_report(y_em, p_em, target_recall=0.9)
    assert rep["recall"] >= 0.9
    ref = np.sort(rng.random(500))
    hours = rng.lognormal(3, 1, n)
    pr = priority_score(p_em, rng.random(n) * 30, hours, ref)
    assert pr.max() <= 100 and pr.min() >= 0
    qs = queue_score(pr, np.array([1.0] * n))
    assert (qs - pr <= 20.5).all()


# ---------- end-to-end on fake data ----------

def test_end_to_end_fake(tmp_path, monkeypatch):
    import ps6.features as Fmod
    monkeypatch.setattr(Fmod, "PS6_CACHE", tmp_path / "cache")
    monkeypatch.setattr(Fmod, "SPLIT_PARQUETS", {})
    tr = _fake(700, seed=2, start="2026-01-01")
    va = _fake(200, seed=3, start="2026-02-15")
    te = _fake(150, seed=4, start="2026-03-01")
    for name, d in [("train", tr), ("val", va), ("test", te)]:
        d.to_parquet(tmp_path / f"{name}.parquet", index=False)
    Fmod.SPLIT_PARQUETS.update({
        "train": tmp_path / "train.parquet",
        "val": tmp_path / "val.parquet",
        "test": tmp_path / "test.parquet",
    })
    from ps6.type_model import train as tt
    from ps6.resolution_time import train as ht
    from ps6.impact import train as it
    mdir = tmp_path / "models"
    r1 = tt.train_type_model(models_dir=mdir, n_estimators=30)
    r2 = ht.train_resolution(models_dir=mdir, n_estimators=30)
    r3 = it.train_impact(models_dir=mdir, n_estimators=30)
    assert (mdir / "ps6_type_model.joblib").exists()
    assert (mdir / "ps6_resolution_time.joblib").exists()
    assert (mdir / "ps6_impact.joblib").exists()
    # predict on val feature frame
    from ps6.predict import load_all, predict_all
    arts = load_all(mdir)
    va_feat = Fmod.feature_frame_cached("val", arts["type"]["category_maps"])
    out = predict_all(va_feat, arts)
    assert len(out["pred_type"]) == len(va)
    assert set(out["pred_type"]) <= set(COMPLAINT_TYPES)
    assert set(out["pred_office"]) <= set(OFFICES)
    assert (out["pred_hours"] >= 0).all() and (out["pred_impact"] >= 0).all()
