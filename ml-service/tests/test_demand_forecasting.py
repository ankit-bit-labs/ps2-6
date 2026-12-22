import duckdb
import pandas as pd

from ps2.demand_forecasting.features import max_hist_slot_start, profile_lookups


def _base(con):
    con.execute("""create table base as
        select * from (values
          ('M1', timestamp '2026-08-30 23:45', 95, 1, 1.0),
          ('M1', timestamp '2026-08-31 10:00', 40, 1, 1.0),
          ('M1', timestamp '2026-09-15 10:00', 40, 2, 999.0),
          ('M1', timestamp '2026-09-20 10:00', 40, 3, 1.0)
        ) t(METER_CODE, slot_start, slot, isodow, kwh)""")


def test_no_leakage_origin_features():
    con = duckdb.connect()
    _base(con)
    t0 = "2026-09-01"
    lk = profile_lookups(con, t0)
    # prof28_slot for slot 40 must equal mean of the two pre-origin readings (1.0),
    # NOT be pulled toward the post-origin 999.0 spike.
    row = lk["p28s"][(lk["p28s"]["METER_CODE"] == "M1") & (lk["p28s"]["slot"] == 40)]
    assert len(row) == 1
    assert abs(row.iloc[0]["v"] - 1.0) < 1e-6
    # the latest hist timestamp used must be strictly before the target month start
    assert max_hist_slot_start(con, t0) < pd.Timestamp(t0)
