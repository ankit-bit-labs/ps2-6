"""Streamlit demo for the trained PS2 + PS6 models - recording ready.

    C:\\Hackathon\\venv\\Scripts\\python.exe -m streamlit run demo_app.py

Tabs: Complaint triage | Priority queue | Closure flow | Consumer/meter |
Segments | Model Lab. All inputs synthetic; aliases only on screen; models
are loaded read-only and never retrained.
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd
import streamlit as st

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

from config import MODELS_DIR, REPORTS_DIR, WORK_DIR  # noqa: E402
from ps6 import features as F  # noqa: E402
from ps6.labels import COMPLAINT_TYPES  # noqa: E402
from ps6.office_rules import office_for_type  # noqa: E402
from ps6.predict import explain, load_all, predict_all  # noqa: E402
from ps6.impact.predict import predict_impact  # noqa: E402
from ps6.resolution_time.predict import predict_hours  # noqa: E402
from ps6.type_model.predict import type_probabilities  # noqa: E402

st.set_page_config(page_title="Odisha Energy Demo", layout="wide",
                   initial_sidebar_state="collapsed")

# light, readable theme for screen recording
st.markdown("""
<style>
  .block-container { padding-top: 1.2rem; max-width: 1200px; }
  h1, h2, h3 { color: #1d4ed8 !important; }
  [data-testid="stMetricValue"] { font-size: 2.1rem !important; }
  [data-testid="stMetricLabel"] { font-size: 1.05rem !important; }
  .stButton > button { font-size: 1.1rem !important; min-height: 2.8rem; }
  .stTabs [data-baseweb="tab"] { font-size: 1.1rem !important; }
  .stAlert, .stWarning, .stError { font-size: 1.1rem !important; }
  .stDataFrame { font-size: 0.95rem; }
</style>
""", unsafe_allow_html=True)

st.info("**Models run on a masked pilot sample. Consumers shown as "
        "aliases.**")

# ---------------------------------------------------------------- helpers

PLAIN = {
    "hour": "time of day", "minute": "minute of day", "weekday": "day of week",
    "dayofmonth": "day of month", "month": "month", "weekend": "weekend",
    "source": "channel (source)", "circle_name": "circle",
    "division_name": "division", "sub_division_name": "sub-division",
    "section_name": "section", "segment_rural_urban": "rural/urban",
    "category": "tariff category",
}
for c in F.COUNT_FEATURES:
    PLAIN[c] = "recent complaint volume (past-only count)"

FEATURE_GROUPS = {
    "time": {"hour", "minute", "weekday", "dayofmonth", "month", "weekend"},
    "place": {"circle_name", "division_name", "sub_division_name",
              "section_name", "segment_rural_urban"},
    "channel": {"source", "category"},
    "counts": set(F.COUNT_FEATURES),
}


def _group_of(feature: str) -> str:
    for g, cols in FEATURE_GROUPS.items():
        if feature in cols:
            return g
    return "other"


def _final_models_dir() -> Path:
    final = MODELS_DIR.parent / "models_ps6_final"
    return final if (final / "ps6_type_model.joblib").exists() else MODELS_DIR


@st.cache_resource(show_spinner="Loading PS6 models…")
def ps6_bundle():
    return load_all(_final_models_dir())


@st.cache_resource(show_spinner="Building synthetic complaint history…")
def synthetic_history(n: int = 1500) -> pd.DataFrame:
    from ps6_demo import build_synthetic_history
    return build_synthetic_history(n=n)


def features_for_input(vals: dict, hist: pd.DataFrame) -> pd.DataFrame:
    from ps6_demo import features_for_row
    return features_for_row(vals, hist)


def _reg_contrib(model, feat, top_n=3):
    X = feat[F.FEATURE_COLUMNS]
    contrib = np.asarray(model.predict(X, pred_contrib=True))
    if contrib.ndim == 3:
        contrib = contrib[:, :, :-1].sum(axis=1)[0]
    vals = contrib[0, :-1] if contrib.ndim == 2 else contrib[:-1]
    names = list(X.columns)
    order = np.argsort(-np.abs(vals))[:top_n]
    return [{"feature": names[i], "group": _group_of(names[i]),
             "contribution": float(vals[i])} for i in order]


def _reason_list(rows, n=3):
    for r in rows[:n]:
        st.write(f"- **{PLAIN.get(r['feature'], r['feature'])}** "
                 f"({r['group']}): {r['contribution']:+.3f}")


ALIAS_PATH = WORK_DIR / "demo_aliases.json"


def meter_aliases() -> dict:
    """Alias map lives in C:\\Hackathon\\work, never in the repo."""
    if ALIAS_PATH.exists():
        return json.loads(ALIAS_PATH.read_text())
    m = {f"FAKE_M{i:03d}": f"Meter {i+1:03d}" for i in range(3)}
    ALIAS_PATH.parent.mkdir(parents=True, exist_ok=True)
    ALIAS_PATH.write_text(json.dumps(m))
    return m


@st.cache_resource(show_spinner="Preparing synthetic meter data…")
def _demand_setup():
    from tools.make_synthetic import make_fake_load_survey
    from ps2.demand_forecasting import origin_data as dfc_origin
    from ps2.demand_forecasting import predict as dfc_predict

    synth = WORK_DIR / "demo_synth"
    prepared = synth / "prepared"
    featdir = synth / "feat"
    prepared.mkdir(parents=True, exist_ok=True)
    featdir.mkdir(parents=True, exist_ok=True)
    load_path = prepared / "load_all.parquet"
    if not load_path.exists():
        make_fake_load_survey(load_path, n_meters=3, days=300, seed=11)
    cons_path = prepared / "consumer_details.parquet"
    if not cons_path.exists():
        pd.DataFrame({
            "meter_code": [f"FAKE_M{i:03d}" for i in range(3)],
            "tariff_category": ["DOM_OTH", "LT_GENPRPS", "HT_IND_M"],
            "contract_load": [5.0, 3.0, 50.0],
        }).to_parquet(cons_path, index=False)
    seg_path = featdir / "segments_train.parquet"
    if not seg_path.exists():
        pd.DataFrame({
            "METER_CODE": [f"FAKE_M{i:03d}" for i in range(3)],
            "segment_id": [0, 1, 4],
        }).to_parquet(seg_path, index=False)
    dfc_predict.PREPARED_DIR = prepared
    dfc_origin.PREPARED_DIR = prepared
    dfc_origin.FEATURES_DIR = featdir
    meter_aliases()  # ensure alias file exists in work dir
    return {"meters": [f"FAKE_M{i:03d}" for i in range(3)],
            "origin_months": ["2026-06", "2026-07", "2026-08", "2026-09"]}


@st.cache_data(show_spinner=False)
def _meter_daily_kwh(meter: str) -> pd.DataFrame:
    """Daily kWh for one synthetic meter (from demo_synth parquet)."""
    df = pd.read_parquet(WORK_DIR / "demo_synth" / "prepared"
                         / "load_all.parquet")
    df = df[df["METER_CODE"] == meter].copy()
    df["slot_start"] = df["INTERVAL_END_TIME"] - pd.Timedelta(minutes=15)
    return df.set_index("slot_start")["Int-kWh-I"].resample("D").sum()


@st.cache_resource(show_spinner=False)
def _october_forecast(meter: str) -> pd.DataFrame:
    import duckdb
    from ps2.demand_forecasting import predict as dfc
    con = duckdb.connect()
    try:
        return dfc.forecast_meter(con, meter, "2026-09")
    finally:
        con.close()


# ------------------------------------------------------------------- tabs

tabs = st.tabs(["Complaint triage", "Priority queue", "Closure flow",
                "Consumer / meter", "Segments", "Model Lab"])
tab1, tab2, tab3, tab4, tab5, tab6 = tabs

# ============================================================ TAB 1: TRIAGE
SCENARIOS = {
    "Hospital without power": {
        "f_cons": "CITYGENHOS", "f_words": "hospital no power patients",
        "f_sec": "SEC3", "f_rur": "URBAN", "f_cat": "HT_IND_M",
        "f_time": pd.Timestamp("2026-03-15 19:30").time(),
    },
    "Fallen wire (danger)": {
        "f_words": "wire down live on ground", "f_sec": "SEC3",
        "f_rur": "URBAN", "f_cat": "DOM_OTH",
        "f_time": pd.Timestamp("2026-03-15 14:05").time(),
        "f_wire": True,
    },
    "Billing query": {
        "f_words": "bill amount wrong reading", "f_sec": "SEC1",
        "f_rur": "RURAL", "f_cat": "DOM_OTH",
        "f_time": pd.Timestamp("2026-03-15 11:00").time(),
    },
    "Outage burst": {
        "f_words": "whole street no supply", "f_sec": "SEC2",
        "f_rur": "URBAN", "f_cat": "LT_GENPRPS",
        "f_time": pd.Timestamp("2026-03-15 18:10").time(),
    },
}
_F_DEFAULTS = {"f_date": pd.Timestamp("2026-03-15").date(),
               "f_time": pd.Timestamp("2026-03-15 10:30").time(),
               "f_channel": "Call Centre", "f_div": "D1", "f_sdiv": "SD1",
               "f_sec": "SEC3", "f_rur": "URBAN", "f_cat": "DOM_OTH",
               "f_cons": "", "f_words": "", "f_wire": False}
for _k, _v in _F_DEFAULTS.items():
    st.session_state.setdefault(_k, _v)

with tab1:
    st.header("Complaint triage")
    st.caption("Enter the intake details; the trained models predict type, "
               "office, resolution time, impact and priority. The "
               "critical-facility check is RULE-based and labelled as such.")
    arts = ps6_bundle()
    hist = synthetic_history()

    sc1, sc2, sc3, sc4 = st.columns(4)
    for col, name in zip([sc1, sc2, sc3, sc4], SCENARIOS):
        if col.button(name, key=f"sc_{name}"):
            for k, v in SCENARIOS[name].items():
                st.session_state[k] = v
            st.rerun()

    with st.form("complaint_form"):
        c1, c2, c3 = st.columns(3)
        d = c1.date_input("Complaint date", key="f_date")
        t = c2.time_input("Complaint time", key="f_time")
        chan = c3.selectbox("Channel", ["Call Centre", "IVRS",
                                        "Mobile Application", "Website",
                                        "Walk-in"], key="f_channel")
        c4, c5 = st.columns(2)
        div = c4.text_input("Division", key="f_div")
        sdiv = c5.text_input("Sub-division", key="f_sdiv")
        c6, c7, c8 = st.columns(3)
        sec = c6.text_input("Section", key="f_sec")
        rur = c7.selectbox("Rural / Urban", ["URBAN", "RURAL"], key="f_rur")
        cat = c8.text_input("Tariff category", key="f_cat")
        c9, c10 = st.columns(2)
        cons = c9.text_input("Consumer / premise ref (optional)",
                             key="f_cons",
                             help="Demo registry: CITYGENHOS, DISTWATER, "
                                  "FIRESTN01 are critical.")
        words = c10.text_input("Complaint words (optional)", key="f_words",
                               help="RULE keyword check only — not an ML "
                                    "input.")
        live_wire = st.checkbox("Fallen live wire / electric shock reported",
                                key="f_wire")
        go = st.form_submit_button("Predict", type="primary")

    if go:
        t0 = time.time()
        vals = {"complaint_date": d, "complaint_time": t, "source": chan,
                "circle_name": "", "division_name": div,
                "sub_division_name": sdiv, "section_name": sec,
                "segment_rural_urban": rur, "category": cat}
        feat = features_for_input(vals, hist)
        out = predict_all(feat, arts)
        elapsed = time.time() - t0

        from ps6.critical_rules import triage
        tri = triage(float(out["priority_score"][0]), cons, words)
        crit = tri["critical"]

        i = 0
        ptype = str(out["pred_type"][i])
        office = office_for_type(pd.Series([ptype])).iloc[0]
        hours = float(out["pred_hours"][i])
        prio = float(out["priority_score"][i])
        impact = float(out["pred_impact"][i])
        p_emerg = float(out["p_emergency"][i])
        probs = type_probabilities(feat, arts["type"])[0]
        p_supply = float(probs[COMPLAINT_TYPES.index("Supply Issues")])

        if crit is not None:
            st.error("**CRITICAL FACILITY (RULE)** — " +
                     crit["critical_reason"] +
                     ". Officer notified immediately.")
        if live_wire:
            st.error("**ESCALATED TO A PERSON** — fallen live wire / "
                     "electric shock always goes to human review.")

        k = st.columns(4)
        k[0].metric("Predicted type", ptype)
        k[1].metric("Office", office)
        k[2].metric("Expected hours", f"{hours:.1f} h")
        k[3].metric("Predicted impact", f"{impact:.1f}")
        k2 = st.columns(4)
        if crit is not None:
            k2[0].metric("Priority score", f"{tri['priority_score']:.0f}")
            k2[1].metric("Tier", "CRITICAL")
            k2[2].metric("Target time", f"{crit['target_hours']:.0f} h")
            k2[3].metric("Emergency flag", "YES (RULE)")
        else:
            k2[0].metric("Priority score", f"{prio:.1f}")
            k2[1].metric("Tier", tri["tier"])
            k2[2].metric("Target time", f"{hours:.1f} h (model)")
            k2[3].metric("Emergency flag",
                         "YES" if (live_wire or p_emerg >= 0.5) else "no")
        st.caption(f"P(Emergency) = {p_emerg:.3f} · "
                   f"P(Supply Issues) = {p_supply:.3f} · "
                   f"critical-facility flag: "
                   f"{'YES — RULE-based' if crit else 'no'} · "
                   f"computed in {elapsed:.2f} s")
        if crit is not None:
            st.warning(f"CRITICAL — target {crit['target_hours']:.0f} h "
                       f"(ASSUMED, to be set by the utility) · safety lane · "
                       f"{crit['notify']}.\n\n"
                       f"Model estimate (not used for the target): "
                       f"priority {prio:.1f}/100, ~{hours:.1f} h, "
                       f"P(Emergency) {p_emerg:.0%}.")

        st.subheader("Top reasons")
        _reason_list(explain(feat, arts, top_n=3))


# ======================================================== TAB 2: QUEUE
@st.cache_resource(show_spinner="Scoring demo queue…")
def _demo_queue():
    """15 seeded fake complaints; 6 form a burst in one section."""
    from ps6_demo import build_synthetic_history, features_for_rows
    from ps6.queue import queue_frame
    from ps6.critical_rules import triage as _triage
    hist = build_synthetic_history(n=800, seed=7)
    base = {"complaint_date": "2026-03-15", "source": "Call Centre",
            "circle_name": "", "division_name": "D1", "sub_division_name":
            "SD1", "segment_rural_urban": "URBAN", "category": "DOM_OTH"}
    vals = []
    # 6-burst in SEC2 within ~1.5 hours (evening)
    for m in range(6):
        tm = (pd.Timestamp("2026-03-15 18:10")
              + pd.Timedelta(minutes=15 * m)).strftime("%H:%M")
        vals.append({**base, "complaint_time": tm,
                     "section_name": "SEC2", "category": "LT_GENPRPS"})
    others = [("SEC3", "09:15", "URBAN", "DOM_OTH"),
              ("SEC1", "10:40", "URBAN", "DOM_OTH"),
              ("SEC4", "12:05", "RURAL", "LT_GENPRPS"),
              ("SEC0", "14:30", "URBAN", "DOM_OTH"),
              ("SEC5", "16:20", "URBAN", "HT_IND_M"),
              ("SEC3", "19:55", "URBAN", "DOM_OTH"),
              ("SEC2", "08:10", "URBAN", "DOM_OTH"),
              ("SEC4", "20:15", "RURAL", "DOM_OTH"),
              ("SEC1", "07:45", "URBAN", "LT_GENPRPS")]
    for sec_, tm, rur, cat in others:
        vals.append({**base, "complaint_time": tm, "section_name": sec_,
                     "segment_rural_urban": rur, "category": cat})
    feats = features_for_rows(vals, hist)
    arts = ps6_bundle()
    out = predict_all(pd.concat(feats, ignore_index=True), arts)
    rows = []
    for j, v in enumerate(vals):
        prio = float(out["priority_score"][j])
        # one seeded critical consumer so the safety lane is visible
        cons_ref = "CITYGENHOS" if j == 10 else ""
        tri = _triage(prio, cons_ref, "")
        crit = tri["critical"]
        rows.append({
            "alias": f"CMP-{j+1:03d}",
            "pred_type": str(out["pred_type"][j]),
            "section": v["section_name"],
            "model_priority": round(prio, 1),
            "priority": tri["priority_score"],
            "tier": tri["tier"],
            "emergency_flag": bool(crit or out["p_emergency"][j] >= 0.5),
            "safety_lane": bool(crit or out["p_emergency"][j] >= 0.3),
        })
    q = queue_frame(pd.DataFrame(rows),
                    np.array([r["priority"] for r in rows]),
                    np.linspace(6, 0.5, len(rows)))
    return q.reset_index(drop=True)


with tab2:
    st.header("Priority queue (demo)")
    st.caption("15 seeded fake complaints — six of them arrive as a burst "
               "in one section. Sorted by queue score; the safety lane "
               "(critical facility / high Emergency probability) is "
               "highlighted.")
    t0 = time.time()
    q = _demo_queue()
    elapsed = time.time() - t0
    show = q.copy()
    show["safety_lane"] = show["safety_lane"].map(
        {True: "YES — safety lane", False: ""})
    show["emergency_flag"] = show["emergency_flag"].map(
        {True: "YES", False: ""})
    st.dataframe(
        show[["alias", "pred_type", "section", "model_priority",
              "priority", "queue_score", "tier", "emergency_flag",
              "safety_lane"]].rename(columns={
            "alias": "Complaint", "pred_type": "Predicted type",
            "section": "Section", "model_priority": "Model score",
            "priority": "Final score", "queue_score": "Queue score",
            "tier": "Tier", "emergency_flag": "Emergency flag"}),
        use_container_width=True, hide_index=True,
        column_config={"Complaint": st.column_config.TextColumn(width="small")})
    st.caption(f"Queue built in {elapsed:.2f} s · complaints shown as "
               "aliases · scores are model + RULE formula outputs")
    n_safety = int(q["safety_lane"].sum())
    st.info(f"Safety lane holds **{n_safety}** complaint(s) — they are "
            "reviewed by a person first.")


# ========================================================== TAB 3: CLOSURE
with tab3:
    st.header("Closure flow")
    st.caption("Worker marks 'Work completed'; consumer confirms "
               "'Issue resolved' or 'Not fixed'. **Resolved** only when "
               "BOTH have acted; 'Not fixed' sends it to review.")
    if "cl_worker" not in st.session_state:
        st.session_state.cl_worker = False
        st.session_state.cl_consumer = None
    c1, c2 = st.columns(2)
    if c1.button("Work completed (worker)", type="primary",
                 disabled=st.session_state.cl_worker):
        st.session_state.cl_worker = True
        st.rerun()
    if c2.button("Issue resolved (consumer)", type="primary",
                 disabled=st.session_state.cl_consumer == "resolved"):
        st.session_state.cl_consumer = "resolved"
        st.rerun()
    c3, c4 = st.columns(2)
    if c3.button("Not fixed (consumer)"):
        st.session_state.cl_consumer = "not_fixed"
        st.rerun()
    if c4.button("Reset demo"):
        st.session_state.cl_worker = False
        st.session_state.cl_consumer = None
        st.rerun()

    w, c_ = st.session_state.cl_worker, st.session_state.cl_consumer
    if c_ == "not_fixed":
        status = "Under review"
    elif w and c_ == "resolved":
        status = "Resolved"
    else:
        status = "Awaiting confirmation"
    color = {"Resolved": "success", "Under review": "warning",
             "Awaiting confirmation": "info"}[status]
    getattr(st, color)(f"### Status: {status}")
    st.write(f"Worker completed: {'yes' if w else 'no'} · "
             f"Consumer response: {c_ or 'none yet'}")
    st.caption("Demo state machine only — no backend writes.")


# ========================================================= TAB 4: METER
with tab4:
    st.header("Consumer / meter view")
    st.caption("One alias at a time. Usage and forecast come from the "
               "synthetic meter history; the health label is RULE-based.")
    setup = _demand_setup()
    aliases = meter_aliases()
    alias_list = [aliases[m] for m in setup["meters"]]
    pick = st.selectbox("Meter alias", alias_list)
    meter = next(m for m, a in aliases.items() if a == pick)

    daily = _meter_daily_kwh(meter)
    last14 = daily.tail(14)
    st.subheader("Usage — last 14 days (kWh/day)")
    st.bar_chart(last14.rename("kWh"))

    # RULE-based health label from the same synthetic usage
    recent = daily.tail(7)
    zero_share = float((recent <= 0).mean()) if len(recent) else 0.0
    flat = bool((recent.diff().abs() < 1e-9).all()) if len(recent) > 1 else False
    if zero_share > 0.5 or flat:
        health = "Check meter"
    elif zero_share > 0.1:
        health = "Monitor"
    else:
        health = "Normal"
    st.subheader("Meter health")
    st.metric("Health label (RULE)", health,
              help="Rule on last-7-day zero share / flat-lining of the "
                   "synthetic usage — not the IsolationForest model.")
    st.caption(f"zero-reading share (7d): {zero_share:.0%} · "
               f"flat line: {'yes' if flat else 'no'}")

    st.subheader("October forecast (kWh/day)")
    fc = _october_forecast(meter)
    if not fc.empty:
        fcd = fc.set_index("slot_start")["pred_kwh"].resample("D").sum()
        st.line_chart(fcd.rename("forecast kWh/day"))
        st.caption(f"Month total ≈ {fc['pred_kwh'].sum():,.0f} kWh · "
                   "LightGBM demand model")
    else:
        st.info("No forecast rows for this month.")


# ============================================================ TAB 5: SEG
with tab5:
    st.header("Consumer segments")
    st.caption("The 5 learned groups, sizes, peak drivers and "
               "recommendations. All rupee figures are illustrative.")
    rec_path = REPORTS_DIR / "seg_recommendations.csv"
    prof_path = REPORTS_DIR / "seg_load_profiles.csv"
    if rec_path.exists():
        rec = pd.read_csv(rec_path)
        st.subheader("Groups & sizes")
        st.dataframe(
            rec[["group", "n_members", "action",
                 "expected_effect_kw",
                 "expected_effect_rupees_per_month"]].rename(columns={
                "group": "Segment", "n_members": "Members",
                "action": "Recommended action",
                "expected_effect_kw": "Est. peak kW saved",
                "expected_effect_rupees_per_month":
                    "Est. ₹/month (illustrative)"}),
            use_container_width=True, hide_index=True)
    if prof_path.exists():
        prof = pd.read_csv(prof_path)
        wd = prof[prof["day_type"] == "weekday"]
        names = sorted(wd["segment_name"].unique())
        seg = st.selectbox("Segment", names)
        sub = wd[wd["segment_name"] == seg].groupby("hour")[
            "avg_kw_per_member"].mean()
        st.subheader(f"Average weekday load — {seg}")
        st.bar_chart(sub.rename("avg kW per member"))
        top = sub.nlargest(4)
        st.caption("Peak drivers (top hours): " +
                   ", ".join(f"{int(h):02d}:00" for h in top.index))


# ============================================================= TAB 6: LAB

def _ps6_intake_form(key: str):
    """The 9 intake fields inside one form; returns (submitted, vals)."""
    with st.form(key):
        c1, c2, c3 = st.columns(3)
        d = c1.date_input("Complaint date", value=pd.Timestamp("2026-03-15"),
                          key=f"{key}_d")
        t = c2.time_input("Complaint time",
                          value=pd.Timestamp("2026-03-15 10:30").time(),
                          key=f"{key}_t")
        src = c3.text_input("Source (channel)", value="Call Centre",
                            key=f"{key}_src")
        c4, c5, c6 = st.columns(3)
        circle = c4.text_input("Circle", value="C1", key=f"{key}_c")
        div = c5.text_input("Division", value="D1", key=f"{key}_dv")
        sdiv = c6.text_input("Sub-division", value="SD1", key=f"{key}_sd")
        c7, c8, c9 = st.columns(3)
        sec = c7.text_input("Section", value="SEC3", key=f"{key}_s")
        rur = c8.text_input("Rural / Urban", value="URBAN", key=f"{key}_r")
        cat = c9.text_input("Tariff category", value="DOM_OTH",
                            key=f"{key}_cat")
        go = st.form_submit_button("Run")
    vals = {"complaint_date": d, "complaint_time": t, "source": src,
            "circle_name": circle, "division_name": div,
            "sub_division_name": sdiv, "section_name": sec,
            "segment_rural_urban": rur, "category": cat}
    return go, vals


with tab6:
    st.header("Model Lab — each trained model on synthetic inputs")
    st.caption("Saved artifacts only; nothing is retrained. "
               "ML = learned model, RULE = fixed rule/formula.")

    with st.expander("1 · Demand forecaster — LightGBM (ML)", expanded=False):
        st.markdown("Predicts next month's kWh per meter per 15-min slot. "
                    "**Validation:** WAPE ≈ 0.30 (Aug/Sep 2026).")
        try:
            setup = _demand_setup()
            aliases = meter_aliases()
            c1, c2 = st.columns(2)
            om = c1.selectbox("Origin month", setup["origin_months"],
                              key="lab_df_om")
            meter_pick = c2.selectbox("Meter", [aliases[m] for m in
                                                setup["meters"]],
                                      key="lab_df_m")
            meter = next(m for m, a in aliases.items() if a == meter_pick)
            if st.button("Run forecast", key="lab_df_run"):
                import duckdb
                from ps2.demand_forecasting import predict as dfc
                con = duckdb.connect()
                df = dfc.forecast_meter(con, meter, om)
                con.close()
                if df.empty:
                    st.warning("No prediction rows for this month.")
                else:
                    daily = df.set_index("slot_start")["pred_kwh"].resample(
                        "D").sum()
                    m1, m2, m3 = st.columns(3)
                    m1.metric("Month kWh", f"{df['pred_kwh'].sum():,.0f}")
                    m2.metric("Avg day kWh", f"{daily.mean():,.1f}")
                    m3.metric("Peak 15-min kWh", f"{df['pred_kwh'].max():.3f}")
                    st.line_chart(daily.rename("predicted kWh/day"))
        except Exception as e:
            st.error(f"Demand model unavailable: {type(e).__name__}")

    with st.expander("2 · Anomaly detector — IsolationForest + rules",
                     expanded=False):
        st.markdown("Flags unusual meter-days for field checks. "
                    "**Validation:** planted-fault recall ≈ 100%, "
                    "false-alarm 13.0%. ML + RULE.")
        scen = st.selectbox("Scenario", [
            "Normal day", "All-zero day (possible fault)",
            "Missing readings", "Sudden spike", "Sudden drop"],
            key="lab_anom")
        base = dict(daily_kwh=120.0, daily_max=8.0, daily_std=3.0, n_zero=0,
                    zero_unexplained=0, n_missing=0, n_events=0,
                    ratio_to_median=1.0, longest_flat_run=0, peer_ratio=1.0,
                    hist_days=30, n_negative=0,
                    longest_unexplained_zero_run=0)
        if scen == "All-zero day (possible fault)":
            base.update(daily_kwh=0.0, daily_max=0.0, daily_std=0.0,
                        n_zero=90, zero_unexplained=90, longest_flat_run=90,
                        longest_unexplained_zero_run=90,
                        ratio_to_median=0.0)
        elif scen == "Missing readings":
            base.update(daily_kwh=60.0, n_missing=40, daily_std=1.5)
        elif scen == "Sudden spike":
            base.update(daily_kwh=380.0, daily_max=30.0, daily_std=9.0,
                        ratio_to_median=3.4)
        elif scen == "Sudden drop":
            base.update(daily_kwh=18.0, daily_std=0.8, ratio_to_median=0.15)
        if st.button("Score this day", key="lab_anom_run"):
            try:
                import joblib as _jl
                from ps2.anomaly_detection import rules as R
                from ps2.anomaly_detection.train import (
                    severity_and_reasons, transform_if)
                model = _jl.load(MODELS_DIR / "anomaly.joblib")
                daily = pd.DataFrame([base])
                flags = R.apply_rules(daily, model["event_burst_min"])
                raw = float((-model["if_model"].score_samples(
                    transform_if(daily, model)))[0])
                s01 = float(np.searchsorted(
                    model["train_scores_sorted"], raw, side="right")
                    / len(model["train_scores_sorted"]))
                sev = severity_and_reasons(flags, np.array([s01]))
                fired = [c for c in R.RULE_COLUMNS
                         if bool(flags.iloc[0][c])]
                a1, a2 = st.columns(2)
                a1.metric("Anomaly percentile", f"{s01:.3f}")
                a2.metric("Severity", str(sev.iloc[0]["severity"]))
                st.write("Reason codes:", sev.iloc[0]["reason_codes"]
                         or "none")
                st.write("Rule flags (RULE):", ", ".join(fired) or "none")
            except FileNotFoundError:
                st.error("anomaly.joblib not found.")

    with st.expander("3 · Consumer segmentation — K-Means (ML)",
                     expanded=False):
        st.markdown("Groups consumers into 5 usage profiles. "
                    "**Validation:** silhouette 0.29, stability 0.87. ML "
                    "(unsupervised).")
        presets = {
            "Heavy steady user": dict(mean_kwh=1.0, p95_kwh=1.6,
                peak_to_avg=1.8, evening_share=0.30, morning_share=0.20,
                night_day_ratio=0.8, weekend_ratio=1.0, zero_share=0.01),
            "Night public-light user": dict(mean_kwh=0.4, p95_kwh=0.5,
                peak_to_avg=1.3, evening_share=0.05, morning_share=0.05,
                night_day_ratio=2.5, weekend_ratio=1.1, zero_share=0.02),
            "Intermittent-load user": dict(mean_kwh=0.2, p95_kwh=0.9,
                peak_to_avg=4.0, evening_share=0.40, morning_share=0.10,
                night_day_ratio=1.2, weekend_ratio=0.6, zero_share=0.35),
        }
        pk = st.selectbox("Preset", list(presets) + ["Custom"],
                          key="lab_seg_preset")
        vals = dict(presets.get(pk, {}))
        names8 = ["mean_kwh", "p95_kwh", "peak_to_avg", "evening_share",
                  "morning_share", "night_day_ratio", "weekend_ratio",
                  "zero_share"]
        with st.form("lab_seg_form"):
            cols = st.columns(4)
            for i, n in enumerate(names8):
                vals[n] = cols[i % 4].number_input(
                    n, value=float(vals.get(n, 0.5)), min_value=0.0,
                    step=0.05, key=f"lab_seg_{n}")
            go = st.form_submit_button("Assign segment")
        if go:
            try:
                from ps2.segmentation.predict import (
                    _bundle, _prepare, segment_for_features)
                name, sid = segment_for_features(vals)
                bundle = _bundle()
                X = _prepare(pd.DataFrame([vals]), bundle)
                dist = np.linalg.norm(
                    bundle["model"].cluster_centers_ - X, axis=1)
                order = np.argsort(dist)
                nm = bundle["name_mapping"]
                nearest = [(nm.get(int(i), str(i)),
                            round(float(dist[i]), 3)) for i in order[:3]]
                st.metric("Assigned segment", name)
                st.write("Nearest clusters:", nearest)
            except Exception as e:
                st.error(f"Segmentation model unavailable: {type(e).__name__}")

    ps6_hist = synthetic_history()
    ps6_arts = ps6_bundle()

    with st.expander("4 · Complaint type classifier — LightGBM (ML)",
                     expanded=False):
        st.markdown("Predicts one of 7 complaint types. Office is RULE "
                    "(type→office map). **Validation:** macro-F1 0.41, "
                    "accuracy 0.60.")
        go, vals = _ps6_intake_form("lab_type")
        if go:
            feat = features_for_input(vals, ps6_hist)
            probs = type_probabilities(feat, ps6_arts["type"])[0]
            order = np.argsort(-probs)[:3]
            k = st.columns(4)
            k[0].metric("Predicted type", COMPLAINT_TYPES[int(order[0])])
            k[1].metric("Office (RULE)", office_for_type(pd.Series(
                [COMPLAINT_TYPES[int(order[0])]])).iloc[0])
            k[2].metric("P(Emergency)",
                        f"{probs[COMPLAINT_TYPES.index('Emergency')]:.3f}")
            k[3].metric("Top-3 confidence", f"{probs[order].sum():.0%}")
            st.write("Top classes:", [(COMPLAINT_TYPES[int(i)],
                                        round(float(probs[i]), 3))
                                       for i in order])
            _reason_list(explain(feat, ps6_arts, top_n=3))

    with st.expander("5 · Resolution-time regressor — LightGBM (ML)",
                     expanded=False):
        st.markdown("Predicts resolution hours (log-hours model, "
                    "completed complaints only). **Validation:** MAE "
                    "98.2 h, median error 27.3 h.")
        go, vals = _ps6_intake_form("lab_hours")
        if go:
            feat = features_for_input(vals, ps6_hist)
            hrs = float(predict_hours(feat, ps6_arts["hours"])[0])
            st.metric("Predicted resolution time", f"{hrs:.1f} h")
            _reason_list(_reg_contrib(ps6_arts["hours"]["model"], feat))

    with st.expander("6 · Impact regressor — LightGBM Poisson (ML)",
                     expanded=False):
        st.markdown("Predicts same-section complaints arriving in the next "
                    "120 min. **Validation:** MAE 1.67, Spearman 0.46.")
        go, vals = _ps6_intake_form("lab_impact")
        if go:
            feat = features_for_input(vals, ps6_hist)
            imp = float(predict_impact(feat, ps6_arts["impact"])[0])
            st.metric("Predicted impact (next 120 min)", f"{imp:.2f}")
            _reason_list(_reg_contrib(ps6_arts["impact"]["model"], feat))
