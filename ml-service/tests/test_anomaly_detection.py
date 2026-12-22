"""Tests for Task 2 anomaly detection on tiny FAKE data only."""
from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

import config
from ps2.anomaly_detection import features as F
from ps2.anomaly_detection import rules as R
from ps2.anomaly_detection import train as T3

M = config.METER_CODE
DAY = F.DAY


def _readings(rows):
    """rows: list of (meter, interval_end, kwh)."""
    return pd.DataFrame(rows, columns=[M, config.INTERVAL_END_TIME, "Int-kWh-I"])


def _day_readings(meter, day, values, start="00:00"):
    """One reading per 15-min slot for `values` on `day` (YYYY-MM-DD)."""
    base = pd.Timestamp(day)
    times = [base + pd.Timedelta(minutes=15 * i) for i in range(len(values))]
    # INTERVAL_END_TIME = slot start + 15min
    return [
        (meter, t + pd.Timedelta(minutes=15), v) for t, v in zip(times, values)
    ]


def _windows(rows):
    """rows: (meter, occ, rest) -> windows df like pair_power_fail_events."""
    recs = []
    for m, occ, rest in rows:
        occ, rest = pd.Timestamp(occ), pd.Timestamp(rest)
        recs.append((m, occ, rest, rest, False, (rest - occ).total_seconds() / 3600))
    w = pd.DataFrame(recs, columns=[M, "occ", "win_end", "rest", "capped", "dur_h"])
    w["occ"] = pd.to_datetime(w["occ"])
    w["win_end"] = pd.to_datetime(w["win_end"])
    w["rest"] = pd.to_datetime(w["rest"])
    w["rest_g"] = w["win_end"] + pd.Timedelta(minutes=config.GRACE_MINUTES)
    return w


# ---------- interval / day shift ----------

def test_interval_start_shift():
    df = _readings([("M1", "2026-01-02 00:15:00", 1.0)])
    out = F.add_interval_start(df)
    assert out[F.T].iloc[0] == pd.Timestamp("2026-01-02 00:00:00")
    assert out[F.T].iloc[0].floor("D") == pd.Timestamp("2026-01-02")
    # a reading ending exactly at midnight belongs to the previous day
    df2 = _readings([("M1", "2026-01-02 00:00:00", 1.0)])
    t2 = F.add_interval_start(df2)[F.T].iloc[0]
    assert t2 == pd.Timestamp("2026-01-01 23:45:00")
    assert t2.floor("D") == pd.Timestamp("2026-01-01")


# ---------- power-fail pairing ----------

def test_power_fail_pairing():
    ev = pd.DataFrame(
        [
            ("M1", "Occurrence", "2026-01-01 08:00"),
            ("M1", "Restoration", "2026-01-01 10:00"),
            ("M1", "Restoration", "2026-01-01 12:00"),   # ignored: no pending occ
            ("M1", "Occurrence", "2026-01-03 08:00"),   # unpaired
            ("M2", "Occurrence", "2026-01-01 08:00"),
            ("M2", "Restoration", "2026-01-05 08:00"),   # 96h > 72h -> capped
        ],
        columns=[M, "EVENT_CATEGORY", config.EVENT_TIME],
    )
    w, counts = F.pair_power_fail_events(ev, max_outage_hours=72, grace_minutes=30)
    assert counts["paired"] == 2 and counts["ignored"] == 1
    assert counts["unpaired"] == 1 and counts["capped"] == 1
    m2 = w[w[M] == "M2"].iloc[0]
    assert m2["capped"] and (m2["win_end"] - m2["occ"]) == pd.Timedelta(hours=72)


# ---------- explained vs unexplained zeros ----------

