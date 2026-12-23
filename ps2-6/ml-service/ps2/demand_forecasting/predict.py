"""Demand forecasting prediction helpers (origin-based, leakage-safe)."""
from __future__ import annotations

import joblib
import numpy as np
import pandas as pd

from config import MODELS_DIR, PREPARED_DIR
from ps2.demand_forecasting.features import PROF_COLS, profile_lookups

_BUNDLE = None


def load_bundle():
    global _BUNDLE
    if _BUNDLE is None:
        _BUNDLE = joblib.load(MODELS_DIR / "demand_forecast.joblib")
    return _BUNDLE


def _base(con):
    load = str(PREPARED_DIR / "load_all.parquet").replace("\\", "/")
    con.execute(f"""create or replace table base as
        select METER_CODE,("INTERVAL_END_TIME"-interval '15 minutes') slot_start,
        cast((extract(hour from ("INTERVAL_END_TIME"-interval '15 minutes'))*60
              +extract(minute from ("INTERVAL_END_TIME"-interval '15 minutes')))/15 as int) slot,
        extract(isodow from ("INTERVAL_END_TIME"-interval '15 minutes'))::int isodow,
        cast("Int-kWh-I" as double) kwh
        from read_parquet('{load}')""")


def _static(con):
    from ps2.demand_forecasting.origin_data import meter_static
    meter_static(con)
    return con.execute("select * from meter_static").df()


def _target_grid(con, t0: str, meters=None):
    """All 15-min slots of the month starting at t0 for the given meters."""
    t1 = (pd.Timestamp(t0) + pd.offsets.MonthBegin(1)).strftime("%Y-%m-%d")
    where = "" if meters is None else "and METER_CODE in (select unnest(?))"
    return con.execute(f"""
        select METER_CODE, slot_start,
               cast((extract(hour from slot_start)*60+extract(minute from slot_start))/15 as int) slot,
               extract(isodow from slot_start)::int isodow, day(slot_start)::int dom,
               month(slot_start)::int "month",
               case when extract(isodow from slot_start)>=6 then 1 else 0 end weekend,
               (cast(slot_start as date)-date '{(pd.Timestamp(t0)-pd.Timedelta(days=1)).date()}')::int days_since_origin
        from (select METER_CODE,("INTERVAL_END_TIME"-interval '15 minutes') slot_start
              from read_parquet('{str(PREPARED_DIR/'load_all.parquet').replace(chr(92),'/')}')
              where "INTERVAL_END_TIME">='{t0}'::timestamp and "INTERVAL_END_TIME"<'{t1}'::timestamp
              {where}) x""", [meters] if meters else []).df() if meters else con.execute(f"""
        select METER_CODE, slot_start,
               cast((extract(hour from slot_start)*60+extract(minute from slot_start))/15 as int) slot,
               extract(isodow from slot_start)::int isodow, day(slot_start)::int dom,
               month(slot_start)::int "month",
               case when extract(isodow from slot_start)>=6 then 1 else 0 end weekend,
               (cast(slot_start as date)-date '{(pd.Timestamp(t0)-pd.Timedelta(days=1)).date()}')::int days_since_origin
        from (select METER_CODE,("INTERVAL_END_TIME"-interval '15 minutes') slot_start
              from read_parquet('{str(PREPARED_DIR/'load_all.parquet').replace(chr(92),'/')}')
              where "INTERVAL_END_TIME">='{t0}'::timestamp and "INTERVAL_END_TIME"<'{t1}'::timestamp) x""").df()


def forecast(con, origin_month: str, meter_codes=None, segment_id=None):
    """Predict kWh for the month after origin_month. origin_month like '2026-09'."""
    import duckdb
    b = load_bundle(); model, feats = b["model"], b["features"]
    t0 = f"{int(origin_month[:4]) + (int(origin_month[5:7])==12)}-{(int(origin_month[5:7])%12)+1:02d}-01"
    _base(con)
    lk = profile_lookups(con, t0)
    ms = _static(con)
    tgt = _target_grid(con, t0, meter_codes)
    if segment_id is not None:
        tgt = tgt[tgt["METER_CODE"].isin(ms.loc[ms["segment"]==segment_id,"METER_CODE"])]
    df = (tgt.merge(lk["p28s"].rename(columns={"v":"prof28_slot"}),on=["METER_CODE","slot"],how="left")
             .merge(lk["p28w"].rename(columns={"v":"prof28_wdslot"}),on=["METER_CODE","slot","isodow"],how="left")
             .merge(lk["p90s"].rename(columns={"v":"prof90_slot"}),on=["METER_CODE","slot"],how="left")
             .merge(lk["sc28"],on="METER_CODE",how="left").merge(lk["sc90"],on="METER_CODE",how="left")
             .merge(ms,on="METER_CODE",how="left"))
    df["trend"]=(df["mean28"]-df["mean90"])/df["mean90"].replace(0,np.nan)
    for c in PROF_COLS: df[c]=df[c].fillna(0.0)
    df["hour"]=df["slot_start"].dt.hour
    df[feats]=df[feats].fillna(0.0)
    df["pred_kwh"]=np.clip(model.predict(df[feats].to_numpy(np.float32)),0,None)
    return df[["METER_CODE","slot_start","slot","pred_kwh"]]


def forecast_meter(con, meter_code: str, origin_month: str):
    return forecast(con, origin_month, meter_codes=[meter_code])


def forecast_segment(con, segment_id: int, origin_month: str):
    return forecast(con, origin_month, segment_id=segment_id)


def forecast_system(con, origin_month: str):
    return forecast(con, origin_month)
