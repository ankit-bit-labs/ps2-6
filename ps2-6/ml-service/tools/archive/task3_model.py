"""Task 3 final: LightGBM origin-based forecasts + validation report. No Oct preds."""
import sys
sys.path.insert(0, ".")

import json
from pathlib import Path

import duckdb
import numpy as np
import pandas as pd
import lightgbm as lgb

from common.safe import safe_print, safe_summary
from config import FEATURES_DIR, PREPARED_DIR, REPORTS_DIR

OUT = FEATURES_DIR / "task3"
FEATS = ["slot", "hour", "isodow", "dom", "month", "weekend", "days_since_origin",
         "prof28_slot", "prof28_wdslot", "prof90_slot", "mean28", "p95_28",
         "mean90", "trend", "zero_share_28", "contract_load", "segment", "tariff_code"]
TRAIN_FILES = [OUT / f"{m}_train.parquet" for m in
               ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"]]
VAL_FILES = [("A", "2026-07", OUT / "2026-07_val.parquet"), ("B", "2026-08", OUT / "2026-08_val.parquet")]
BASELINE_COLS = ["pA", "pA2", "pA3", "pB", "pC"]


def load_train():
    con = duckdb.connect()
    u = " union all by name ".join(
        f"select * from read_parquet('{str(p).replace(chr(92),'/')}')" for p in TRAIN_FILES)
    df = con.execute(f"select {','.join(FEATS)}, kwh, mean28 from ({u})").df()
    con.close()
    return df


def wape(a, p):
    a = np.asarray(a, float); p = np.asarray(p, float)
    d = np.abs(a).sum()
    return float(np.abs(a - p).sum() / d) if d else float("nan")


def mae(a, p):
    return float(np.mean(np.abs(np.asarray(a, float) - np.asarray(p, float))))


def baseline_preds(con, ym):
    """Origin-based baselines A2(56d wdslot), B(28d earlier), C(all-hist slot)."""
    t0 = f"{ym_add(ym)}-01"; t1 = f"{ym_add(ym,2)}-01"
    d56 = f"'{t0}'::timestamp - interval '56 days'"
    load = str(PREPARED_DIR / "load_all.parquet").replace("\\", "/")
    con.execute(f"""
        create or replace temp table bb as
        select METER_CODE, ("INTERVAL_END_TIME"-interval '15 minutes') slot_start,
               cast((extract(hour from ("INTERVAL_END_TIME"-interval '15 minutes'))*60
                     + extract(minute from ("INTERVAL_END_TIME"-interval '15 minutes')))/15 as int) slot,
               extract(isodow from ("INTERVAL_END_TIME"-interval '15 minutes'))::int isodow,
               cast("Int-kWh-I" as double) kwh
        from read_parquet('{load}')
        where "INTERVAL_END_TIME" >= '2025-09-01'::timestamp and "INTERVAL_END_TIME" < '{t1}'::timestamp
    """)
    con.execute(f"""
        create or replace temp table tgt as
        select * from bb where slot_start >= '{t0}'::timestamp and slot_start < '{t1}'::timestamp;
        create or replace temp table p56 as
        select METER_CODE, slot, isodow, avg(kwh) v from bb
        where slot_start >= {d56} and slot_start < '{t0}'::timestamp group by 1,2,3;
        create or replace temp table pc as
        select METER_CODE, slot, avg(kwh) v from bb
        where slot_start < '{t0}'::timestamp group by 1,2;
    """)
    df = con.execute(f"""
        select t.METER_CODE, t.slot_start,
               p56.v as pA2, pc.v as pC, h.kwh as pB
        from tgt t
        left join p56 on t.METER_CODE=p56.METER_CODE and t.slot=p56.slot and t.isodow=p56.isodow
        left join pc  on t.METER_CODE=pc.METER_CODE  and t.slot=pc.slot
        left join bb h on h.METER_CODE=t.METER_CODE and h.slot_start = t.slot_start - interval '28 days'
    """).df()
    df["slot_start"] = pd.to_datetime(df["slot_start"])
    return df


def ym_add(ym, k=1):
    y, m = int(ym[:4]), int(ym[5:7]); m += k; y += (m-1)//12; m=(m-1)%12+1
    return f"{y:04d}-{m:02d}"


class Eval:
    def __init__(self):
        self.reset()
    def reset(self):
        self.n = 0; self.sae = 0.0; self.sya = 0.0
        self.meter = {}          # meter -> [sae, sya]
        self.by_seg = {}; self.by_wdwe = {}; self.by_week = {}; self.by_hour = {}
        self.sys_t = {}; self.sys_p = {}   # slot_start -> [actual,pred] summed
        self.peak = {}           # date -> [act_val,act_hr,pred_val,pred_hr]
    def add(self, df, pred):
        a = df["kwh"].to_numpy(float); p = np.asarray(pred, float)
        self.n += len(df); self.sae += np.abs(a-p).sum(); self.sya += np.abs(a).sum()
        # per meter
        for m, idx in df.groupby("METER_CODE").indices.items():
            sa = np.abs(a[idx]-p[idx]).sum(); sy = np.abs(a[idx]).sum()
            cur = self.meter.get(m, [0.0,0.0]); self.meter[m] = [cur[0]+sa, cur[1]+sy]
        # breakdowns
        for key, col in [("seg","segment"),("wdwe","weekend"),("week",None),("hour",None)]:
            pass
        seg = df["segment"].to_numpy(); we = df["weekend"].to_numpy()
        wk = (df["days_since_origin"].to_numpy()//7)
        hr = df["hour"].to_numpy()
        def acc(store, k, sa, sy):
            cur = store.get(k, [0.0,0.0]); store[k] = [cur[0]+sa, cur[1]+sy]
        for k in np.unique(seg): acc(self.by_seg, int(k), np.abs(a[seg==k]-p[seg==k]).sum(), np.abs(a[seg==k]).sum())
        for k in np.unique(we): acc(self.by_wdwe, int(k), np.abs(a[we==k]-p[we==k]).sum(), np.abs(a[we==k]).sum())
        for k in np.unique(wk): acc(self.by_week, int(k), np.abs(a[wk==k]-p[wk==k]).sum(), np.abs(a[wk==k]).sum())
        pk = (hr>=18)&(hr<=21)
        acc(self.by_hour, "peak_18_21", np.abs(a[pk]-p[pk]).sum(), np.abs(a[pk]).sum())
        acc(self.by_hour, "all", np.abs(a-p).sum(), np.abs(a).sum())
        # system load per slot_start
        ss = df["slot_start"]
        tmp = pd.DataFrame({"ss": ss, "a": a, "p": p}).groupby("ss")[["a","p"]].sum()
        for t, r in tmp.iterrows():
            cur = self.sys_t.get(t, [0.0,0.0]); self.sys_t[t] = [cur[0]+r["a"], cur[1]+r["p"]]
        # daily peak (system): per date, peak slot by actual sum
        d = pd.DataFrame({"date": ss.dt.date, "ss": ss, "a": a, "p": p})
        for date, g in d.groupby("date"):
            ga = g.groupby("ss")[["a","p"]].sum()
            ia = ga["a"].idxmax(); ip = ga["p"].idxmax()
            cur = self.peak.get(date, [0.0,0,0.0,0])
            self.peak[date] = [cur[0]+ga.loc[ia,"a"], cur[1]+ (ia.hour*60+ia.minute), cur[2]+ga.loc[ip,"p"], cur[3]+(ip.hour*60+ip.minute)]
    def wape(self): return self.sae/self.sya if self.sya else float("nan")
    def report(self):
        mwap = [v[0]/v[1] for v in self.meter.values() if v[1]>0]
        res = {"wape": round(self.wape(),4), "mae": round(self.sae/self.n,5), "n": self.n,
               "per_meter_wape_median": round(float(np.median(mwap)),4) if mwap else None,
               "per_meter_wape_p95": round(float(np.percentile(mwap,95)),4) if mwap else None}
        res["by_segment"] = {str(k): round(v[0]/v[1],4) for k,v in sorted(self.by_seg.items()) if v[1]>0}
        res["weekday_vs_weekend"] = {str(k): round(v[0]/v[1],4) for k,v in sorted(self.by_wdwe.items())}
        res["by_week"] = {str(k): round(v[0]/v[1],4) for k,v in sorted(self.by_week.items())}
        res["peak_hours_18_21_wape"] = round(self.by_hour.get("peak_18_21",[0,1])[0]/max(self.by_hour.get("peak_18_21",[0,1])[1],1e-9),4)
        # system load WAPE
        sa = sum(v[0] for v in self.sys_t.values()); sp = sum(abs(v[0]-v[1]) for v in self.sys_t.values())
        res["system_load_wape"] = round(sp/sa,4) if sa else None
        # daily peak errors
        pv = [abs(v[0]-v[2]) for v in self.peak.values()]; ph = [abs(v[1]-v[3]) for v in self.peak.values()]
        res["daily_peak_value_mae"] = round(float(np.mean(pv)),4) if pv else None
        res["daily_peak_hour_mae_min"] = round(float(np.mean(ph)),2) if ph else None
        return res


def eval_model(model, target, df, mean28):
    X = df[FEATS].to_numpy(np.float32)
    pred = model.predict(X)
    if target == "ratio":
        pred = pred * mean28.to_numpy(np.float32)
    return np.clip(pred, 0, None)


def main():
    man = json.loads((OUT/"manifest.json").read_text())
    tmap = man["tariff_map"]
    train = load_train()
    print("train rows", len(train))
    y_raw = train["kwh"].to_numpy(np.float32)
    mean28 = np.nan_to_num(train["mean28"].to_numpy(np.float32), nan=0.0)
    ratio = y_raw / np.maximum(mean28, 1e-3)
    ratio = np.clip(np.nan_to_num(ratio, nan=0.0, posinf=100.0, neginf=0.0), 0.0, 100.0)
    Xtr = train[FEATS].to_numpy(np.float32)
    del train

    con = duckdb.connect()
    # baseline preds per val origin -> parquet
    for tag, ym, path in VAL_FILES:
        bp = baseline_preds(con, ym)
        bp.to_parquet(OUT/f"base_{ym}.parquet", index=False)

    params = dict(objective="regression", learning_rate=0.05, num_leaves=63,
                  min_data_in_leaf=200, feature_fraction=0.8, bagging_fraction=0.8,
                  bagging_freq=1, verbose=-1, num_threads=8)
    trials = [
        ("raw","l2",{}),("raw","l1",{}),
        ("ratio","l2",{}),("ratio","l1",{}),
        ("raw","l2",{"num_leaves":31,"learning_rate":0.08}),
        ("ratio","l2",{"num_leaves":127,"learning_rate":0.03}),
    ]
    results = {}
    best = None
    for ti,(tgt,obj,hp) in enumerate(trials,1):
        p = dict(params); p["objective"] = ("regression_l1" if obj=="l1" else "regression")
        p.update(hp)
        dtrain = lgb.Dataset(Xtr, label=(ratio if tgt=="ratio" else y_raw), free_raw_data=False)
        model = lgb.train(p, dtrain, num_boost_round=300)
        # eval on A and B
        evA, evB = Eval(), Eval()
        for tag, ym, path in VAL_FILES:
            df = pd.read_parquet(path)
            df["slot_start"] = pd.to_datetime(df["slot_start"])
            bp = pd.read_parquet(OUT/f"base_{ym}.parquet")
            df = df.merge(bp, on=["METER_CODE","slot_start"], how="left")
            df["pA"]=df["prof28_wdslot"]; df["pA3"]=df["prof28_slot"]
            df["mean28"]=df["mean28"].fillna(0.0)
            pred = eval_model(model, tgt, df, df["mean28"])
            (evA if tag=="A" else evB).add(df, pred)
            del df, bp, pred
        rA, rB = evA.report(), evB.report()
        avg = (rA["wape"]+rB["wape"])/2
        results[f"{tgt}-{obj}-{ti}"] = {"A":rA,"B":rB,"avg_wape":round(avg,4)}
        print(f"trial {ti} {tgt}/{obj} hp={hp}: WAPE A={rA['wape']} B={rB['wape']} avg={avg:.4f}")
        if best is None or avg < best[0]:
            best = (avg, tgt, obj, hp, model)
    # baseline comparison on validation (origin-based)
    base_rows=[]
    for bname,col in [("A","pA"),("A2","pA2"),("A3","pA3"),("B","pB"),("C","pC")]:
        evA,evB=Eval(),Eval()
        for tag,ym,path in VAL_FILES:
            df=pd.read_parquet(path); df["slot_start"]=pd.to_datetime(df["slot_start"])
            bp=pd.read_parquet(OUT/f"base_{ym}.parquet")
            df=df.merge(bp,on=["METER_CODE","slot_start"],how="left")
            df["pA"]=df["prof28_wdslot"]; df["pA3"]=df["prof28_slot"]
            p=df[col].fillna(df["prof28_slot"]).fillna(df["mean28"]).fillna(0).clip(lower=0)
            (evA if tag=="A" else evB).add(df,p.to_numpy(float))
            del df,bp,p
        rA,rB=evA.report(),evB.report()
        base_rows.append({"baseline":bname,"wape_A":rA["wape"],"wape_B":rB["wape"],"wape_avg":round((rA["wape"]+rB["wape"])/2,4),"mae_avg":round((rA["mae"]+rB["mae"])/2,5)})
        print("baseline",bname,rA["wape"],rB["wape"])
    bestkey=f"{best[1]}-{best[2]}-{trials.index((best[1],best[2],best[3]))+1}"
    out={"trials":results,"baselines":base_rows,"best":bestkey,
         "best_avg_wape":best[0],"best_target":best[1],"best_loss":best[2],"best_hp":best[3],
         "note":"Origin-based; no Oct preds; holidays empty; TEAMID placeholder."}
    (REPORTS_DIR/"task3_validation.json").write_text(json.dumps(out,indent=2,default=str),encoding="utf-8")
    print("BEST:",bestkey,"avg_wape",best[0])
    print("BASELINE TABLE:")
    safe_print(safe_summary(pd.DataFrame(base_rows)))
    bm = results[bestkey]
    print("BEST MODEL detail A:",json.dumps(bm["A"],default=str))
    print("BEST MODEL detail B:",json.dumps(bm["B"],default=str))


if __name__=="__main__":
    main()