def test_explained_vs_unexplained_zeros():
    day = "2026-01-10"
    base = pd.Timestamp(day)
    rows = []
    for i in range(96):
        t = base + pd.Timedelta(minutes=15 * i)
        slot_h = i / 4.0
        v = 0.0 if (8.0 <= slot_h < 10.0) or (12.0 <= slot_h < 14.0) else 1.0
        rows.append(("M1", t + pd.Timedelta(minutes=15), v))
    readings = _readings(rows)
    windows = _windows([("M1", f"{day} 08:00", f"{day} 10:00")])
    part = F.base_features_month(readings, windows, pd.DataFrame(), pd.DataFrame())
    row = part.iloc[0]
    assert row["zero_explained"] == 8          # 08:00-09:45 (8 slots) inside+grace
    assert row["zero_unexplained"] == 8        # 12:00-13:45 outside
    assert row["longest_unexplained_zero_run"] == 8
    # zeros only inside the window -> nothing unexplained
    rows2 = []
    for i in range(96):
        t = base + pd.Timedelta(minutes=15 * i)
        slot_h = i / 4.0
        v = 0.0 if (8.0 <= slot_h < 10.0) else 1.0
        rows2.append(("M1", t + pd.Timedelta(minutes=15), v))
    part2 = F.base_features_month(_readings(rows2), windows, pd.DataFrame(), pd.DataFrame())
    assert part2.iloc[0]["longest_unexplained_zero_run"] == 0
    assert part2.iloc[0]["zero_explained"] == 8


# ---------- one test per rule ----------

def _daily_row(**kw):
    base = dict(
        n_readings=96, n_missing=0, daily_kwh=1.0, daily_max=0.1, daily_std=0.01,
        n_zero=0, n_negative=0, longest_flat_run=0, longest_zero_run=0,
        longest_unexplained_zero_run=0, zero_explained=0, zero_unexplained=0,
        n_events=0, n_power_fail=0, hist_days=30, ratio_to_median=1.0,
        peer_ratio=1.0,
    )
    base.update(kw)
    return pd.DataFrame([base])


def _flag(row, burst=5):
    return R.apply_rules(row, event_burst_min=burst).iloc[0]


def test_rule_negative():
    assert _flag(_daily_row(n_negative=1))["NEGATIVE"]
    assert not _flag(_daily_row(n_negative=0))["NEGATIVE"]


def test_rule_flat_line():
    assert _flag(_daily_row(longest_flat_run=config.FLAT_RUN_MIN))["FLAT_LINE"]
    assert not _flag(_daily_row(longest_flat_run=config.FLAT_RUN_MIN - 1))["FLAT_LINE"]


def test_rule_missing_data():
    need = int(96 * config.MISSING_SHARE_MIN)
    assert _flag(_daily_row(n_missing=need))["MISSING_DATA"]
    assert not _flag(_daily_row(n_missing=need - 1))["MISSING_DATA"]


def test_rule_unexplained_zero():
    assert _flag(_daily_row(longest_unexplained_zero_run=config.ZERO_RUN_MIN))["UNEXPLAINED_ZERO"]
    assert not _flag(_daily_row(longest_unexplained_zero_run=config.ZERO_RUN_MIN - 1))["UNEXPLAINED_ZERO"]


def test_rule_sudden_jump_drop():
    assert _flag(_daily_row(ratio_to_median=config.JUMP_RATIO_MIN))["SUDDEN_JUMP"]
    assert _flag(_daily_row(ratio_to_median=config.DROP_RATIO_MAX))["SUDDEN_DROP"]
    # needs 14 previous days
    assert not _flag(_daily_row(ratio_to_median=10.0, hist_days=config.MIN_HISTORY_DAYS - 1))["SUDDEN_JUMP"]
    # zero-consumption day cannot jump/drop
    assert not _flag(_daily_row(ratio_to_median=10.0, daily_kwh=0.0))["SUDDEN_JUMP"]
    assert not _flag(_daily_row(ratio_to_median=0.0, daily_kwh=0.0))["SUDDEN_DROP"]


def test_rule_event_burst():
    assert _flag(_daily_row(n_events=5), burst=5)["EVENT_BURST"]
    assert not _flag(_daily_row(n_events=4), burst=5)["EVENT_BURST"]


# ---------- rolling median uses only past days ----------

