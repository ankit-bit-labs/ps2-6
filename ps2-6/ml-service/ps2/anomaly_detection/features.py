"""Daily feature building for anomaly detection (Task 2).

All functions are pure pandas so they can be tested on tiny fake data.
A reading belongs to the interval that STARTS 15 minutes before
INTERVAL_END_TIME; its day is the date of that interval start.
"""
from __future__ import annotations

import collections

import numpy as np
import pandas as pd

import config

M = config.METER_CODE
END = config.INTERVAL_END_TIME
KWH = "kwh"
T = "t"          # interval start timestamp
DAY = "day"

INTERVAL = pd.Timedelta(minutes=config.INTERVAL_MINUTES)
GRACE = pd.Timedelta(minutes=config.GRACE_MINUTES)
SLOTS = config.SLOTS_PER_DAY

BASE_COLUMNS = [
    M, DAY, "n_readings", "n_missing", "daily_kwh", "daily_max", "daily_std",
    "n_zero", "n_negative", "longest_flat_run", "longest_zero_run",
    "longest_unexplained_zero_run", "zero_explained", "zero_unexplained",
    "n_events", "n_power_fail",
]


def add_interval_start(df: pd.DataFrame) -> pd.DataFrame:
    """Return df with column `t` = INTERVAL_END_TIME - 15 minutes."""
    out = df.copy()
    out[T] = pd.to_datetime(out[END]) - INTERVAL
    return out


def pair_power_fail_events(
    events: pd.DataFrame,
    max_outage_hours: float | None = None,
    grace_minutes: int | None = None,
) -> tuple[pd.DataFrame, dict]:
    """Pair each Occurrence with the next Restoration of the same meter.

    Restoration rows with no pending Occurrence are ignored. Windows longer
    than max_outage_hours are capped at occ + max_outage_hours. Returns
    (windows, counts). windows columns: METER_CODE, occ, win_end, rest,
    capped, dur_h. The explained-zero window is [occ, win_end + grace].
    """
    max_h = config.MAX_OUTAGE_HOURS if max_outage_hours is None else max_outage_hours
    grace = config.GRACE_MINUTES if grace_minutes is None else grace_minutes
    ev = events[[M, "EVENT_CATEGORY", config.EVENT_TIME]].copy()
    ev[config.EVENT_TIME] = pd.to_datetime(ev[config.EVENT_TIME])
    ev = ev.sort_values([M, config.EVENT_TIME], kind="mergesort")

    rows = []
    counts = {"paired": 0, "unpaired": 0, "ignored": 0, "capped": 0}
    for meter, g in ev.groupby(M, sort=False):
        queue = collections.deque()
        for cat, ts in zip(g["EVENT_CATEGORY"].to_numpy(), g[config.EVENT_TIME].to_numpy()):
            if cat == "Occurrence":
                queue.append(ts)
            elif cat == "Restoration":
                if not queue:
                    counts["ignored"] += 1
                    continue
                occ = queue.popleft()
                dur_h = (ts - occ) / np.timedelta64(1, "h")
                capped = bool(dur_h > max_h)
                win_end = occ + np.timedelta64(int(max_h * 3600), "s") if capped else ts
                rows.append((meter, occ, win_end, ts, capped, float(dur_h)))
                counts["paired"] += 1
                counts["capped"] += int(capped)
        counts["unpaired"] += len(queue)

    cols = [M, "occ", "win_end", "rest", "capped", "dur_h"]
    windows = pd.DataFrame(rows, columns=cols)
    if not windows.empty:
        windows["occ"] = pd.to_datetime(windows["occ"])
        windows["win_end"] = pd.to_datetime(windows["win_end"])
        windows["rest"] = pd.to_datetime(windows["rest"])
        windows["rest_g"] = windows["win_end"] + pd.Timedelta(minutes=grace)
    else:
        windows = pd.DataFrame(columns=cols + ["rest_g"])
    return windows, counts


def _window_lookup(windows: pd.DataFrame) -> dict:
    """Per-meter sorted occ array and cummax of rest_g for coverage checks."""
    lookup = {}
    if windows.empty:
        return lookup
    for meter, w in windows.groupby(M, sort=False):
        w = w.sort_values("occ")
        lookup[meter] = (
            w["occ"].to_numpy(),
            np.maximum.accumulate(w["rest_g"].to_numpy()),
        )
    return lookup


