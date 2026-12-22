import sys, json
sys.path.insert(0,".");sys.path.insert(0,"tools")
import duckdb,joblib,numpy as np,pandas as pd
from config import MODELS_DIR,PREPARED_DIR,REPORTS_DIR,SUBMISSIONS_DIR
PROF=["prof28_slot","prof28_wdslot","prof90_slot","mean28","p95_28","mean90","trend","zero_share_28"]
b=joblib.load(MODELS_DIR/"demand_forecast.joblib");model=b["model"];FF=b["features"]
con=duckdb.connect();load=str(PREPARED_DIR/"load_all.parquet").replace("\\","/")
T0="2026-10-01";d28=f"'{T0}'::timestamp - interval '28 days'";d90=f"'{T0}'::timestamp - interval '90 days'"
con.execute(f"""create or replace table base as select METER_CODE,("INTERVAL_END_TIME"-interval '15 minutes') slot_start,
 cast((extract(hour from ("INTERVAL_END_TIME"-interval '15 minutes'))*60+extract(minute from ("INTERVAL_END_TIME"-interval '15 minutes')))/15 as int) slot,
 extract(isodow from ("INTERVAL_END_TIME"-interval '15 minutes'))::int isodow,cast("Int-kWh-I" as double) kwh
 from read_parquet('{load}') where "INTERVAL_END_TIME">='2025-09-01'::timestamp and "INTERVAL_END_TIME"<'2026-11-01'::timestamp""")
look={n:con.execute(f"select METER_CODE,slot,avg(kwh) v from base where slot_start>={w} and slot_start<'{T0}'::timestamp group by 1,2").df() for n,w in [("p28s",d28),("p90s",d90)]}
look["p28w"]=con.execute(f"select METER_CODE,slot,isodow,avg(kwh) v from base where slot_start>={d28} and slot_start<'{T0}'::timestamp group by 1,2,3").df()
look["sc28"]=con.execute(f"select METER_CODE,avg(kwh) mean28,quantile_cont(kwh,0.95) p95_28,avg(case when kwh=0 then 1.0 else 0.0 end) zero_share_28 from base where slot_start>={d28} and slot_start<'{T0}'::timestamp group by 1").df()
look["sc90"]=con.execute(f"select METER_CODE,avg(kwh) mean90 from base where slot_start>={d90} and slot_start<'{T0}'::timestamp group by 1").df()
import task3_build as tb;tb.meter_static(con);ms=con.execute("select * from meter_static").df()
fb=pd.read_parquet(r"C:\Hackathon\work\features\task3\2026-08_val.parquet",columns=["segment","tariff_code"]+PROF)
gm={c:float(fb[c].median()) for c in PROF};segm=fb.groupby("segment")[PROF].median();tarm=fb.groupby("tariff_code")[PROF].median()
tk=pd.read_parquet(PREPARED_DIR/"test_keys.parquet").rename(columns={"INTERVAL_END_TIME":"iet"})
ss=tk["iet"]-pd.Timedelta(minutes=15)
tk["slot_start"]=ss;tk["slot"]=((ss.dt.hour*60+ss.dt.minute)//15).astype(int);tk["hour"]=ss.dt.hour
tk["isodow"]=(ss.dt.weekday+1).astype(int);tk["dom"]=ss.dt.day;tk["month"]=ss.dt.month
tk["weekend"]=(tk["isodow"]>=6).astype(int);tk["days_since_origin"]=(ss.dt.normalize()-pd.Timestamp("2026-09-30")).dt.days.astype(int)
octd=tk.merge(look["p28s"].rename(columns={"v":"prof28_slot"}),on=["METER_CODE","slot"],how="left")\
 .merge(look["p28w"].rename(columns={"v":"prof28_wdslot"}),on=["METER_CODE","slot","isodow"],how="left")\
 .merge(look["p90s"].rename(columns={"v":"prof90_slot"}),on=["METER_CODE","slot"],how="left")\
 .merge(look["sc28"],on="METER_CODE",how="left").merge(look["sc90"],on="METER_CODE",how="left").merge(ms,on="METER_CODE",how="left")
cold=int(octd["prof28_slot"].isna().groupby(octd["METER_CODE"]).any().sum())
octd["trend"]=(octd["mean28"]-octd["mean90"])/octd["mean90"].replace(0,np.nan)
for c in PROF:
    octd[c]=octd[c].fillna(octd["segment"].map(segm[c])).fillna(octd["tariff_code"].map(tarm[c])).fillna(gm[c])
octd[FF]=octd[FF].fillna(0.0)
pred=np.clip(model.predict(octd[FF].to_numpy(np.float32)),0,None)
sub=pd.DataFrame({"METER_CODE":octd["METER_CODE"],"INTERVAL_END_TIME":octd["iet"].dt.strftime("%Y-%m-%d %H:%M:%S"),"pred_kwh_import":pred})
SUBMISSIONS_DIR.mkdir(parents=True,exist_ok=True);sub.to_parquet(SUBMISSIONS_DIR/"TEAMID_S2_predictions.parquet",index=False)
n=len(sub);dup=int(sub.duplicated(["METER_CODE","INTERVAL_END_TIME"]).sum());pv=sub["pred_kwh_import"]
bad=int((pv.isna()|np.isinf(pv)|(pv<0)).sum());fmt=int((~sub["INTERVAL_END_TIME"].str.match(r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$")).sum())
checks=[("rows==3001065",n==3001065,n),("no_duplicates",dup==0,dup),("no_missing_inf_neg",bad==0,bad),("time_format",fmt==0,fmt)]
for nm,ok,c in checks:print(("PASS" if ok else "FAIL"),nm,"count",c)
sep=float(duckdb.connect().execute(f"select sum(\"Int-kWh-I\") from read_parquet('{load}') where \"INTERVAL_END_TIME\">='2026-09-01' and \"INTERVAL_END_TIME\"<'2026-10-01'").fetchone()[0])
tot=float(pred.sum());slotprof=octd.assign(p=pred).groupby("slot")["p"].sum()/31.0;slotprof.to_csv(REPORTS_DIR/"task3_oct_slot_profile.csv")
es=octd.assign(p=pred,hr=octd["slot_start"].dt.hour);es=es[(es["hr"]>=18)&(es["hr"]<=21)]
sy=es.groupby("slot_start")["p"].sum();pk=sy.idxmax()
rep={"oct_pred_total_kwh":round(tot,1),"sep_actual_total_kwh":round(sep,1),"ratio":round(tot/sep,4),"cold_start_meters":cold,
 "checks":{k:("PASS" if ok else "FAIL") for k,ok,_ in checks},"evening_peak_system_kwh_per_interval":round(float(sy.max()),2),"evening_peak_time":str(pk)}
(REPORTS_DIR/"task3_october_report.json").write_text(json.dumps(rep,indent=2),encoding="utf-8");print(json.dumps(rep,indent=2))
