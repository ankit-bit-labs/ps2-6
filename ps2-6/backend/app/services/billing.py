"""Electricity bill calculation — verbatim port of
frontend/src/utils/consumerBilling.js::calculateElectricityBill.
Results must be identical to the old frontend numbers."""
from __future__ import annotations

# (lower_kwh, upper_kwh|None, rate_rs, label) — domestic tariff,
# labels match the frontend strings exactly.
SLABS = [
    (0.0, 50.0, 3.00, "0 – 50 kWh"),
    (50.0, 200.0, 4.80, "51 – 200 kWh"),
    (200.0, 400.0, 5.80, "201 – 400 kWh"),
    (400.0, None, 6.20, "Above 400 kWh"),
]
FIXED_CHARGE_RS = 50.0
DUTY_RATE = 0.04


def calculate_bill(units: float) -> dict:
    units = max(0.0, float(units or 0))
    slabs = []
    energy_charge = 0.0
    remaining = units
    for lower, upper, rate, label in SLABS:
        if remaining <= 0:
            break
        cap = upper if upper is not None else float("inf")
        used = min(remaining, cap - lower)
        used = max(0.0, used)
        amount = round(used * rate, 2)
        slabs.append({
            "label": label,
            "units": round(used, 2),
            "rate": rate,
            "amount": amount,
        })
        energy_charge += amount
        remaining -= used

    fixed = FIXED_CHARGE_RS if units > 0 else 0.0
    energy_charge = round(energy_charge, 2)
    duty = round(energy_charge * DUTY_RATE, 2)
    total = round(energy_charge + fixed + duty, 2)
    return {
        "units": units,
        "slabs": slabs,
        "energyCharge": energy_charge,
        "fixedCharge": fixed,
        "duty": duty,
        "total": total,
    }
