"""Task 3: build leakage-safe origin-based train/validation feature tables.

Origin = last day of month M. Features use only slot_start < first-of-(M+1).
Target = all intervals in month M+1. Train origins Nov-2025..Jun-2026 (sampled
meter-days, fixed seed, <= ~6M rows). Validation origins Jul-2026 (Aug) and
Aug-2026 (Sep), all rows. No October data, no holidays (list empty), no IDs as
features. Writes parquet parts under work/features/task3/.
"""
import sys
sys.path.insert(0, ".")

import json
from pathlib import Path

import duckdb
import numpy as np
import pandas as pd

from common.safe import safe_print, safe_summary
from config import FEATURES_DIR, MODELS_DIR, PREPARED_DIR, REPORTS_DIR

OUT = FEATURES_DIR / "task3"
OUT.mkdir(parents=True, exist_ok=True)
SEED = 42
MAX_ROWS = 6_000_000  # under the 8M cap for speed
TRAIN_ORIGINS = ["2025-11", "2025-12", "2026-01", "2026-02",
                 "2026-03", "2026-04", "2026-05", "2026-06"]
VAL_ORIGINS = ["2026-07", "2026-08"]  # targets Aug, Sep
FEATS = ["slot", "hour", "isodow", "dom", "month", "weekend", "days_since_origin",
         "prof28_slot", "prof28_wdslot", "prof90_slot", "mean28", "p95_28",
         "mean90", "trend", "zero_share_28", "contract_load", "segment", "tariff_code"]


def ym_add(ym: str, k: int = 1) -> str:
    y, m = int(ym[:4]), int(ym[5:7])
    m += k
    y += (m - 1) // 12
    m = (m - 1) % 12 + 1
    return f"{y:04d}-{m:02d}"


def build_base(con):
    load = str(PREPARED_DIR / "load_all.parquet").replace("\\", "/")
    con.execute(f"""
        create or replace table base as
        select METER_CODE,
               ("INTERVAL_END_TIME" - interval '15 minutes') as slot_start,
               cast((extract(hour from ("INTERVAL_END_TIME" - interval '15 minutes'))*60
                     + extract(minute from ("INTERVAL_END_TIME" - interval '15 minutes')))/15 as int) as slot,
               extract(isodow from ("INTERVAL_END_TIME" - interval '15 minutes'))::int as isodow,
               cast("Int-kWh-I" as double) as kwh
        from read_parquet('{load}')
        where "INTERVAL_END_TIME" >= '2025-09-01'::timestamp
          and "INTERVAL_END_TIME" < '2026-10-01'::timestamp
    """)


def meter_static(con):
    """METER_CODE -> tariff_code, contract_load, segment (Task1 K=5)."""
    cons = pd.read_parquet(PREPARED_DIR / "consumer_details.parquet")
    low = {c.lower(): c for c in cons.columns}
    mcol = low.get("meter_code") or next(c for c in cons.columns if "meter" in c.lower())
    tcol = low.get("tariff_category") or next(c for c in cons.columns if "tariff" in c.lower())
    ccol = (low.get("contract_load") or low.get("contract_kw")
            or next(c for c in cons.columns if "contract" in c.lower() and ("kw" in c.lower() or "load" in c.lower())))
    st = cons[[mcol, tcol, ccol]].rename(columns={mcol: "METER_CODE", tcol: "tariff", ccol: "contract_load"})
    # tariff -> int code (fit on all observed tariffs; stable ordering)
    tariffs = sorted(st["tariff"].dropna().astype(str).unique())
    tmap = {t: i for i, t in enumerate(tariffs)}
    st["tariff_code"] = st["tariff"].astype(str).map(tmap).fillna(-1).astype(int)
    # segment: prefer train map, fill missing via K=5 model on val features
    seg_train = pd.read_parquet(FEATURES_DIR / "segments_train.parquet")[["METER_CODE", "segment_id"]].rename(columns={"segment_id": "segment"})
    st = st.merge(seg_train, on="METER_CODE", how="left")
    missing = st["segment"].isna()
    if missing.any():
        try:
            bundle = __import__("joblib").load(MODELS_DIR / "segmentation.joblib")
            from ps2.segmentation.train import ALL_FEATURES, LOG_FEATURES, _log_transform, _matrix
            import numpy as np
            vf = pd.read_parquet(FEATURES_DIR / "seg_val.parquet")
            m = bundle["model"]; sc = bundle["scaler"]
            M = _matrix(vf); M2 = M.copy()
            for c in LOG_FEATURES:
                M2[c] = np.log1p(M[c].clip(lower=0))
            pred = m.predict(sc.transform(M2[ALL_FEATURES].astype(float)))
            vmap = pd.DataFrame({"METER_CODE": vf["METER_CODE"], "segment": pred.astype(int)})
            st = st.drop(columns=["segment"]).merge(
                pd.concat([seg_train.rename(columns={"segment": "segment"}), vmap]),
                on="METER_CODE", how="left")
        except Exception as e:
            print("segment fallback skipped:", e)
            st["segment"] = st.get("segment", -1)
    st["segment"] = st["segment"].fillna(-1).astype(int)
    st = st[["METER_CODE", "tariff_code", "contract_load", "segment"]]
    st = st.drop_duplicates("METER_CODE")  # avoid join fan-out (one row per meter)
    con.register("ms_df", st)
    con.execute("create or replace table meter_static as select * from ms_df")
    return tmap