def mark_explained(readings: pd.DataFrame, windows: pd.DataFrame) -> np.ndarray:
    """Boolean array: reading is a zero inside a power-fail window + grace."""
    n = len(readings)
    explained = np.zeros(n, dtype=bool)
    zero_idx = np.flatnonzero((readings[KWH].to_numpy() == 0))
    if len(zero_idx) == 0 or windows.empty:
        return explained
    lookup = _window_lookup(windows)
    sub = readings.iloc[zero_idx]
    sub_t = sub[T].to_numpy()
    sub_m = sub[M].to_numpy()
    for meter in pd.unique(sub_m):
        entry = lookup.get(meter)
        if entry is None:
            continue
        pos = np.flatnonzero(sub_m == meter)
        occ, cummax_rest = entry
        ts = sub_t[pos]
        j = np.searchsorted(occ, ts, side="right") - 1
        ok = (j >= 0) & (ts <= cummax_rest[np.clip(j, 0, None)])
        explained[zero_idx[pos[ok]]] = True
    return explained


def _run_lengths(df: pd.DataFrame, cont: pd.Series, member: pd.Series) -> pd.Series:
    """Position within the current run (1-based), zeroed for non-members.

    Run ids break whenever `cont` is False, so each id holds either a maximal
    streak of members or a single non-member row.
    """
    brk = (~cont).astype("int8")
    rid = brk.groupby([df[M], df[DAY]], sort=False).cumsum()
    tmp = df.assign(_rid=rid.to_numpy())
    pos = tmp.groupby([M, DAY, "_rid"], sort=False).cumcount() + 1
    return (pos * member.astype("int8")).astype("int32")


def event_day_counts(
    events: pd.DataFrame, top_descs: list[str], k: int | None = None
) -> pd.DataFrame:
    """Per meter-day event counts: n_events plus k top-description columns."""
    k = config.TOP_EVENT_DESCRIPTIONS if k is None else k
    cols = [M, DAY, "n_events"] + [f"evt_{i}" for i in range(k)]
    if events.empty:
        return pd.DataFrame(columns=cols)
    ev = events[[M, "MASTER_EVENT_DESCRIPTION", config.EVENT_TIME]].copy()
    ev[config.EVENT_TIME] = pd.to_datetime(ev[config.EVENT_TIME])
    ev[DAY] = ev[config.EVENT_TIME].dt.floor("D")
    out = (
        ev.groupby([M, DAY], sort=False)
        .size()
        .rename("n_events")
        .reset_index()
    )
    for i in range(k):
        desc = top_descs[i] if i < len(top_descs) else None
        cnt = (
            ev[ev["MASTER_EVENT_DESCRIPTION"] == desc]
            .groupby([M, DAY], sort=False)
            .size()
            .rename(f"evt_{i}")
            .reset_index()
        )
        out = out.merge(cnt, on=[M, DAY], how="left")
        out[f"evt_{i}"] = out[f"evt_{i}"].fillna(0).astype("int32")
    return out


def powerfail_day_counts(windows: pd.DataFrame) -> pd.DataFrame:
    """Per meter-day count of outage windows STARTING that day."""
    if windows.empty:
        return pd.DataFrame(columns=[M, DAY, "n_power_fail"])
    w = windows.copy()
    w[DAY] = w["occ"].dt.floor("D")
    return (
        w.groupby([M, DAY], sort=False)
        .size()
        .rename("n_power_fail")
        .reset_index()
    )


def base_features_month(
    readings: pd.DataFrame,
    windows: pd.DataFrame,
    ev_day: pd.DataFrame,
    pf_day: pd.DataFrame,
) -> pd.DataFrame:
    """Per meter-day base features for one chunk of readings.

    readings columns: METER_CODE, INTERVAL_END_TIME, Int-kWh-I (raw kwh col).
    Returns one row per (meter, day) that has at least one reading.
    """
    df = add_interval_start(readings.rename(columns={config.ENERGY_IMPORT: KWH}))
    df = df[[M, T, KWH]].dropna(subset=[M, T])
    if df.empty:
        return pd.DataFrame(columns=BASE_COLUMNS)
    df[DAY] = df[T].dt.floor("D")
    df = df.sort_values([M, T], kind="mergesort").reset_index(drop=True)

    keys = [M, DAY]
    prev_t = df.groupby(keys, sort=False)[T].shift()
    prev_k = df.groupby(keys, sort=False)[KWH].shift()
    adj = ((df[T] - prev_t) == INTERVAL).fillna(False)

    is_zero = df[KWH] == 0
    explained = mark_explained(df, windows) & is_zero.to_numpy()
    unexp_zero = is_zero.to_numpy() & ~explained

    df["_z"] = is_zero.to_numpy()
    df["_uz"] = unexp_zero
    df["_ez"] = explained.astype("int8")
    df["_kpos"] = df[KWH].clip(lower=0)
    df["_neg"] = (df[KWH] < 0).astype("int8")
    prev_z = df.groupby(keys, sort=False)["_z"].shift().fillna(False)
    prev_uz = df.groupby(keys, sort=False)["_uz"].shift().fillna(False)

    flat_same = (df[KWH] == prev_k) & (df[KWH] != 0) & adj
    cont_flat = flat_same & prev_k.notna()
    cont_zero = df["_z"] & prev_z & adj
    cont_uz = df["_uz"] & prev_uz & adj

    df["_flat_len"] = _run_lengths(df, cont_flat, df[KWH] != 0)
    df["_zero_len"] = _run_lengths(df, cont_zero, df["_z"])
    df["_uz_len"] = _run_lengths(df, cont_uz, df["_uz"])

    agg = df.groupby(keys, sort=False).agg(
        n_readings=(KWH, "size"),
        daily_kwh=("_kpos", "sum"),
        daily_max=(KWH, "max"),
        daily_std=(KWH, "std"),
        n_zero=("_z", "sum"),
        n_negative=("_neg", "sum"),
        longest_flat_run=("_flat_len", "max"),
        longest_zero_run=("_zero_len", "max"),
        longest_unexplained_zero_run=("_uz_len", "max"),
        zero_explained=("_ez", "sum"),
    )
    agg["zero_unexplained"] = agg["n_zero"] - agg["zero_explained"]
    out = agg.reset_index()
    out["daily_std"] = out["daily_std"].fillna(0.0)
    out["n_missing"] = (SLOTS - out["n_readings"]).clip(lower=0).astype("int32")

    if not ev_day.empty:
        out = out.merge(ev_day, on=keys, how="left")
    if not pf_day.empty:
        out = out.merge(pf_day, on=keys, how="left")
    for c in ["n_events", "n_power_fail"] + [f"evt_{i}" for i in range(config.TOP_EVENT_DESCRIPTIONS)]:
        if c in out.columns:
            out[c] = out[c].fillna(0)
        else:
            out[c] = 0
    return out[BASE_COLUMNS + [f"evt_{i}" for i in range(config.TOP_EVENT_DESCRIPTIONS)]]


