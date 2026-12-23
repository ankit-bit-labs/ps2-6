"""Extra aggregate checks for Task 1 before sign-off. No IDs printed."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import duckdb
import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from common.safe import safe_print
from config import FEATURES_DIR, MODELS_DIR, PREPARED_DIR, REPORTS_DIR, TRAIN_END_EXCLUSIVE, TRAIN_START
from ps2.segmentation import train as segtrain

LOAD_ALL = str(PREPARED_DIR / "load_all.parquet").replace("\\", "/")
CONSUMER = str(PREPARED_DIR / "consumer_details.parquet").replace("\\", "/")
SEG = str(FEATURES_DIR / "segments_train.parquet").replace("\\", "/")
TRAIN_FEAT = str(FEATURES_DIR / "seg_train.parquet").replace("\\", "/")
FEATURES = segtrain.ALL_FEATURES


def median_profile() -> pd.DataFrame:
    feat = pd.read_parquet(TRAIN_FEAT)
    seg = pd.read_parquet(SEG)
    df = feat.merge(seg[["METER_CODE", "segment_id", "segment_name"]], on="METER_CODE")
    agg = df.groupby(["segment_id", "segment_name"])[FEATURES].median().reset_index()
    agg["n_members"] = df.groupby("segment_id").size().values
    ndr = df.groupby("segment_id")["night_day_ratio"]
    agg["ndr_p25"] = ndr.quantile(0.25).values
    agg["ndr_p75"] = ndr.quantile(0.75).values
    agg["ndr_max"] = ndr.max().values
    agg["ndr_mean"] = ndr.mean().values
    agg["zero_share_median"] = df.groupby("segment_id")["zero_share"].median().values
    return agg.rename(columns={"segment_id": "group"}).sort_values("group")


def hourly_profile() -> pd.DataFrame:
    p = pd.read_csv(REPORTS_DIR / "seg_load_profiles.csv")
    wd = p[p["day_type"] == "weekday"]
    return wd.groupby(["segment_name", "hour"])["avg_kw_per_member"].mean().reset_index()


def mix_top(seg_id_col="segment_id"):
    seg = pd.read_parquet(SEG)
    cons = pd.read_parquet(CONSUMER)
    df = seg.merge(cons, left_on="METER_CODE", right_on="meter_code", how="inner")
    df = df.rename(columns={"contract_load": "load_kw"})
    out = {}
    for dim, col in (("tariff", "tariff_category"), ("division", "division_description")):
        ct = df.groupby(["segment_id", col]).size().reset_index(name="n")
        ct["pct"] = 100 * ct["n"] / ct.groupby("segment_id")["n"].transform("sum")
        ct = ct.sort_values(["segment_id", "pct"], ascending=[True, False])
        top = ct.groupby("segment_id").head(3)
        out[dim] = top
    load = df.groupby("segment_id")["load_kw"].mean().rename("mean_load_kw").reset_index()
    return out["tariff"], out["division"], load, 100 * len(df) / len(seg)


def zero_runs(seg_id: int) -> dict:
    sql_totals = f"""
    WITH seg AS (SELECT METER_CODE, segment_id FROM read_parquet('{SEG}')),
    load AS (
      SELECT l.METER_CODE, l."Int-kWh-I" AS kwh,
             l.INTERVAL_END_TIME - INTERVAL '15 minutes' AS slot_start
      FROM read_parquet('{LOAD_ALL}') l JOIN seg s ON l.METER_CODE = s.METER_CODE
      WHERE s.segment_id = {seg_id}
        AND (l.INTERVAL_END_TIME - INTERVAL '15 minutes') >= '{TRAIN_START}'::TIMESTAMP
        AND (l.INTERVAL_END_TIME - INTERVAL '15 minutes') < '{TRAIN_END_EXCLUSIVE}'::TIMESTAMP
        AND l."Int-kWh-I" IS NOT NULL AND l."Int-kWh-I" >= 0
    ),
    mark AS (
      SELECT METER_CODE, kwh, slot_start,
        CASE WHEN kwh > 0 THEN 1 ELSE 0 END AS pos,
        CASE WHEN LAG(slot_start) OVER w IS NULL THEN 0
             WHEN slot_start - LAG(slot_start) OVER w > INTERVAL '15 minutes' THEN 1 ELSE 0 END AS gap
      FROM load WINDOW w AS (PARTITION BY METER_CODE ORDER BY slot_start)
    ),
    grp AS (
      SELECT *, SUM(pos + gap) OVER (PARTITION BY METER_CODE ORDER BY slot_start) AS rid FROM mark
    ),
    streaks AS (
      SELECT METER_CODE, rid, COUNT(*) FILTER (WHERE kwh = 0) AS zero_len
      FROM grp GROUP BY METER_CODE, rid HAVING COUNT(*) FILTER (WHERE kwh = 0) > 0
    )
    SELECT
      SUM(zero_len) AS total_zeros,
      SUM(CASE WHEN zero_len >= 8 THEN zero_len ELSE 0 END) AS zeros_in_ge8,
      SUM(CASE WHEN zero_len >= 16 THEN zero_len ELSE 0 END) AS zeros_in_ge16,
      COUNT(*) AS n_streaks,
      SUM(CASE WHEN zero_len >= 8 THEN 1 ELSE 0 END) AS n_streaks_ge8
    FROM streaks
    """
    con = duckdb.connect()
    try:
        tot = con.execute(sql_totals).fetchone()
        per_member = con.execute(f"""
        WITH seg AS (SELECT METER_CODE, segment_id FROM read_parquet('{SEG}')),
        load AS (
          SELECT l.METER_CODE, l."Int-kWh-I" AS kwh,
                 l.INTERVAL_END_TIME - INTERVAL '15 minutes' AS slot_start
          FROM read_parquet('{LOAD_ALL}') l JOIN seg s ON l.METER_CODE = s.METER_CODE
          WHERE s.segment_id = {seg_id}
            AND (l.INTERVAL_END_TIME - INTERVAL '15 minutes') >= '{TRAIN_START}'::TIMESTAMP
        AND (l.INTERVAL_END_TIME - INTERVAL '15 minutes') < '{TRAIN_END_EXCLUSIVE}'::TIMESTAMP
            AND l."Int-kWh-I" IS NOT NULL AND l."Int-kWh-I" >= 0
        ),
        mark AS (
          SELECT METER_CODE, kwh, slot_start,
            CASE WHEN kwh > 0 THEN 1 ELSE 0 END AS pos,
            CASE WHEN LAG(slot_start) OVER w IS NULL THEN 0
                 WHEN slot_start - LAG(slot_start) OVER w > INTERVAL '15 minutes' THEN 1 ELSE 0 END AS gap
          FROM load WINDOW w AS (PARTITION BY METER_CODE ORDER BY slot_start)
        ),
        grp AS (
          SELECT *, SUM(pos + gap) OVER (PARTITION BY METER_CODE ORDER BY slot_start) AS rid FROM mark
        ),
        streaks AS (
          SELECT METER_CODE, rid, COUNT(*) FILTER (WHERE kwh = 0) AS zero_len
          FROM grp GROUP BY METER_CODE, rid HAVING COUNT(*) FILTER (WHERE kwh = 0) > 0
        ),
        pm AS (SELECT METER_CODE, MAX(zero_len) AS longest FROM streaks GROUP BY METER_CODE)
        SELECT MIN(longest), MEDIAN(longest), QUANTILE_CONT(longest,0.95), MAX(longest), COUNT(*)
        FROM pm
        """).fetchone()
    finally:
        con.close()
    return {"total_zeros": int(tot[0]), "zeros_ge8": int(tot[1]), "zeros_ge16": int(tot[2]),
            "n_streaks": int(tot[3]), "n_streaks_ge8": int(tot[4]),
            "longest_min": int(per_member[0]), "longest_median": float(per_member[1]),
            "longest_p95": float(per_member[2]), "longest_max": int(per_member[3]),
            "n_members_with_zeros": int(per_member[4])}


def k5_analysis() -> dict:
    feat = pd.read_parquet(TRAIN_FEAT)
    scaler = joblib.load(MODELS_DIR / "segmentation.joblib")["scaler"]
    X = segtrain.scale(feat, scaler)
    km = KMeans(n_clusters=5, n_init=20, random_state=42).fit(X)
    d = feat.copy(); d["group"] = km.labels_
    sizes = d.groupby("group").size().sort_values()
    med = d.groupby("group")[FEATURES].median()
    cons = pd.read_parquet(CONSUMER)
    segmap = pd.read_parquet(SEG)[["METER_CODE", "segment_id"]]
    # tariff per member for K=5 groups
    dfc = d[["METER_CODE", "group"]].merge(cons, left_on="METER_CODE", right_on="meter_code", how="left")
    tariff = dfc.groupby(["group", "tariff_category"]).size().reset_index(name="n")
    tariff["pct"] = 100 * tariff["n"] / tariff.groupby("group")["n"].transform("sum")
    tariff = tariff.sort_values(["group", "pct"], ascending=[True, False])
    two_small = sizes.index[:2].tolist()
    rows = []
    for g in two_small:
        tt = tariff[tariff["group"] == g].head(3)
        rows.append({
            "group": int(g), "size": int(sizes[g]),
            "pct": round(100 * sizes[g] / len(d), 2),
            "median": {c: round(float(med.loc[g, c]), 4) for c in FEATURES},
            "top_tariff": tt[["tariff_category", "pct"]].to_dict("records"),
        })
    return {"sizes": sizes.to_dict(), "two_smallest": rows}


def main() -> None:
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    med = median_profile()
    print("Median profile per group (aggregates only):")
    safe_print(med)

    hr = hourly_profile()
    print("\nWeekday average kW per member by hour (aggregates only):")
    piv = hr.pivot_table(index="hour", columns="segment_name", values="avg_kw_per_member")
    safe_print(piv.round(3).reset_index())

    tariff, division, load, match = mix_top()
    mix_rows = []
    for gid, name in med.set_index("group")["segment_name"].items():
        for dim, tbl in (("tariff", tariff), ("division", division)):
            sub = tbl[tbl["segment_id"] == gid].head(3)
            for _, r in sub.iterrows():
                mix_rows.append({"segment_name": name, "dimension": dim,
                                 "category": r.iloc[1], "pct": round(float(r["pct"]), 2)})
    load_map = dict(zip(load["segment_id"], load["mean_load_kw"]))
    print(f"\nConsumer match: {match:.2f}%")
    for gid, name in med.set_index("group")["segment_name"].items():
        print(f"  {name}: mean contract load = {load_map.get(gid, float('nan')):.2f} kW")
        for dim in ("tariff", "division"):
            cats = [r for r in mix_rows if r["segment_name"] == name and r["dimension"] == dim]
            print("    " + dim + ": " + ", ".join(f"{c['category']} {c['pct']}%" for c in cats))

    # high-zero group = max median zero_share
    zid = int(med.loc[med["zero_share_median"].idxmax(), "group"])
    zname = med.loc[med["group"] == zid, "segment_name"].iloc[0]
    print(f"\nZero-run check for '{zname}' (group {zid}): power-fail windows for the "
          "training period are NOT available (only October test events exist), so "
          "explained-vs-unexplained zeros cannot be split; reporting run lengths only.")
    zr = zero_runs(zid)
    print("  zero-run aggregates:", zr)

    k5 = k5_analysis()
    print("\nK=5 group sizes:", k5["sizes"])
    for r in k5["two_smallest"]:
        print("  tiny group", r["group"], "size", r["size"], f"({r['pct']}%)",
              "median:", {k: round(v, 3) for k, v in r["median"].items()},
              "tariff:", r["top_tariff"])

    out = {"median_profile": med.to_dict("records"), "hourly_profile": piv.reset_index().to_dict("records"),
           "mix_rows": mix_rows, "mean_load_kw": load_map, "match_pct": match,
           "zero_group": {"segment_id": zid, "segment_name": zname, **zr}, "k5": k5}
    (REPORTS_DIR / "task1_checks.json").write_text(json.dumps(out, indent=2, default=str), encoding="utf-8")
    print("\nWrote", REPORTS_DIR / "task1_checks.json")


if __name__ == "__main__":
    main()