def origin_tables(con, ym: str, sample: bool, seed: int):
    """Build feature+target table for one origin month ym (target = ym+1)."""
    t0 = f"{ym_add(ym)}-01"
    t1 = f"{ym_add(ym, 2)}-01"
    odate = (pd.Timestamp(t0) - pd.Timedelta(days=1)).date()  # origin date = last day of ym
    d28 = f"'{t0}'::timestamp - interval '28 days'"
    d90 = f"'{t0}'::timestamp - interval '90 days'"
    # sampled meter-days for train
    if sample:
        mds = con.execute(f"""
            select distinct METER_CODE, cast(slot_start as date) as d
            from base where slot_start >= '{t0}'::timestamp and slot_start < '{t1}'::timestamp
        """).df()
        rng = np.random.default_rng(seed)
        # quota: aim total <= MAX_ROWS across all origins
        frac = min(1.0, (MAX_ROWS / (len(TRAIN_ORIGINS) * 96)) / max(len(mds), 1))
        keep = rng.random(len(mds)) < frac
        samp = mds.loc[keep, ["METER_CODE", "d"]].reset_index(drop=True)
        con.register("samp_md", samp)  # registered view; used directly in the join below
        md_join = "join samp_md s on b.METER_CODE=s.METER_CODE and cast(b.slot_start as date)=s.d"
    else:
        md_join = ""
    # profile lookups
    con.execute(f"""
        create or replace temp table p28s as
        select METER_CODE, slot, avg(kwh) v from base
        where slot_start >= {d28} and slot_start < '{t0}'::timestamp group by 1,2;
        create or replace temp table p28w as
        select METER_CODE, slot, isodow, avg(kwh) v from base
        where slot_start >= {d28} and slot_start < '{t0}'::timestamp group by 1,2,3;
        create or replace temp table p90s as
        select METER_CODE, slot, avg(kwh) v from base
        where slot_start >= {d90} and slot_start < '{t0}'::timestamp group by 1,2;
        create or replace temp table sc28 as
        select METER_CODE, avg(kwh) mean28, quantile_cont(kwh,0.95) p95_28,
               avg(case when kwh=0 then 1.0 else 0.0 end) zero_share_28
        from base where slot_start >= {d28} and slot_start < '{t0}'::timestamp group by 1;
        create or replace temp table sc90 as
        select METER_CODE, avg(kwh) mean90 from base
        where slot_start >= {d90} and slot_start < '{t0}'::timestamp group by 1;
    """)
    q = f"""
        create or replace temp table feat as
        select b.METER_CODE, b.slot_start, b.slot, b.kwh,
               extract(hour from b.slot_start)::int as hour,
               b.isodow, day(b.slot_start)::int as dom, month(b.slot_start)::int as month,
               case when b.isodow>=6 then 1 else 0 end as weekend,
               (cast(b.slot_start as date) - date '{odate}')::int as days_since_origin,
               p28s.v as prof28_slot, p28w.v as prof28_wdslot, p90s.v as prof90_slot,
               sc28.mean28, sc28.p95_28, sc28.zero_share_28, sc90.mean90,
               (sc28.mean28 - sc90.mean90)/nullif(sc90.mean90,0) as trend,
               ms.contract_load, ms.segment, ms.tariff_code
        from base b
        {md_join}
        left join p28s on b.METER_CODE=p28s.METER_CODE and b.slot=p28s.slot
        left join p28w on b.METER_CODE=p28w.METER_CODE and b.slot=p28w.slot and b.isodow=p28w.isodow
        left join p90s on b.METER_CODE=p90s.METER_CODE and b.slot=p90s.slot
        left join sc28 on b.METER_CODE=sc28.METER_CODE
        left join sc90 on b.METER_CODE=sc90.METER_CODE
        left join meter_static ms on b.METER_CODE=ms.METER_CODE
        where b.slot_start >= '{t0}'::timestamp and b.slot_start < '{t1}'::timestamp
    """
    con.execute(q)
    tag = ym
    path = OUT / f"{tag}_{'train' if sample else 'val'}.parquet"
    con.execute(f"copy (select * from feat) to '{str(path).replace(chr(92),'/')}' (format parquet)")
    n = con.execute("select count(*) from feat").fetchone()[0]
    return path, int(n), tmap_global


def main():
    con = duckdb.connect()
    build_base(con)
    global tmap_global
    tmap_global = meter_static(con)
    manifest = []
    total_train = 0
    for ym in TRAIN_ORIGINS:
        path, n, _ = origin_tables(con, ym, sample=True, seed=SEED)
        total_train += n
        manifest.append({"origin": ym, "split": "train", "rows": n, "file": path.name})
        print(f"train origin {ym}: {n} rows")
    for ym in VAL_ORIGINS:
        path, n, _ = origin_tables(con, ym, sample=False, seed=SEED)
        manifest.append({"origin": ym, "split": "val", "rows": n, "file": path.name})
        print(f"val origin {ym}: {n} rows")
    print("total train rows:", total_train)
    (OUT / "manifest.json").write_text(json.dumps({"tariff_map": tmap_global, "files": manifest}, indent=2), encoding="utf-8")
    safe_print(safe_summary(pd.DataFrame(manifest)))


if __name__ == "__main__":
    main()
