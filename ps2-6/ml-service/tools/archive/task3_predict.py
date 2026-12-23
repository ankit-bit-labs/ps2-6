"""Task 3 final: ablation, retrain incl Jul/Aug, October preds + checks + aggregates."""
import sys, json, re
sys.path.insert(0, "."); sys.path.insert(0, "tools")
import duckdb, joblib, numpy as np, pandas as pd, lightgbm as lgb
from config import FEATURES_DIR, MODELS_DIR, PREPARED_DIR, REPORTS_DIR, SUBMISSIONS_DIR
from task3_model import Eval, FEATS, OUT, VAL_FILES

SEED=42
TRAIN_M=["2025-11","2025-12","2026-01","2026-02","2026-03","2026-04","2026-05","2026-06"]
NEW_M=["2026-07","2026-08"]
PARAMS=dict(objective="regression_l1",learning_rate=0.05,num_leaves=63,min_data_in_leaf=200,
            feature_fraction=0.8,bagging_fraction=0.8,bagging_freq=1,verbose=-1,num_threads=8)
NR=300
PROF=["prof28_slot","prof28_wdslot","prof90_slot","mean28","p95_28","mean90","trend","zero_share_28"]

def ym_add(ym,k=1):
    y,m=int(ym[:4]),int(ym[5:7]);m+=k;y+=(m-1)//12;m=(m-1)%12+1;return f"{y:04d}-{m:02d}"

def union_df(paths, cols):
    con=duckdb.connect()
    u=" union all by name ".join(f"select * from read_parquet('{str(p).replace(chr(92),'/')}')" for p in paths)
    df=con.execute(f"select {','.join(cols)} from ({u})").df();con.close();return df

def sample_md(df,target,seed=SEED):
    df=df.copy();df["d"]=df["slot_start"].dt.date
    k=df[["METER_CODE","d"]].drop_duplicates().reset_index(drop=True)
    rng=np.random.default_rng(seed);frac=min(1.0,target/max(len(df),1))
    keep=k.loc[rng.random(len(k))<frac,["METER_CODE","d"]]
    return df.merge(keep,on=["METER_CODE","d"],how="inner").drop(columns=["d"])

def eval_wape(model,feats,ym):
    df=pd.read_parquet(OUT/f"{ym}_val.parquet")
    df["slot_start"]=pd.to_datetime(df["slot_start"])
    X=df[feats].to_numpy(np.float32);p=np.clip(model.predict(X),0,None)
    a=df["kwh"].to_numpy(float)
    return float(np.abs(a-p).sum()/np.abs(a).sum())

