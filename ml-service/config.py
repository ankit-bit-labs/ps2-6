"""Paths and column names for the hackathon pipeline. Values come from .env."""
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(PROJECT_ROOT / ".env")

DATA_DIR = Path(os.environ.get("DATA_DIR", r"C:\Hackathon\data"))
WORK_DIR = Path(os.environ.get("WORK_DIR", r"C:\Hackathon\work"))
MODELS_DIR = Path(os.environ.get("MODELS_DIR", str(WORK_DIR / "models")))
REPORTS_DIR = Path(os.environ.get("REPORTS_DIR", str(WORK_DIR / "reports")))

PREPARED_DIR = WORK_DIR / "prepared"
FEATURES_DIR = Path(os.environ.get("FEATURES_DIR", str(WORK_DIR / "features")))
SUBMISSIONS_DIR = REPORTS_DIR / "submissions"

# Split rules (local IST, naive timestamps). A reading belongs to the interval
# that STARTS 15 minutes before INTERVAL_END_TIME.
TRAIN_START = "2025-09-01"
TRAIN_END_EXCLUSIVE = "2026-08-01"  # through 2026-07-31
VAL_START = "2026-08-01"
VAL_END_EXCLUSIVE = "2026-10-01"  # through 2026-09-30
OCTOBER_START = "2026-10-01"
OCTOBER_END_EXCLUSIVE = "2026-11-01"
INTERVAL_MINUTES = 15
SLOTS_PER_DAY = 96

# Column names (canonical schema from DATA_DICTIONARY.md).
METER_CODE = "METER_CODE"
INTERVAL_END_TIME = "INTERVAL_END_TIME"
ENERGY_IMPORT = "Int-kWh-I"
ENERGY_EXPORT = "Int-kWh-E"
EVENT_TIME = "EVENT_TIME"
END_TIME = "END_TIME"

TABLE_COLUMNS = {
    "meter_load_survey": [
        "METER_CODE", "INTERVAL_END_TIME", "CSQ", "IB", "INuSP", "INuTP", "IR",
        "IY", "Iavg", "Int-kVAh-E", "Int-kVAh-I", "Int-kVArh-Q1", "Int-kVArh-Q2",
        "Int-kVArh-Q3", "Int-kVArh-Q4", "Int-kWh-E", "Int-kWh-I", "Iph",
        "THD-IB", "THD-IR", "THD-IY", "THD-VB", "THD-VR", "THD-VY", "TermTemp",
        "VB", "VR", "VY", "Vavg",
    ],
    "meter_registers": [
        "METER_CODE", "END_TIME", "CKWH", "CKWH_TOD1", "CKWH_TOD2", "CKWH_TOD3",
        "CKWH_TOD4", "CKVAH", "CKVAH_TOD1", "CKVAH_TOD2", "CKVAH_TOD3", "CKVAH_TOD4",
        "KWH_MD", "KWH_MD_TOD1", "KWH_MD_TOD2", "KWH_MD_TOD3", "KWH_MD_TOD4",
        "KVAH_MD", "KVAH_MD_TOD1", "KVAH_MD_TOD2", "KVAH_MD_TOD3", "KVAH_MD_TOD4",
        "CKWH_E", "CKVAH_E",
    ],
    "meter_events": [
        "METER_CODE", "MASTER_EVENT_DESCRIPTION", "EVENT_CATEGORY", "EVENT_TIME",
        "CKVAH", "CKWH", "Iavg", "Ib", "In", "Iph", "Ir", "Iy", "PFb", "PFr",
        "PFy", "SPf", "Vavg", "Vbn", "Vrn", "Vyn", "TTemp",
    ],
    "meter_power_fail_events": [
        "METER_CODE", "MASTER_EVENT_DESCRIPTION", "EVENT_CATEGORY", "EVENT_TIME",
    ],
    "consumer_billing": [
        "pstng_mnth", "contract_account_code", "supply_type", "san_load_kw",
        "san_load_kva", "billed_load", "rate_category", "division", "section",
        "unit_of_measurement", "net_units_kwh", "net_units_kvah", "total_cd",
        "net_billed_amount",
    ],
    "consumer_details": [
        "contract_account_code", "tariff_category", "meter_code",
        "installation_date", "contract_load", "section_code_description",
        "sub_division_description", "division_description", "dt_name",
        "feeder_name",
    ],
}

