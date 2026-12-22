"""Peak/load-pattern analytics and consumer-mix comparison for segments."""
from __future__ import annotations

from pathlib import Path

import duckdb
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
from scipy.stats import chi2_contingency

from common.safe import safe_print
from config import (
    CONSUMER_DIVISION_COLUMN,
    CONSUMER_LOAD_COLUMN,
    CONSUMER_METER_COLUMN,
    CONSUMER_TARIFF_COLUMN,
    FEATURES_DIR,
    PREPARED_DIR,
    REPORTS_DIR,
    TRAIN_END_EXCLUSIVE,
    TRAIN_START,
)

LOAD_ALL = str(PREPARED_DIR / "load_all.parquet").replace("\\", "/")
CONSUMER = str(PREPARED_DIR / "consumer_details.parquet").replace("\\", "/")
SEG_PATH = str(FEATURES_DIR / "segments_train.parquet").replace("\\", "/")

PROFILE_SQL = """
WITH seg AS (SELECT * FROM read_parquet(?, union_by_name=true)),
load AS (
    SELECT METER_CODE, "Int-kWh-I" AS kwh,
           INTERVAL_END_TIME - INTERVAL '15 minutes' AS slot_start
    FROM read_parquet(?, union_by_name=true)
),
j AS (
    SELECT s.segment_id, s.segment_name, l.kwh,
           CAST((EXTRACT(EPOCH FROM l.slot_start) % 86400) / 900 AS INTEGER) AS slot,
           CASE WHEN ISODOW(l.slot_start) >= 6 THEN 'weekend' ELSE 'weekday' END AS day_type
    FROM load l JOIN seg s ON l.METER_CODE = s.METER_CODE
    WHERE l.slot_start >= ?::TIMESTAMP AND l.slot_start < ?::TIMESTAMP
      AND l.kwh IS NOT NULL AND l.kwh >= 0
)
SELECT segment_id, segment_name, day_type, slot,
       AVG(kwh) AS avg_kwh, SUM(kwh) AS sum_kwh, COUNT(*) AS n_readings
FROM j GROUP BY segment_id, segment_name, day_type, slot
ORDER BY segment_id, day_type, slot
"""


def _scalar(con, sql, params):
    return con.execute(sql, params).fetchone()


def _chi_square(group_col: str, cat_col: str, df: pd.DataFrame) -> dict:
    counts = df.groupby([group_col, cat_col]).size().reset_index(name="n")
    # merge cells with fewer than 20 members into 'other'
    counts["cat_adj"] = counts.apply(
        lambda r: r[cat_col] if r["n"] >= 20 else "other", axis=1
    )
    ct = counts.pivot_table(index=group_col, columns="cat_adj", values="n",
                            aggfunc="sum", fill_value=0)
    ct = ct.loc[:, (ct > 0).any(axis=0)]
    if ct.shape[0] < 2 or ct.shape[1] < 2:
        return {"chi2": None, "p_value": None, "cramers_v": None, "note": "not enough categories"}
    chi2, p, _, _ = chi2_contingency(ct.values)
    n = ct.values.sum()
    k = min(ct.shape) - 1
    v = float((chi2 / (n * k)) ** 0.5) if k > 0 else 0.0
    return {"chi2": float(chi2), "p_value": float(p), "cramers_v": v}