def test_roll_median_past_only():
    days = pd.date_range("2026-01-01", periods=40, freq="D")
    rows = []
    for i, d in enumerate(days):
        for h in range(4):  # 4 readings/day is enough for feature math
            t = d + pd.Timedelta(hours=h)
            rows.append(("M1", t + pd.Timedelta(minutes=15), float(i + 1)))
    base = F.base_features_month(_readings(rows), _windows([]),
                                 pd.DataFrame(), pd.DataFrame())
    seg = pd.DataFrame({M: ["M1"], "segment_id": [0]})
    daily = F.assemble_daily(base, seg, "2026-01-01", "2026-02-10")
    daily = daily.sort_values(DAY).reset_index(drop=True)
    # day index 39 (last): roll_median_28 = median of daily_kwh days 11..38 (28 prior days)
    last = daily.iloc[-1]
    prior = daily["daily_kwh"].iloc[-29:-1]  # 28 days before last
    assert last["roll_median_28"] == pytest.approx(float(prior.median()))
    # changing the LAST day's kwh must not change its own roll_median
    base2 = base.copy()
    base2.loc[base2[DAY] == days[-1], "daily_kwh"] = 9999.0
    daily2 = F.assemble_daily(base2, seg, "2026-01-01", "2026-02-10").sort_values(DAY)
    assert daily2.iloc[-1]["roll_median_28"] == pytest.approx(last["roll_median_28"])


# ---------- forest preprocessing fitted on train only ----------

def test_scaler_fit_on_train_only():
    rng = np.random.default_rng(0)
    n = 60
    train = pd.DataFrame({
        c: rng.random(n) * 10 for c in T3.IF_FEATURES
    })
    train["ratio_to_median"] = rng.random(n)
    train["peer_ratio"] = rng.random(n)
    pipe = T3.fit_forecast(train)
    # scaler mean must equal mean of log1p-transformed TRAIN features
    X = train[T3.IF_FEATURES].fillna(train[T3.IF_FEATURES].median()).copy()
    for c in T3.LOG1P_COLS:
        X[c] = np.log1p(X[c])
    expected_mean = X.mean().to_numpy()
    np.testing.assert_allclose(pipe["scaler"].mean_, expected_mean, rtol=1e-6)
    # a huge validation value must not shift the stored medians
    val = train.copy()
    val.iloc[0, 0] = 1e9
    medians = train[T3.IF_FEATURES].median()
    np.testing.assert_allclose(pipe["medians"].to_numpy(), medians.to_numpy())


# ---------- grid trimmed to first/last reading ----------

def test_grid_trims_to_first_last_reading():
    rows = []
    for i in range(10):  # M1: Jan 1-10
        d = pd.Timestamp("2026-01-01") + pd.Timedelta(days=i)
        rows.append(("M1", d + pd.Timedelta(hours=1), 1.0))
    for i in range(10):  # M2: Jan 5-14
        d = pd.Timestamp("2026-01-05") + pd.Timedelta(days=i)
        rows.append(("M2", d + pd.Timedelta(hours=1), 1.0))
    base = F.base_features_month(_readings(rows), _windows([]),
                                 pd.DataFrame(), pd.DataFrame())
    seg = pd.DataFrame({M: ["M1", "M2"], "segment_id": [0, 0]})
    daily = F.assemble_daily(base, seg, "2026-01-01", "2026-01-20")
    d1 = daily[daily[M] == "M1"]
    d2 = daily[daily[M] == "M2"]
    assert d1[DAY].min() == pd.Timestamp("2026-01-01")
    assert d1[DAY].max() == pd.Timestamp("2026-01-10")
    assert d2[DAY].min() == pd.Timestamp("2026-01-05")
    assert d2[DAY].max() == pd.Timestamp("2026-01-14")
    # no MISSING_DATA-style full-missing days outside the reading range
    assert (d1["n_missing"] == 96).sum() == 0


# ---------- health label: Check meter needs HIGH share in BOTH months ----------

def _flag_rows(meter, n_high_per_month, months=("2026-08", "2026-09"), days_per_month=30):
    rows = []
    for m in months:
        for i in range(days_per_month):
            sev = "HIGH" if i < n_high_per_month else "NONE"
            rows.append({
                "METER_CODE": meter, "day": pd.Timestamp(f"{m}-15"),
                "severity": sev, "reason_codes": "UNEXPLAINED_ZERO" if sev == "HIGH" else "",
                "score_01": 0.99 if sev == "HIGH" else 0.1,
            })
    return pd.DataFrame(rows)


def test_health_label_both_months():
    from ps2.anomaly_detection import predict as P
    cfg = {"HEALTH_HIGH_SHARE": 0.10}
    # 4 HIGH days / 30 = 13.3% in each month -> Check meter
    sub = _flag_rows("M1", 4)
    assert P._health_label(sub, cfg, "2026-08-01", "2026-09-30") == "Check meter"
    # HIGH only in August -> not Check meter
    sub2 = pd.concat([
        _flag_rows("M2", 10, months=("2026-08",)),
        _flag_rows("M2", 0, months=("2026-09",)),
    ])
    assert P._health_label(sub2, cfg, "2026-08-01", "2026-09-30") == "Normal"
    # below threshold in one month -> not Check meter
    sub3 = _flag_rows("M3", 2)  # 6.7% < 10%
    assert P._health_label(sub3, cfg, "2026-08-01", "2026-09-30") == "Normal"


