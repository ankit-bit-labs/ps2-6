"""Per-segment recommendations with kW/rupee effect estimates."""
from __future__ import annotations

import pandas as pd

from common.safe import safe_print
from config import PEAK_COST_RS_PER_KW_MONTH, REPORTS_DIR, SHIFT_SHARE

EVENING_HOURS = 4.0  # 18:00-21:59
INTERVALS_PER_DAY = 96


def recommend(group_name: str, stats: dict, params: dict | None = None) -> dict:
    """Return one recommendation for a segment.

    stats keys used: n_members, mean_kwh, evening_share, zero_share, peak_to_avg.
    """
    params = params or {}
    shift = float(params.get("shift_share", SHIFT_SHARE))
    cost = float(params.get("peak_cost_rs_per_kw_month", PEAK_COST_RS_PER_KW_MONTH))
    n = float(stats.get("n_members", 0))
    mean_kwh = float(stats.get("mean_kwh", 0.0))
    evening_share = float(stats.get("evening_share", 0.0))
    zero_share = float(stats.get("zero_share", 0.0))

    name = (group_name or "").lower()
    intermittent = "intermittent" in name

    # Daily energy per member = mean interval kWh * 96 intervals.
    # Evening daily energy per member = total daily * evening_share.
    # Evening average kW per member = evening daily kWh / 4 evening hours.
    evening_kw_per_member = mean_kwh * INTERVALS_PER_DAY * evening_share / EVENING_HOURS
    group_evening_kw = n * evening_kw_per_member
    shifted_kw = shift * group_evening_kw
    rupees = shifted_kw * cost
    if intermittent:
        shifted_kw = 0.0
        rupees = 0.0

    if intermittent:
        action = "Verify with power-fail data before action"
        effect = "Confirm zero readings against power-fail events before any field action."
    elif "night" in name or "public" in name:
        action = "Review night-time lighting schedule / efficiency"
        effect = "Check whether night-time lighting can be trimmed or shifted."
    elif "heavy" in name or "steady" in name:
        action = "Efficiency audit and load-shifting advice"
        effect = "Reduce total energy and flatten the daily profile."
    elif "weekday" in name or "morning" in name:
        action = "General efficiency and peak-shaving advice"
        effect = "Modest peak reduction through behaviour change."
    else:
        action = "Engagement and energy-saving tips"
        effect = "Small absolute saving, but improves customer contact."

    assumptions = [
        f"SHIFT_SHARE = {shift:.0%} of evening energy (18:00-21:59) is shifted out of the peak.",
        "All members of the group are assumed to take part.",
        "mean_kwh is the average kWh per 15-minute interval; daily energy = mean_kwh x 96.",
        "Evening window 18:00-21:59 = 4 hours; kW = shifted evening kWh / 4.",
        "Rupee figure uses PEAK_COST_RS_PER_KW_MONTH from config "
        f"({cost}); it is illustrative until the utility gives the real cost." if cost == 0 else
        f"Rupee figure = kW reduction x {cost} Rs/kW/month.",
        "All rupee figures are illustrative.",
    ]
    if intermittent:
        assumptions.append("Intermittent-load group: no peak-shift estimate until zeros are verified against power-fail data.")
    return {
        "group": group_name,
        "action": action,
        "expected_effect_kw": round(float(shifted_kw), 3),
        "expected_effect_rupees_per_month": round(float(rupees), 2),
        "expected_effect_text": effect,
        "assumptions": " | ".join(assumptions),
    }


def build_recommendations(profile: pd.DataFrame, names_map: dict[int, str],
                          params: dict | None = None) -> pd.DataFrame:
    rows = []
    for _, r in profile.iterrows():
        gid = int(r["group"])
        gname = names_map.get(gid, str(gid))
        stats = {
            "n_members": float(r["n_members"]),
            "mean_kwh": float(r.get("mean_kwh", 0.0)),
            "evening_share": float(r.get("evening_share", 0.0)),
            "zero_share": float(r.get("zero_share", 0.0)),
            "peak_to_avg": float(r.get("peak_to_avg", 0.0)),
        }
        rec = recommend(gname, stats, params)
        rec["group_id"] = gid
        rec["n_members"] = int(r["n_members"])
        rows.append(rec)
    out = pd.DataFrame(rows)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    out.to_csv(REPORTS_DIR / "seg_recommendations.csv", index=False)
    print("Recommendations (aggregates only):")
    safe_print(out[["group", "action", "expected_effect_kw",
                    "expected_effect_rupees_per_month", "n_members"]])
    return out