# Consumer link: consumer_details.meter_code joins load METER_CODE.
CONSUMER_METER_COLUMN = "meter_code"
CONSUMER_TARIFF_COLUMN = "tariff_category"
CONSUMER_DIVISION_COLUMN = "division_description"
CONSUMER_LOAD_COLUMN = "contract_load"

# Model knobs (defaults; .env may override).
MIN_READINGS = int(os.environ.get("MIN_READINGS", "1000"))
RANDOM_STATE = 42
CONTAMINATION = float(os.environ.get("CONTAMINATION", "0.02"))
MAX_FIT_ROWS = int(os.environ.get("MAX_FIT_ROWS", "2000000"))
TEAM_ID = os.environ.get("TEAM_ID", "TEAMID")
HOLIDAYS: list[str] = []  # fill from the official Odisha holiday list; do not invent.
PEAK_COST_RS_PER_KW_MONTH = float(os.environ.get("PEAK_COST_RS_PER_KW_MONTH", "0"))
SHIFT_SHARE = float(os.environ.get("SHIFT_SHARE", "0.10"))
GRACE_MINUTES = int(os.environ.get("GRACE_MINUTES", "30"))

# Task 1: consumer segmentation (K-Means).
SEG_FIXED_K = int(os.environ.get("SEG_FIXED_K", "5"))  # 0 = auto-select by rule
SEG_K_MIN = int(os.environ.get("SEG_K_MIN", "3"))
SEG_K_MAX = int(os.environ.get("SEG_K_MAX", "5"))
SEG_SWEEP_MIN = int(os.environ.get("SEG_SWEEP_MIN", "2"))
SEG_SWEEP_MAX = int(os.environ.get("SEG_SWEEP_MAX", "8"))
SEG_STABILITY_MIN = float(os.environ.get("SEG_STABILITY_MIN", "0.70"))
SEG_MIN_GROUP_PCT = float(os.environ.get("SEG_MIN_GROUP_PCT", "5.0"))
SEG_TARIFF_DOMINANT_SHARE = float(os.environ.get("SEG_TARIFF_DOMINANT_SHARE", "0.80"))
SEG_KMEANS_N_INIT = int(os.environ.get("SEG_KMEANS_N_INIT", "20"))

# Task 2: anomaly detection (rules + Isolation Forest).
MAX_OUTAGE_HOURS = float(os.environ.get("MAX_OUTAGE_HOURS", "72"))
FLAT_RUN_MIN = int(os.environ.get("FLAT_RUN_MIN", "12"))
ZERO_RUN_MIN = int(os.environ.get("ZERO_RUN_MIN", "48"))  # default 8 flagged ~15% of days; 48 -> ~4%
MISSING_SHARE_MIN = float(os.environ.get("MISSING_SHARE_MIN", "0.25"))
JUMP_RATIO_MIN = float(os.environ.get("JUMP_RATIO_MIN", "3.0"))
DROP_RATIO_MAX = float(os.environ.get("DROP_RATIO_MAX", "0.2"))
MIN_HISTORY_DAYS = int(os.environ.get("MIN_HISTORY_DAYS", "14"))
EVENT_BURST_PERCENTILE = float(os.environ.get("EVENT_BURST_PERCENTILE", "99"))
EVENT_BURST_MIN_EVENTS: float | None = 14.0  # = p99 of train n_events (computed 2026-09 run)
HEALTH_HIGH_SHARE = float(os.environ.get("HEALTH_HIGH_SHARE", "0.10"))
IF_N_ESTIMATORS = int(os.environ.get("IF_N_ESTIMATORS", "300"))
FOREST_SAMPLE_MAX = int(os.environ.get("FOREST_SAMPLE_MAX", "2000000"))
FOREST_RANDOM_STATE = RANDOM_STATE
SCORE_LOW_PCT = 0.90
SCORE_MED_PCT = 0.97
SCORE_HIGH_PCT = 0.99
PLANT_FRACTION = float(os.environ.get("PLANT_FRACTION", "0.05"))
PLANT_SEED = int(os.environ.get("PLANT_SEED", "42"))
TOP_EVENT_DESCRIPTIONS = 10

# Task 6 (PS6): consumer grievance intelligence.
PS6_DIR = DATA_DIR / "statement_6"
PS6_TRAIN_PARQUET = PS6_DIR / "train" / "complaints.parquet"
PS6_VAL_PARQUET = PS6_DIR / "val" / "complaints.parquet"
PS6_TEST_PARQUET = PS6_DIR / "test" / "complaints.parquet"
PS6_RULES_PARQUET = PS6_DIR / "reference" / "response_time_rules.parquet"
PS6_SPLITS = ("train", "val", "test")