def main():
    # 1) ablation without segment
    tr=union_df([OUT/f"{m}_train.parquet" for m in TRAIN_M],FEATS+["kwh"])
    y=tr["kwh"].to_numpy(np.float32);FA=[f for f in FEATS if f!="segment"]
    Xa=tr[FA].to_numpy(np.float32);del tr
    ma=lgb.train(PARAMS,lgb.Dataset(Xa,label=y,free_raw_data=False),num_boost_round=NR)
    aA,aB=eval_wape(ma,FA,"2026-07"),eval_wape(ma,FA,"2026-08")
    avg=(aA+aB)/2;print(f"ABLATION no-seg A={aA:.4f} B={aB:.4f} avg={avg:.4f} (seg avg 0.2972)")
    use_seg=not(abs(avg-0.2972)<=0.003);FF=FEATS if use_seg else FA
    print("USE_SEGMENT",use_seg,"nfeat",len(FF));del ma,Xa,y
    # 2) final train = 8 origins + ~1M rows each from Jul/Aug
    base=union_df([OUT/f"{m}_train.parquet" for m in TRAIN_M],FEATS+["kwh"])
    adds=[]
    for ym in NEW_M:
        d=pd.read_parquet(OUT/f"{ym}_val.parquet");s=sample_md(d,1_000_000);adds.append(s[FEATS+["kwh"]]);del d,s
        print("add",ym,len(adds[-1]))
    fin=pd.concat([base]+adds,ignore_index=True);del base,adds
    print("final rows",len(fin))
    y=fin["kwh"].to_numpy(np.float32);X=fin[FF].to_numpy(np.float32);del fin
    model=lgb.train(PARAMS,lgb.Dataset(X,label=y,free_raw_data=False),num_boost_round=NR);del X,y
    joblib.dump({"model":model,"features":FF,"target":"raw_kwh","objective":"l1","origin":"2026-09-30","use_segment":use_seg},MODELS_DIR/"demand_forecast.joblib")
    # fallback medians from Sep (pre-Oct) val parquet
    fb=pd.read_parquet(OUT/"2026-08_val.parquet",columns=["segment","tariff_code"]+PROF)
    gm={c:float(fb[c].median()) for c in PROF}
    segm=fb.groupby("segment")[PROF].median();tarm=fb.groupby("tariff_code")[PROF].median()
    # 3) October features + predict
    con=duckdb.connect();load=str(PREPARED_DIR/"load_all.parquet").replace("\\","/")
    T0="2026-10-01";d28=f"'{T0}'::timestamp - interval '28 days'";d90=f"'{T0}'::timestamp - interval '90 days'"
    con.execute(f"""create or replace table base as select METER_CODE,("INTERVAL_END_TIME"-interval '15 minutes') slot_start,
      cast((extract(hour from ("INTERVAL_END_TIME"-interval '15 minutes'))*60+extract(minute from ("INTERVAL_END_TIME"-interval '15 minutes')))/15 as int) slot,
      extract(isodow from ("INTERVAL_END_TIME"-interval '15 minutes'))::int isodow,cast("Int-kWh-I" as double) kwh
      from read_parquet('{load}') where "INTERVAL_END_TIME">='2025-09-01'::timestamp and "INTERVAL_END_TIME"<'2026-11-01'::timestamp""")
    look={}
    for name,win in [("p28s",d28),("p90s",d90)]:
        look[name]=con.execute(f"select METER_CODE,slot,avg(kwh) v from base where slot_start>={win} and slot_start<'{T0}'::timestamp group by 1,2").df()
    look["p28w"]=con.execute(f"select METER_CODE,slot,isodow,avg(kwh) v from base where slot_start>={d28} and slot_start<'{T0}'::timestamp group by 1,2,3").df()
    look["sc28"]=con.execute(f"select METER_CODE,avg(kwh) mean28,quantile_cont(kwh,0.95) p95_28,avg(case when kwh=0 then 1.0 else 0.0 end) zero_share_28 from base where slot_start>={d28} and slot_start<'{T0}'::timestamp group by 1").df()
    look["sc90"]=con.execute(f"select METER_CODE,avg(kwh) mean90 from base where slot_start>={d90} and slot_start<'{T0}'::timestamp group by 1").df()
    # meter static
    import task3_build as tb
    tb.meter_static(con);ms=con.execute("select * from meter_static").df();con.close()
    tk=pd.read_parquet(PREPARED_DIR/"test_keys.parquet");tk=tk.rename(columns={"INTERVAL_END_TIME":"iet"})
    ss=tk["iet"]-pd.Timedelta(minutes=15)
    tk["slot_start"]=ss;tk["slot"]=((ss.dt.hour*60+ss.dt.minute)//15).astype(int)
    tk["isodow"]=ss.dt.isocalendar().weekday.astype(int);tk["dom"]=ss.dt.day;tk["month"]=ss.dt.month
    tk["weekend"]=(tk["isodow"]>=6).astype(int);tk["days_since_origin"]=(ss.dt.normalize()-pd.Timestamp("2026-09-30")).dt.days.astype(int)
    octd=tk.merge(look["p28s"].rename(columns={"v":"prof28_slot"}),on=["METER_CODE","slot"],how="left")\
           .merge(look["p28w"].rename(columns={"v":"prof28_wdslot"}),on=["METER_CODE","slot","isodow"],how="left")\
           .merge(look["p90s"].rename(columns={"v":"prof90_slot"}),on=["METER_CODE","slot"],how="left")\
           .merge(look["sc28"],on="METER_CODE",how="left").merge(look["sc90"],on="METER_CODE",how="left")\
           .merge(ms,on="METER_CODE",how="left")
    cold=int(octd["prof28_slot"].isna().groupby(octd["METER_CODE"]).any().sum())
    octd["trend"]=(octd["mean28"]-octd["mean90"])/octd["mean90"].replace(0,np.nan)
    # cold-start fill: segment median -> tariff median -> global
    for c in PROF:
        sv=octd["segment"].map(segm[c]);tv=octd["tariff_code"].map(tarm[c])
        octd[c]=octd[c].fillna(sv).fillna(tv).fillna(gm[c])
    octd[FF]=octd[FF].fillna(0.0)
    pred=np.clip(model.predict(octd[FF].to_numpy(np.float32)),0,None)
    # 4) checks
    sub=pd.DataFrame({"METER_CODE":octd["METER_CODE"],"INTERVAL_END_TIME":octd["iet"].dt.strftime("%Y-%m-%d %H:%M:%S"),"pred_kwh_import":pred})
    SUBMISSIONS_DIR.mkdir(parents=True,exist_ok=True)
    sub.to_parquet(SUBMISSIONS_DIR/"TEAMID_S2_predictions.parquet",index=False)
    n=len(sub);dup=int(sub.duplicated(["METER_CODE","INTERVAL_END_TIME"]).sum())
    bad=int((sub["pred_kwh_import"].isna()|np.isinf(sub["pred_kwh_import"])|(sub["pred_kwh_import"]<0)).sum())
    fmt=int((~sub["INTERVAL_END_TIME"].str.match(r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$")).sum())
    checks=[("rows==3,001,065",n==3001065,n),("no_duplicates",dup==0,dup),("no_missing_inf_neg",bad==0,bad),("time_format",fmt==0,fmt)]
    for name,ok,cnt in checks:print(("PASS" if ok else "FAIL"),name,"count",cnt)
    # 5) aggregates
    sep_act=float(con_total:=duckdb.connect().execute(f"select sum(\"Int-kWh-I\") from read_parquet('{load}') where \"INTERVAL_END_TIME\">='2026-09-01' and \"INTERVAL_END_TIME\"<'2026-10-01'").fetchone()[0])
    tot=float(pred.sum())
    slotprof=octd.assign(p=pred).groupby("slot")["p"].sum()/31.0
    slotprof.to_csv(REPORTS_DIR/"task3_oct_slot_profile.csv")
    esum=octd.assign(p=pred,hr=octd["slot_start"].dt.hour)
    esum=esum[(esum["hr"]>=18)&(esum["hr"]<=21)]
    syssum=esum.groupby("slot_start")["p"].sum();pk=syssum.idxmax()
    rep={"oct_pred_total_kwh":round(tot,1),"sep_actual_total_kwh":round(sep_act,1),"ratio":round(tot/sep_act,4),
         "cold_start_meters":cold,"checks":{k:("PASS" if ok else "FAIL") for k,ok,_ in checks},
         "evening_peak_system_kwh_per_interval":round(float(syssum.max()),2),"evening_peak_time":str(pk)}
    (REPORTS_DIR/"task3_october_report.json").write_text(json.dumps(rep,indent=2),encoding="utf-8")
    print(json.dumps(rep,indent=2))

if __name__=="__main__":
    main()
