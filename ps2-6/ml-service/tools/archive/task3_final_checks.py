import os,sys,json
sys.path.insert(0,".")
import duckdb,pandas as pd,numpy as np
from config import PREPARED_DIR,REPORTS_DIR,MODELS_DIR,SUBMISSIONS_DIR
# 1) per-day sanity
df=pd.read_parquet(SUBMISSIONS_DIR/"TEAMID_S2_predictions.parquet")
ss=pd.to_datetime(df["INTERVAL_END_TIME"])-pd.Timedelta(minutes=15)
df["date"]=ss.dt.date;df["slot"]=((ss.dt.hour*60+ss.dt.minute)//15).astype(int)
oct_md=df.groupby(["METER_CODE","date"])["pred_kwh_import"].sum()
oct_avg=float(oct_md.mean());oct_days=int(oct_md.size)
con=duckdb.connect();load=str(PREPARED_DIR/"load_all.parquet").replace("\\","/")
def act_avg(m0,m1):
    q=f"""select METER_CODE, cast(slot_start as date) d, sum(kwh) t from (
      select METER_CODE,("INTERVAL_END_TIME"-interval '15 minutes') slot_start,"Int-kWh-I" kwh
      from read_parquet('{load}') where "INTERVAL_END_TIME">='{m0}' and "INTERVAL_END_TIME"<'{m1}') group by 1,2"""
    a=con.execute(q).df();return float(a["t"].mean()),int(len(a))
sep_avg,sep_days=act_avg("2026-09-01","2026-10-01");aug_avg,aug_days=act_avg("2026-08-01","2026-09-01")
# daily profile peak/avg: system sum per slot / days
def prof_ratio(frame_col_pred=None,actual=None):
    pass
slot_oct=df.groupby("slot")["pred_kwh_import"].sum()/31.0
q=f"""select cast((extract(hour from ("INTERVAL_END_TIME"-interval '15 minutes'))*60+extract(minute from ("INTERVAL_END_TIME"-interval '15 minutes')))/15 as int) slot, sum("Int-kWh-I") k from read_parquet('{load}') where "INTERVAL_END_TIME">='2026-09-01' and "INTERVAL_END_TIME"<'2026-10-01' group by 1 order by 1"""
sep=con.execute(q).df();sep["k"]=sep["k"]/30.0
sep=sep.set_index("slot")["k"].reindex(range(96),fill_value=0)
slot_oct=slot_oct.reindex(range(96),fill_value=0)
ratio_oct=float(slot_oct.max()/slot_oct.mean());ratio_sep=float(sep.max()/sep.mean())
print("PER-DAY SANITY (aggregates)")
print(json.dumps({"oct_pred_avg_kwh_per_meter_day":round(oct_avg,4),"oct_meter_days":oct_days,
 "sep_actual_avg_kwh_per_meter_day":round(sep_avg,4),"sep_meter_days":sep_days,
 "aug_actual_avg_kwh_per_meter_day":round(aug_avg,4),"aug_meter_days":aug_days,
 "oct_profile_peak_to_avg":round(ratio_oct,3),"sep_profile_peak_to_avg":round(ratio_sep,3)},indent=2))
# 2) Pro27 files by ext + OneDrive forbidden scan
root=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
groups={}
for dp,dn,fn in os.walk(root):
    dn[:]=[d for d in dn if d not in {".git","__pycache__",".pytest_cache"}]
    for f in fn:
        ext=os.path.splitext(f)[1].lower() or "(none)"
        groups.setdefault(ext,[]).append(os.path.relpath(os.path.join(dp,f),root))
print("PRO27 FILES BY EXTENSION")
for ext in sorted(groups):
    print(f"  {ext}: {len(groups[ext])}")
    for f in sorted(groups[ext]): print("    ",f)
# scan OneDrive Desktop for forbidden ext
bad_ext={".parquet",".csv",".joblib",".pkl",".xlsx",".env"}
hits=[]
desktop=os.environ.get("DESKTOP_DIR",os.path.join(os.path.expanduser("~"),"Desktop"))
for dp,dn,fn in os.walk(desktop):
    dn[:]=[d for d in dn if d not in {".git","node_modules"}]
    for f in fn:
        if os.path.splitext(f)[1].lower() in bad_ext: hits.append(os.path.join(dp,f))
print("ONE DR IVE DESKTOP FORBIDDEN-EXT HITS:",len(hits))
for h in hits[:50]: print("   ",h)
# 3) model+pred sizes
for p in [MODELS_DIR/"demand_forecast.joblib",SUBMISSIONS_DIR/"TEAMID_S2_predictions.parquet"]:
    print("EXISTS",p.exists(),"SIZE",os.path.getsize(p) if p.exists() else None,p)