# PS6 column names (16-col labelled splits; test has the 10 intake columns only).
C_COMPLAINT_ID = "complaint_id"
C_COMPLAINT_DATE = "complaint_date"
C_COMPLAINT_TIME = "complaint_time"
C_SOURCE = "source"
C_TYPE = "complaint_type"
C_SUB_TYPE = "complaint_sub_type"
C_STATUS = "complaint_status"
C_COMPLETION_DATE = "completion_by_date"
C_COMPLETION_TIME = "completion_time"
C_CIRCLE = "circle_name"
C_DIVISION = "division_name"
C_SUB_DIVISION = "sub_division_name"
C_SECTION = "section_name"
C_RURAL_URBAN = "segment_rural_urban"
C_CATEGORY = "category"
C_OFFICE = "office_that_resolved_it"

# The 9 intake fields present in the test file (+ id/time-derived features).
PS6_INTAKE_COLS = [
    C_COMPLAINT_ID, C_COMPLAINT_DATE, C_COMPLAINT_TIME, C_SOURCE,
    C_CIRCLE, C_DIVISION, C_SUB_DIVISION, C_SECTION, C_RURAL_URBAN, C_CATEGORY,
]
PS6_LABEL_COLS = [C_TYPE, C_SUB_TYPE, C_STATUS, C_COMPLETION_DATE,
                  C_COMPLETION_TIME, C_OFFICE]
PS6_CANCELLED_MARK = "Cancel"  # complaint_status containing this = cancelled

# PS6 model knobs.
PS6_SEED = int(os.environ.get("PS6_SEED", "42"))
PS6_NUM_THREADS = int(os.environ.get("PS6_NUM_THREADS", "4"))
PS6_TUNE_BUDGET = int(os.environ.get("PS6_TUNE_BUDGET", "8"))
PS6_RARE_MIN = int(os.environ.get("PS6_RARE_MIN", "50"))  # cat levels rarer than this -> OTHER
PS6_N_ESTIMATORS = int(os.environ.get("PS6_N_ESTIMATORS", "400"))
PS6_IMPACT_WINDOW_MIN = int(os.environ.get("PS6_IMPACT_WINDOW_MIN", "120"))
PS6_IMPACT_LARGE = int(os.environ.get("PS6_IMPACT_LARGE", "5"))
PS6_IMPACT_NORM_DIV = float(os.environ.get("PS6_IMPACT_NORM_DIV", "20"))
PS6_AUTOMATION_ACC = float(os.environ.get("PS6_AUTOMATION_ACC", "0.95"))
PS6_COUNT_WINDOWS_H = (1, 6, 24)
PS6_SECTION_BASELINE_DAYS = 28

# PRIORITY SCORE - ASSUMED, TO BE SET BY THE UTILITY.
PS6_PRIORITY_W_EMERGENCY = float(os.environ.get("PS6_PRIORITY_W_EMERGENCY", "70"))
PS6_PRIORITY_W_IMPACT = float(os.environ.get("PS6_PRIORITY_W_IMPACT", "20"))
PS6_PRIORITY_W_DELAY = float(os.environ.get("PS6_PRIORITY_W_DELAY", "10"))
PS6_PRIORITY_CAP = float(os.environ.get("PS6_PRIORITY_CAP", "100"))
PS6_QUEUE_WAIT_WEIGHT = float(os.environ.get("PS6_QUEUE_WAIT_WEIGHT", "0.5"))
PS6_QUEUE_WAIT_CAP = float(os.environ.get("PS6_QUEUE_WAIT_CAP", "20"))
# PS6 critical-facility rule (DEMO ONLY): complaints from registered critical
# consumers, or containing critical keywords, bypass the model for triage.
# Target response time is ASSUMED, TO BE SET BY THE UTILITY.
PS6_CRITICAL_TARGET_HOURS = float(
    os.environ.get("PS6_CRITICAL_TARGET_HOURS", "2"))
PS6_CRITICAL_KEYWORDS = tuple(
    k.strip().lower() for k in os.environ.get(
        "PS6_CRITICAL_KEYWORDS",
        "hospital,icu,operation theatre,operation theater,patients,"
        "ventilator,life support,nursing home,clinic,dialysis,"
        "oxygen plant,blood bank,fire station,water pump,pump house",
    ).split(",") if k.strip())
