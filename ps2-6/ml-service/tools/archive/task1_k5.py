"""Compute K=5 segmentation stats (medians, tariff/division, contract load,
peak hour, peak/avg, evening-peak share, evening flatness). Aggregates only.
Replicates train.py preprocessing exactly (log transform + scaler + KMeans n_init=20)."""
import sys
sys.path.insert(0, ".")

import json

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans

from common.safe import safe_print, safe_summary
from config import FEATURES_DIR, PREPARED_DIR, REPORTS_DIR
from ps2.segmentation import features as segfeat
from ps2.segmentation.train import ALL_FEATURES, fit_scaler, scale

K = 5


def consumer_frame():
    cd = pd.read_parquet(PREPARED_DIR / "consumer_details.parquet")
    low = {c.lower(): c for c in cd.columns}
    tariff = low.get("tariff_category") or next(c for c in cd.columns if "tariff" in c.lower())
    div = next((c for c in cd.columns if "division" in c.lower()), None)
    contract = (low.get("contract_kw") or low.get("contract_load")
                or next((c for c in cd.columns if "contract" in c.lower() and ("kw" in c.lower() or "load" in c.lower())), None))
    meter = low.get("meter_code") or next(c for c in cd.columns if "meter" in c.lower())
    return cd[[meter, tariff, div, contract]].rename(columns={
        meter: "METER_CODE", tariff: "tariff", div: "division", contract: "contract_kw"})


def top3(s):
    vc = s.value_counts(normalize=True) * 100
    return [{"value": str(k), "pct": round(float(v), 2)} for k, v in vc.head(3).items()]


def main():
    tf = segfeat.load_features("train")
    scaler = fit_scaler(tf)
    X = scale(tf, scaler)
    model = KMeans(n_clusters=K, n_init=20, random_state=42).fit(X)
    lab = model.labels_
    tf["segment_id"] = lab.astype(int)
    tf[["METER_CODE", "segment_id"]].to_parquet(FEATURES_DIR / "segments_k5_train.parquet", index=False)

    med = tf.groupby("segment_id")[ALL_FEATURES].median()
    n = tf["segment_id"].value_counts().sort_index()
    total = len(tf)

    cd = consumer_frame()
    j = tf[["METER_CODE", "segment_id"]].merge(cd, on="METER_CODE", how="left")

    rows = []
    for sid in sorted(n.index):
        sub = tf[tf.segment_id == sid]
        csub = j[j["segment_id"] == sid]
        rows.append({
            "group": int(sid), "n": int(n[sid]), "pct": round(100 * n[sid] / total, 2),
            "mean_kwh_med": round(float(med.loc[sid, "mean_kwh"]), 3),
            "p95_kwh_med": round(float(med.loc[sid, "p95_kwh"]), 3),
            "peak_to_avg_med": round(float(med.loc[sid, "peak_to_avg"]), 2),
            "evening_share_med": round(float(med.loc[sid, "evening_share"]), 3),
            "morning_share_med": round(float(med.loc[sid, "morning_share"]), 3),
            "night_day_med": round(float(med.loc[sid, "night_day_ratio"]), 3),
            "weekend_med": round(float(med.loc[sid, "weekend_ratio"]), 3),
            "zero_share_med": round(float(med.loc[sid, "zero_share"]), 3),
            "ndr_p25": round(float(sub["night_day_ratio"].quantile(0.25)), 3),
            "ndr_p75": round(float(sub["night_day_ratio"].quantile(0.75)), 3),
            "contract_load_mean": round(float(csub["contract_kw"].mean()), 2) if csub["contract_kw"].notna().any() else None,
            "tariffs": top3(csub["tariff"]), "divisions": top3(csub["division"]),
        })

    # Evening peak share + flatness from load_all.parquet (train window)
    import duckdb
    from config import TRAIN_END_EXCLUSIVE, TRAIN_START
    con = duckdb.connect()
    seg_path = str(FEATURES_DIR / "segments_k5_train.parquet").replace("\\", "/")
    load_path = str(PREPARED_DIR / "load_all.parquet").replace("\\", "/")
    q = f"""
        select s.segment_id as segment_id,
               extract(hour from (l."INTERVAL_END_TIME" - INTERVAL '15 minutes'))::int as hour,
               sum(l."Int-kWh-I") as kwh
        from read_parquet('{load_path}') l
        join read_parquet('{seg_path}') s on l.METER_CODE = s.METER_CODE
        where l."INTERVAL_END_TIME" >= '{TRAIN_START}'::timestamp
          and l."INTERVAL_END_TIME" < '{TRAIN_END_EXCLUSIVE}'::timestamp
        group by 1, 2
    """
    hh = con.execute(q).df()
    piv = hh.pivot(index="segment_id", columns="hour", values="kwh").reindex(columns=range(24), fill_value=0).fillna(0.0)
    for r in rows:
        sid = r["group"]
        prof = piv.loc[sid].reindex(range(24), fill_value=0).astype(float)
        r["peak_hour"] = int(prof.idxmax())
        ev = prof.loc[18:21]
        r["evening_hour_shares"] = [round(float(x), 3) for x in (ev / ev.sum()).tolist()] if ev.sum() > 0 else [0, 0, 0, 0]
        r["evening_flat_maxmin"] = round(float(ev.max() / max(ev.min(), 1e-9)), 2) if ev.sum() > 0 else None
    tot_ev = float(sum(piv.loc[s, 18:21].sum() for s in piv.index))
    for r in rows:
        sid = r["group"]
        r["evening_peak_share_pct"] = round(100 * float(piv.loc[sid, 18:21].sum() / tot_ev), 2) if tot_ev else None

    out = {"k": K, "n_members": int(total), "groups": rows}
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    (REPORTS_DIR / "k5_stats.json").write_text(json.dumps(out, indent=2), encoding="utf-8")
    show = []
    for r in rows:
        d = {k: v for k, v in r.items() if k not in ("tariffs", "divisions", "evening_hour_shares", "contract_load_mean")}
        d["sanctioned_kw"] = r["contract_load_mean"]
        show.append(d)
    safe_print(safe_summary(pd.DataFrame(show)))
    for r in rows:
        print(f"group {r['group']}: peak_hour={r['peak_hour']} evening_share_of_peak={r['evening_peak_share_pct']}% "
              f"evening hourly shares={r['evening_hour_shares']} (max/min={r['evening_flat_maxmin']})")
        print(f"   tariffs={r['tariffs']}")
        print(f"   divisions={r['divisions']}")


if __name__ == "__main__":
    main()
