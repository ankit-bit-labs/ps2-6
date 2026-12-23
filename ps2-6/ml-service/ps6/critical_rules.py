"""Critical-facility triage rule (DEMO ONLY, rule-based - not an ML model).

A complaint is CRITICAL when either:
  - its consumer/premise is in the demo consumer registry with
    ``is_critical`` (hospital, water pumping, fire station), or
  - the free-text complaint words contain a critical keyword
    (config.PS6_CRITICAL_KEYWORDS).

Critical complaints bypass the model for TRIAGE ONLY: emergency flag,
priority_score = cap (100), tier "Critical", safety lane, immediate officer
notification, and a target time from config (ASSUMED). The model estimate is
still shown alongside but never used for the target.
"""
from __future__ import annotations

import re

from config import (PS6_CRITICAL_KEYWORDS, PS6_CRITICAL_TARGET_HOURS,
                            PS6_PRIORITY_CAP)

# Demo consumer registry - synthetic entries only, no real consumer data.
DEMO_CONSUMERS = {
    "CITYGENHOS": {"kind": "hospital", "is_critical": True},
    "DISTWATER": {"kind": "water_pumping", "is_critical": True},
    "FIRESTN01": {"kind": "fire_station", "is_critical": True},
    "SHOPMART7": {"kind": "shop", "is_critical": False},
}

CRITICAL_TIER = "Critical"
STANDARD_TIER = "Standard"


def _norm(text) -> str:
    return str(text or "").strip().lower()


def _keyword_hit(words: str) -> str | None:
    """First critical keyword/phrase found as a WHOLE WORD or WHOLE PHRASE
    (letter/digit boundaries, case-insensitive). 'icu' must not match inside
    'difficult' or 'particular'."""
    for kw in PS6_CRITICAL_KEYWORDS:
        if not kw:
            continue
        pat = r"(?<![A-Za-z0-9])" + re.escape(kw) + r"(?![A-Za-z0-9])"
        if re.search(pat, words, flags=re.IGNORECASE):
            return kw
    return None


def critical_check(consumer_ref: str = "",
                   complaint_words: str = "") -> dict | None:
    """Return a critical-override dict, or None when not critical.

    ``consumer_ref`` is looked up in DEMO_CONSUMERS (exact, case-insensitive);
    ``complaint_words`` is scanned for PS6_CRITICAL_KEYWORDS as whole words
    or whole phrases."""
    ref = _norm(consumer_ref)
    if ref and ref.upper() in {k.upper() for k in DEMO_CONSUMERS}:
        entry = next(v for k, v in DEMO_CONSUMERS.items()
                     if k.upper() == ref.upper())
        if entry.get("is_critical"):
            return _override(f"critical consumer ({entry['kind']})",
                             consumer_ref)
    kw = _keyword_hit(str(complaint_words or ""))
    if kw is not None:
        return _override(f"keyword '{kw}'", consumer_ref)
    return None


def _override(matched_by: str, consumer_ref: str) -> dict:
    return {
        "critical": True,
        "tier": CRITICAL_TIER,
        "emergency_flag": True,
        "safety_lane": True,
        "is_critical_facility": True,
        "critical_reason": matched_by,
        "priority_score": float(PS6_PRIORITY_CAP),
        "target_hours": float(PS6_CRITICAL_TARGET_HOURS),  # ASSUMED
        "notify": "officer on duty - immediate notification",
        "consumer_ref": consumer_ref,
    }


def triage(priority_score_value: float, consumer_ref: str = "",
           complaint_words: str = "") -> dict:
    """Combine model priority with the critical rule.

    Returns {"priority_score", "tier", "critical": override|None}. The model
    score is preserved for display but a critical match always wins."""
    override = critical_check(consumer_ref, complaint_words)
    if override is not None:
        return {"priority_score": override["priority_score"],
                "tier": CRITICAL_TIER, "critical": override}
    return {"priority_score": float(priority_score_value),
            "tier": STANDARD_TIER, "critical": None}
