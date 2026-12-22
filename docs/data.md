# Synthetic Data Specification (`DATA_MODE=synthetic`)

All rows uploaded to Supabase are **100% synthetic** (`is_synthetic = true`). Local datasets in `C:\Hackathon\data` were inspected *only* for aggregate calibration statistics; zero real rows, meter codes, contract accounts, or consumer identifiers are ever read into or uploaded to Supabase.

## Calibration Summary (from local aggregates)

- **Tariff categories & monthly consumption**:
  - `DOM_OTH` (domestic): median ~343 kWh/month (IQR ~170–744 kWh), median contract load ~9.75 kW. Scaled across small/medium/large synthetic homes (120–650 kWh/month).
  - `LT_GENPRPS` (commercial/shop): median ~1,376 kWh/month (IQR ~513–3,073 kWh), contract load ~12 kW.
  - `HT_PWWSP` / small industrial pump: median ~1,514 kWh/month (IQR ~981–2,642 kWh).
  - Critical facility (hospital/clinic): steady high base load (~1,800–2,400 kWh/month) with `critical_facility = true`.
- **24-hour load shape**:
  - Night trough (00:00–05:00): `0.35x` base
  - Morning peak (06:00–10:00): `1.15x` base
  - Midday plateau (11:00–16:00): `0.85x` base
  - Evening peak (17:00–22:00): `1.65x` base
  - Late night taper (23:00): `0.60x` base
- **Meter events** (calibrated from `meter_events.csv` & `meter_power_fail_events.csv`):
  - Event types: `Power Failure`, `Current Unbalance`, `Low PF`, `Phase Sequence Reverse`, `Current Mismatch`, `Earth Leakage`, `Cover Open`, `Tamper Alert` with `Occurrence` / `Restoration` categories.

## Deterministic Generator (`seed = 42`)

- **Divisions (4)**: `DIV-BBSR-N` (Bhubaneswar North), `DIV-BBSR-S` (Bhubaneswar South), `DIV-BBSR-C` (Bhubaneswar Central), `DIV-BBSR-E` (Bhubaneswar East).
- **20 Approved Consumers (`M001`–`M020`) + 2 Pending (`M021`–`M022`)**:
  - `M001`–`M009`: `normal_small` / `normal_medium` / `normal_large`
  - `M010`: `high_usage`
  - `M011`: `night_spike` (theft-like 01:00–04:00 surge)
  - `M012`: `sudden_drop` (bypass-like drop to near zero in last 10 days)
  - `M013`: `flatline` (stuck constant reading)
  - `M014`: `comm_gaps` (missing 15-min intervals)
  - `M015`: `meter_error` (impossible spike > 40 kWh in 15 min)
  - `M016`: `frequent_outages` (repeated zero-kWh + zero-voltage `Power Failure` windows)
  - `M017`: `hospital_critical` (`critical_facility = true`)
  - `M018`: `small_shop` (`LT_GENPRPS`)
  - `M019`: `school` (`LT_GENPRPS`)
  - `M020`: `industrial_pump` (`HT_PWWSP`)
  - `M021`–`M022`: pending meter registrations (`approved = false`) for authority approval demo.
- **Readings**: 30 days × 96 15-minute intervals per approved meter (`kwh`, `voltage` ~230V ±5%, `current` derived from kW / 0.23kV).
- **Monthly Billing**: 12 months per approved meter computed with `calculate_bill()`.