def run_analytics(names_map: dict[int, str]) -> dict:
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    con = duckdb.connect()
    try:
        prof = con.execute(PROFILE_SQL, [SEG_PATH, LOAD_ALL, TRAIN_START, TRAIN_END_EXCLUSIVE]).df()
        days = con.execute(
            """
            SELECT
              COUNT(DISTINCT CASE WHEN ISODOW(slot_start) < 6 THEN CAST(slot_start AS DATE) END) AS n_weekdays,
              COUNT(DISTINCT CASE WHEN ISODOW(slot_start) >= 6 THEN CAST(slot_start AS DATE) END) AS n_weekends
            FROM (
              SELECT INTERVAL_END_TIME - INTERVAL '15 minutes' AS slot_start
              FROM read_parquet(?, union_by_name=true)
              WHERE INTERVAL_END_TIME - INTERVAL '15 minutes' >= ?::TIMESTAMP
                AND INTERVAL_END_TIME - INTERVAL '15 minutes' <  ?::TIMESTAMP
            )
            """,
            [LOAD_ALL, TRAIN_START, TRAIN_END_EXCLUSIVE],
        ).fetchone()
        n_members = con.execute(
            "SELECT segment_id, COUNT(*) AS n FROM read_parquet(?) GROUP BY segment_id",
            [SEG_PATH],
        ).df()
        evening = con.execute(
            """
            WITH seg AS (SELECT * FROM read_parquet(?, union_by_name=true)),
            load AS (
              SELECT METER_CODE, "Int-kWh-I" AS kwh,
                     INTERVAL_END_TIME - INTERVAL '15 minutes' AS slot_start
              FROM read_parquet(?, union_by_name=true)
              WHERE INTERVAL_END_TIME - INTERVAL '15 minutes' >= ?::TIMESTAMP
                AND INTERVAL_END_TIME - INTERVAL '15 minutes' <  ?::TIMESTAMP
                AND "Int-kWh-I" IS NOT NULL AND "Int-kWh-I" >= 0
            )
            SELECT s.segment_id, SUM(l.kwh) AS evening_kwh
            FROM load l JOIN seg s ON l.METER_CODE = s.METER_CODE
            WHERE EXTRACT(HOUR FROM l.slot_start) BETWEEN 18 AND 21
            GROUP BY s.segment_id
            """,
            [SEG_PATH, LOAD_ALL, TRAIN_START, TRAIN_END_EXCLUSIVE],
        ).df()
        total_evening = float(evening["evening_kwh"].sum())
    finally:
        con.close()

    n_weekdays, n_weekends = int(days[0]), int(days[1])
    days_map = {"weekday": n_weekdays, "weekend": n_weekends}
    mem_map = dict(zip(n_members["segment_id"], n_members["n"]))
    eve_map = dict(zip(evening["segment_id"], evening["evening_kwh"]))

    prof["segment_name"] = prof["segment_id"].map(lambda i: names_map.get(int(i), str(i)))
    prof["avg_kw_per_member"] = prof["avg_kwh"] * 4.0
    prof["group_total_kwh_per_day"] = prof.apply(
        lambda r: r["sum_kwh"] / max(days_map.get(r["day_type"], 1), 1), axis=1
    )
    prof["group_total_kw_per_day"] = prof["group_total_kwh_per_day"] * 4.0
    prof["n_members"] = prof["segment_id"].map(mem_map)

    prof_out = prof[["segment_name", "day_type", "slot", "avg_kwh", "avg_kw_per_member",
                     "group_total_kwh_per_day", "group_total_kw_per_day",
                     "n_readings", "n_members"]].copy()
    prof_out.insert(3, "hour", (prof_out["slot"] // 4).astype(int))
    prof_out = prof_out[["segment_name", "day_type", "slot", "hour", "avg_kwh",
                         "avg_kw_per_member", "group_total_kwh_per_day",
                         "group_total_kw_per_day", "n_readings", "n_members"]]
    prof_out.to_csv(REPORTS_DIR / "seg_load_profiles.csv", index=False)

    # Per-group peak summary (weekday profile).
    wd = prof[prof["day_type"] == "weekday"].copy()
    summary_rows = []
    for sid, g in wd.groupby("segment_id"):
        g = g.sort_values("slot")
        peak = g.loc[g["avg_kw_per_member"].idxmax()]
        avg_kw = float(g["avg_kw_per_member"].mean())
        peak_kw = float(peak["avg_kw_per_member"])
        seg_total_kwh = float(g["sum_kwh"].sum()) * (n_weekdays / max(n_weekdays, 1))  # sum over all weekday slots
        # total daily energy per member for ratio context
        eve_kwh = float(eve_map.get(sid, 0.0))
        summary_rows.append({
            "group": int(sid),
            "segment_name": names_map.get(int(sid), str(sid)),
            "n_members": int(mem_map.get(sid, 0)),
            "peak_hour": int(peak["slot"] // 4),
            "peak_minute": int((peak["slot"] % 4) * 15),
            "peak_load_kw_per_member": peak_kw,
            "avg_load_kw_per_member": avg_kw,
            "peak_to_avg": peak_kw / avg_kw if avg_kw > 0 else float("nan"),
            "evening_kwh_total": eve_kwh,
            "share_of_evening_peak_pct": 100.0 * eve_kwh / total_evening if total_evening else float("nan"),
        })
    summary = pd.DataFrame(summary_rows).sort_values("group")
    summary.to_csv(REPORTS_DIR / "seg_peak_tables.csv", index=False)

    # Charts.
    _plot_profiles(prof, names_map)
    _plot_peak_drivers(summary)

    # Consumer mix.
    mix_df, link_pct, tariff_res, div_res = _consumer_mix(names_map)
    mix_df.to_csv(REPORTS_DIR / "seg_consumer_mix.csv", index=False)

    peak_driver = summary.loc[summary["share_of_evening_peak_pct"].idxmax(), "segment_name"] if len(summary) else ""
    result = {
        "peak_tables": str(REPORTS_DIR / "seg_peak_tables.csv"),
        "load_profiles_csv": str(REPORTS_DIR / "seg_load_profiles.csv"),
        "load_profiles_png": str(REPORTS_DIR / "seg_load_profiles.png"),
        "peak_drivers_png": str(REPORTS_DIR / "seg_peak_drivers.png"),
        "consumer_mix_csv": str(REPORTS_DIR / "seg_consumer_mix.csv"),
        "main_peak_driver": peak_driver,
        "evening_peak_shares": summary[["segment_name", "share_of_evening_peak_pct"]].to_dict("records"),
        "matched_to_consumer_pct": link_pct,
        "tariff_test": tariff_res,
        "division_test": div_res,
    }
    print("Peak analytics (aggregates only):")
    safe_print(summary[["group", "segment_name", "n_members", "peak_hour", "peak_load_kw_per_member",
                        "peak_to_avg", "share_of_evening_peak_pct"]])
    print(f"Main evening-peak driver: {peak_driver}")
    print(f"Consumer link match: {link_pct:.2f}%")
    print(f"Tariff test: chi2={tariff_res.get('chi2')}, p={tariff_res.get('p_value')}, V={tariff_res.get('cramers_v')}")
    print(f"Division test: chi2={div_res.get('chi2')}, p={div_res.get('p_value')}, V={div_res.get('cramers_v')}")
    return result


def group_stats() -> list[dict]:
    """Per-group median profile + tariff/division mix + evening-peak shape.

    Aggregates only; reads segments_train.parquet, seg_train.parquet,
    consumer_details.parquet and load_all.parquet. Returns a list of dicts.
    """
    from ps2.segmentation import features as segfeat
    from ps2.segmentation.train import ALL_FEATURES

    seg = pd.read_parquet(SEG_PATH)
    feat = pd.read_parquet(segfeat.feature_path("train"))
    j = seg.merge(feat, on="METER_CODE", how="inner")
    med = j.groupby("segment_id")[ALL_FEATURES].median()
    n = j["segment_id"].value_counts().sort_index()
    total = int(n.sum())

    cons = pd.read_parquet(CONSUMER)
    c = cons.rename(columns={
        CONSUMER_METER_COLUMN: "METER_CODE",
        CONSUMER_TARIFF_COLUMN: "tariff",
        CONSUMER_DIVISION_COLUMN: "division",
        CONSUMER_LOAD_COLUMN: "contract_kw",
    })[["METER_CODE", "tariff", "division", "contract_kw"]]
    jc = j[["METER_CODE", "segment_id"]].merge(c, on="METER_CODE", how="left")

    con = duckdb.connect()
    try:
        hh = con.execute(
            """
            SELECT s.segment_id AS segment_id,
                   CAST(EXTRACT(HOUR FROM (l."INTERVAL_END_TIME" - INTERVAL '15 minutes')) AS INTEGER) AS hour,
                   SUM(l."Int-kWh-I") AS kwh
            FROM read_parquet(?, union_by_name=true) l
            JOIN read_parquet(?, union_by_name=true) s ON l.METER_CODE = s.METER_CODE
            WHERE l."INTERVAL_END_TIME" >= ?::TIMESTAMP
              AND l."INTERVAL_END_TIME" <  ?::TIMESTAMP
            GROUP BY 1, 2
            """,
            [LOAD_ALL, SEG_PATH, TRAIN_START, TRAIN_END_EXCLUSIVE],
        ).df()
    finally:
        con.close()
    piv = (hh.pivot(index="segment_id", columns="hour", values="kwh")
             .reindex(columns=range(24), fill_value=0.0).fillna(0.0))
    tot_ev = float(sum(piv.loc[s, 18:21].sum() for s in piv.index)) if len(piv) else 0.0

    rows = []
    for sid in sorted(int(x) for x in n.index):
        csub = jc[jc["segment_id"] == sid]
        prof = piv.loc[sid].reindex(range(24), fill_value=0.0).astype(float) if sid in piv.index else pd.Series(0.0, index=range(24))
        ev = prof.loc[18:21]
        rows.append({
            "group": sid,
            "n": int(n[sid]),
            "pct": round(100.0 * n[sid] / total, 2),
            **{f"{f}_med": round(float(med.loc[sid, f]), 6) for f in ALL_FEATURES},
            "contract_load_mean": (round(float(csub["contract_kw"].mean()), 2)
                                   if csub["contract_kw"].notna().any() else None),
            "tariffs": _top3(csub["tariff"]),
            "divisions": _top3(csub["division"]),
            "peak_hour": int(prof.idxmax()),
            "evening_hour_shares": ([round(float(x), 3) for x in (ev / ev.sum()).tolist()]
                                    if ev.sum() > 0 else [0, 0, 0, 0]),
            "evening_flat_maxmin": (round(float(ev.max() / max(ev.min(), 1e-9)), 2)
                                    if ev.sum() > 0 else None),
            "evening_peak_share_pct": (round(100.0 * float(ev.sum() / tot_ev), 2) if tot_ev else None),
        })
    return rows


def _top3(s: pd.Series) -> list[dict]:
    vc = s.value_counts(normalize=True) * 100
    return [{"value": str(k), "pct": round(float(v), 2)} for k, v in vc.head(3).items()]


def _plot_profiles(prof: pd.DataFrame, names_map: dict[int, str]) -> None:
    wd = prof[prof["day_type"] == "weekday"]
    pivot = wd.pivot_table(index="slot", columns="segment_name",
                           values="avg_kw_per_member", aggfunc="mean")
    hours = (pivot.index / 4.0)
    fig, ax = plt.subplots(figsize=(10, 5))
    for col in pivot.columns:
        ax.plot(hours, pivot[col], label=col, linewidth=1.5)
    ax.set_xlabel("Hour of day")
    ax.set_ylabel("Average kW per member (kWh per 15 min × 4)")
    ax.set_title("Weekday 24-hour load profile by segment")
    ax.set_xlim(0, 24)
    ax.grid(True, alpha=0.3)
    ax.legend(fontsize=8)
    fig.tight_layout()
    fig.savefig(REPORTS_DIR / "seg_load_profiles.png", dpi=150)
    plt.close(fig)


def _plot_peak_drivers(summary: pd.DataFrame) -> None:
    fig, ax = plt.subplots(figsize=(8, 4))
    ax.bar(summary["segment_name"], summary["share_of_evening_peak_pct"], color="tab:blue")
    ax.set_ylabel("Share of evening peak (%)")
    ax.set_xlabel("Segment")
    ax.set_title("Which segments drive the 18:00-21:59 evening peak")
    ax.tick_params(axis="x", rotation=30)
    fig.tight_layout()
    fig.savefig(REPORTS_DIR / "seg_peak_drivers.png", dpi=150)
    plt.close(fig)


def _consumer_mix(names_map: dict[int, str]):
    seg = pd.read_parquet(SEG_PATH)
    cons = pd.read_parquet(CONSUMER)
    df = seg.merge(cons, left_on="METER_CODE", right_on="meter_code", how="inner")
    matched_pct = 100.0 * len(df) / max(len(seg), 1)
    df = df.rename(columns={"contract_load": "load_kw", "tariff_category": "tariff",
                            "division_description": "division"})
    df["group"] = df["segment_id"].astype(int)
    df["segment_name"] = df["group"].map(lambda i: names_map.get(i, str(i)))

    rows = []
    for dim, col in (("tariff", "tariff"), ("division", "division")):
        counts = df.groupby(["group", "segment_name", col]).size().reset_index(name="n")
        counts["cat_adj"] = counts.apply(lambda r: r[col] if r["n"] >= 20 else "other", axis=1)
        tot = counts.groupby("group")["n"].transform("sum")
        counts["pct"] = 100.0 * counts["n"] / tot
        for _, r in counts.iterrows():
            rows.append({"group": int(r["group"]), "segment_name": r["segment_name"],
                         "dimension": dim, "category": r["cat_adj"],
                         "pct": round(float(r["pct"]), 2), "n_members": int(r["n"])})
        # mean load per group (separate, not a mix)
    load_mean = df.groupby(["group", "segment_name"])["load_kw"].mean().reset_index()
    for _, r in load_mean.iterrows():
        rows.append({"group": int(r["group"]), "segment_name": r["segment_name"],
                     "dimension": "mean_load", "category": "kw", "pct": round(float(r["load_kw"]), 3),
                     "n_members": int((df["group"] == r["group"]).sum())})

    mix = pd.DataFrame(rows)
    tariff_res = _chi_square("group", "tariff", df)
    div_res = _chi_square("group", "division", df)
    return mix, matched_pct, tariff_res, div_res