# ---------- end-to-end on fake data ----------

def test_end_to_end_fake():
    day = "2026-01-10"
    rows = []
    base = pd.Timestamp(day)
    for i in range(96):
        t = base + pd.Timedelta(minutes=15 * i)
        v = 0.0 if 40 <= i < 56 else 1.0 + (i % 7) * 0.01
        rows.append(("M1", t + pd.Timedelta(minutes=15), v))
    readings = _readings(rows)
    windows = _windows([])
    part = F.base_features_month(readings, windows, pd.DataFrame(), pd.DataFrame())
    seg = pd.DataFrame({M: ["M1"], "segment_id": [0]})
    daily = F.assemble_daily(part, seg, day, "2026-01-11")
    assert len(daily) == 1
    flags = R.apply_rules(daily, event_burst_min=99)
    assert flags.shape[1] == len(R.RULE_COLUMNS)
    assert daily.iloc[0]["longest_zero_run"] == 16
    assert daily.iloc[0]["n_missing"] == 0


# ---------- health report (both-months rule, priority, segment breakdown) ----------

def _health_flags():
    rows = []
    for m in ("2026-08", "2026-09"):
        for i in range(30):
            hi = i < 5  # 5/30 = 16.7% HIGH days per month
            rows.append({"METER_CODE": "M1", "day": pd.Timestamp(f"{m}-{i+1:02d}"),
                         "severity": "HIGH" if hi else "NONE",
                         "reason_codes": "UNEXPLAINED_ZERO" if hi else "",
                         "score_01": 0.99 if hi else 0.1})
    for i in range(30):
        hi = i < 7  # 7/30=23% in Aug, 0% in Sep -> old rule fires, new does not
        rows.append({"METER_CODE": "M2", "day": pd.Timestamp(f"2026-08-{i+1:02d}"),
                     "severity": "HIGH" if hi else "NONE",
                     "reason_codes": "UNEXPLAINED_ZERO" if hi else "",
                     "score_01": 0.99 if hi else 0.1})
        rows.append({"METER_CODE": "M2", "day": pd.Timestamp(f"2026-09-{i+1:02d}"),
                     "severity": "NONE", "reason_codes": "", "score_01": 0.1})
    return pd.DataFrame(rows)


def _health_segments():
    return pd.DataFrame({
        "METER_CODE": ["M1", "M2"],
        "segment_id": [0, 3],
        "segment_name": ["Heavy steady users (likely LT)", "Intermittent-load users"],
    })


def test_health_label_counts_old_vs_new():
    from ps2.anomaly_detection import health as H
    cfg = {"HEALTH_HIGH_SHARE": 0.10}
    flags = _health_flags()
    out = H.health_label_counts(flags, cfg, "2026-08-01", "2026-09-30")
    new = out["health_labels_new_rule_both_months"]
    old = out["health_labels_old_rule"]
    assert new == {"Check meter": 1, "Normal": 1}   # M2 fails: no HIGH days in Sep
    assert old == {"Check meter": 2}                # old rule ignores Sep for M2
    assert out["n_meters"] == 2


def test_priority_summary_and_high_all_months():
    from ps2.anomaly_detection import health as H
    flags = _health_flags()
    seg = _health_segments()
    cfg = {"HEALTH_HIGH_SHARE": 0.10}
    pr = H.priority_summary(flags)
    assert pr["meters_above_p90"] == 1  # only M1 beats the interpolated p90
    hb = H.high_all_months_breakdown(flags, seg)
    assert hb["n_meters"] == 1           # only M1 has HIGH days in BOTH months
    assert hb["by_segment"]["0"]["meters_high_all_months"] == 1
    assert hb["intermittent_load_segment_count"] == 0
    rep = H.health_and_priority_report(flags, cfg, seg, "2026-08-01", "2026-09-30")
    assert rep["period"] == ["2026-08-01", "2026-09-30"]
    assert rep["high_both_months"]["n_meters"] == 1