def assemble_daily(
    base: pd.DataFrame,
    segments: pd.DataFrame,
    start: str,
    end_exclusive: str,
) -> pd.DataFrame:
    """Build the full meter x day grid and add history/peer features.

    base: concatenated output of base_features_month (may be empty).
    segments: DataFrame with METER_CODE, segment_id.
    """
    start_ts = pd.Timestamp(start)
    end_ts = pd.Timestamp(end_exclusive)
    days = pd.date_range(start_ts, end_ts - pd.Timedelta(days=1), freq="D")

    seg = segments[[M, "segment_id"]].drop_duplicates(subset=[M])
    if base.empty:
        meters = seg[M].unique().tolist()
        daily = pd.DataFrame(columns=BASE_COLUMNS + ["segment_id", "hist_days",
                                                     "roll_median_28", "ratio_to_median",
                                                     "peer_ratio"])
    else:
        meters = np.union1d(base[M].unique(), seg[M].unique())
        grid = pd.MultiIndex.from_product([meters, days], names=[M, DAY]).to_frame(index=False)
        daily = grid.merge(base, on=[M, DAY], how="left")
        # grid problem fix: only days between a meter's first and last reading
        bounds = (
            base.groupby(M, sort=False)[DAY]
            .agg(first="min", last="max")
            .reset_index()
        )
        daily = daily.merge(bounds, on=M, how="inner")
        daily = daily[
            (daily[DAY] >= daily["first"]) & (daily[DAY] <= daily["last"])
        ].drop(columns=["first", "last"])
        num_cols = [c for c in daily.columns if c not in (M, DAY, "segment_id")]
        daily[num_cols] = daily[num_cols].fillna(0)
        daily["daily_std"] = daily["daily_std"].fillna(0.0)
        daily = daily.merge(seg, on=M, how="left")
        # days with no readings at all are fully missing
        daily["n_missing"] = (SLOTS - daily["n_readings"]).clip(lower=0).astype("int32")

    if daily.empty:
        return daily

    daily = daily.sort_values([M, DAY], kind="mergesort").reset_index(drop=True)
    has_data = (daily["n_readings"] > 0).astype("int32")
    daily["hist_days"] = (
        has_data.groupby(daily[M], sort=False).cumsum() - has_data
    )

    roll = (
        daily.groupby(M, sort=False)["daily_kwh"]
        .transform(lambda s: s.shift(1).rolling(28, min_periods=14).median())
    )
    daily["roll_median_28"] = roll
    with np.errstate(divide="ignore", invalid="ignore"):
        ratio = np.where(roll > 0, daily["daily_kwh"] / roll, np.nan)
    daily["ratio_to_median"] = ratio

    seg_med = daily.groupby(["segment_id", DAY], sort=False)["daily_kwh"].transform("median")
    has_seg = daily["segment_id"].notna()
    with np.errstate(divide="ignore", invalid="ignore"):
        peer = np.where((seg_med > 0) & has_seg, daily["daily_kwh"] / seg_med, np.nan)
    daily["peer_ratio"] = peer
    return daily
