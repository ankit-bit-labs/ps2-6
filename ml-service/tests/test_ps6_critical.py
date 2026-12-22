"""Critical-facility triage rule tests (demo rule, not ML)."""
import numpy as np
import pandas as pd

from config import PS6_CRITICAL_TARGET_HOURS, PS6_PRIORITY_CAP
from ps6.critical_rules import (DEMO_CONSUMERS, critical_check,
                                        triage)
from ps6.queue import queue_frame


def test_critical_consumer_registry_match():
    hit = critical_check(consumer_ref="CITYGENHOS")
    assert hit is not None and hit["critical"] and hit["tier"] == "Critical"
    assert hit["priority_score"] == PS6_PRIORITY_CAP == 100.0
    assert hit["target_hours"] == PS6_CRITICAL_TARGET_HOURS
    assert hit["safety_lane"] and hit["emergency_flag"]
    assert "hospital" in hit["critical_reason"]


def test_non_critical_consumer_and_plain_words():
    assert critical_check(consumer_ref="SHOPMART7") is None
    assert critical_check(consumer_ref="", complaint_words="meter not reading") is None
    assert critical_check() is None


def test_keyword_match():
    for words in ["power cut in hospital ICU", "patients on ventilator",
                  "life support failing", "operation theatre blackout",
                  "operation theater blackout", "nursing home no power",
                  "clinic without electricity", "dialysis machine stopped",
                  "oxygen plant down", "blood bank inverter failed",
                  "fire station outage", "water pump not working",
                  "pump house flooding", "hospital"]:
        hit = critical_check(complaint_words=words)
        assert hit is not None, words
        assert hit["tier"] == "Critical"


def test_keywords_match_whole_words_only():
    # substrings inside larger words must NOT match
    assert critical_check(complaint_words="difficult to reach") is None
    assert critical_check(complaint_words="particular fault") is None
    assert critical_check(
        complaint_words="strong wind forces the wire down") is None
    # whole word / whole phrase still matches
    assert critical_check(
        complaint_words="ICU is without power") is not None
    assert critical_check(complaint_words="hospital") is not None


def test_triage_keeps_model_score_when_not_critical():
    out = triage(12.34, consumer_ref="", complaint_words="normal billing issue")
    assert out["critical"] is None and out["tier"] == "Standard"
    assert out["priority_score"] == 12.34


def test_hospital_with_low_model_score_ranks_first_in_queue():
    """A critical complaint whose MODEL priority is low still tops the queue."""
    # three ordinary complaints with higher model scores than the hospital's
    model_scores = np.array([55.0, 61.0, 48.0])
    triage_out = [triage(s, "", "house wiring") for s in model_scores]
    hosp = triage(3.0, consumer_ref="CITYGENHOS", complaint_words="")
    scores = np.array([t["priority_score"] for t in triage_out] + [hosp["priority_score"]])
    waited = np.array([2.0, 5.0, 1.0, 0.5])
    df = pd.DataFrame({"pred_type": ["Billing Matters", "Supply Issues",
                                     "Meter Reading", "No Power Supply-Area"]})
    q = queue_frame(df, scores, waited)
    assert q.iloc[0]["priority_score"] == 100.0
    assert q.iloc[0]["pred_type"] == "No Power Supply-Area"
    # and it is strictly first
    assert q["queue_score"].is_monotonic_decreasing
    assert q.iloc[0]["queue_score"] > q.iloc[1]["queue_score"]
