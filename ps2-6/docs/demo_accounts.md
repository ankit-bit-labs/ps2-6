# Demo Accounts (Synthetic)

All accounts below are synthetic demo accounts created by `tools/seed_demo_data.py`. Passwords are set from `SEED_USER_PASSWORD` in `backend/.env` (never committed).

## Quick-Select Accounts (1 per role on Login page)

| Role | Email | Name | Division | ID / Meter |
|---|---|---|---|---|
| Consumer | `arjun.mohanty@powermonitor.example` | Arjun Kumar Mohanty | `DIV-BBSR-N` | `M001` (approved) |
| Grievance Officer | `priya.senapati@powermonitor.example` | Priya Senapati | `DIV-BBSR-N` | `EMP-G01` |
| Field Worker | `ramesh.behera@powermonitor.example` | Ramesh Behera | `DIV-BBSR-N` | `PM-4082` |
| Authority | `suresh.patnaik@powermonitor.example` | Suresh Patnaik | — | `EMP-A01` |
| Analyst | `ananya.dash@powermonitor.example` | Ananya Dash | — | `EMP-AN1` |

## Additional Key Accounts

| Role | Email | Name | Division | ID / Meter | Notes |
|---|---|---|---|---|---|
| Consumer | `sunita.patra@powermonitor.example` | Sunita Patra | `DIV-BBSR-N` | `M002` | Approved |
| Consumer | `pending.one@powermonitor.example` | Kalyani Swain | `DIV-BBSR-S` | `M021` | Pending registration (approval demo) |
| Consumer | `pending.two@powermonitor.example` | Biswajit Rout | `DIV-BBSR-E` | `M022` | Pending registration (approval demo) |
| Field Worker | `bikash.nayak@powermonitor.example` | Bikash Nayak | `DIV-BBSR-N` | `PM-4083` | Second worker in North |

## Full Seeded Roster Summary

- **Divisions (4)**: `DIV-BBSR-N` (Bhubaneswar North), `DIV-BBSR-S` (Bhubaneswar South), `DIV-BBSR-C` (Bhubaneswar Central), `DIV-BBSR-E` (Bhubaneswar East).
- **Field Workers (10)**: `PM-4082` through `PM-4091` (`ramesh.behera`, `bikash.nayak`, `manoj.panda`, `deepak.sahoo`, `subham.kar`, `prakash.biswal`, `santosh.jena`, `ashok.barik`, `tapan.mallick`, `nitish.parida` `@powermonitor.example`).
- **Grievance Officers (5)**: `priya.senapati`, `debasis.mishra`, `kavita.mohanty`, `rohit.panigrahi`, `sneha.tripathy` `@powermonitor.example` (`EMP-G01`..`EMP-G05`).
- **Analysts (5)**: `ananya.dash`, `vivek.rao`, `meera.nanda`, `siddharth.bose`, `ritika.lenka` `@powermonitor.example` (`EMP-AN1`..`EMP-AN5`).
- **Authority (4)**: `suresh.patnaik` (Head), `nandini.mahapatra` (Deputy Ops), `rajeev.kulkarni` (Deputy Grid), `alok.verma` (Auditor) `@powermonitor.example` (`EMP-A01`..`EMP-A04`).
- **Consumers (22)**: 20 approved (`M001`–`M020`) + 2 pending (`M021`–`M022`).
