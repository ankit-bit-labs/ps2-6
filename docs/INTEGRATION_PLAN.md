# Integration Plan — React ↔ FastAPI ↔ Supabase (+ ML)

Branch: `integration` (from `ui-redesign`, tagged `before-integration`).
Scope: wiring only. No UI/folder/ML-logic changes.

## 1. Recon — what touches data today

| Frontend area | Current data path | Target endpoint | Status |
|---|---|---|---|
| Login / roles | `authService.js` localStorage demo users | Supabase Auth (email+password) → `GET /me` for role | DEMO → LIVE |
| Consumer home/usage/bills | `consumerApiAdapter.js` → `ps6:tickets`/`pm_portal_v2_store` localStorage | `GET /consumers/me/*`, `GET /usage` | DEMO → LIVE |
| Consumer complaints | `ps6Service.js` localStorage (`ps6:tickets`) | `POST/GET /tickets`, `/tickets/{id}/*` | DEMO → LIVE |
| Grievance dashboard/assign | `grievanceService.js` + `ps6Service` | `GET /dashboard/*`, `/ps6/queue`, ticket actions | DEMO → LIVE |
| Field worker tasks/inspection | `fieldWorkerService.js` + `ps6Service` | `GET /tickets` (worker filter), accept/start/confirm | DEMO → LIVE |
| Authority dashboards | `authorityApiAdapter.js` localStorage | `GET /dashboard/authority` | DEMO → LIVE |
| Analyst (PS2) pages | `analyticsApiAdapter.js` localStorage | `GET /ps2/*`, `GET /dashboard/analyst` | DEMO (tier 2) |
| Notifications | per-module localStorage | `GET /notifications`, `POST .../read` | DEMO → LIVE |
| Profile/settings/language | localStorage prefs | `GET /me` (profile fields) | DEMO (prefs stay local) |
| Weather/transformer/map extras | static demo data | none — stay DEMO | DEMO |

## 2. Bill logic port (must be identical)

`frontend/src/utils/consumerBilling.js → calculateElectricityBill(units)`:
slabs 0–50 @ ₹3.00, 51–200 @ ₹4.80, 201–400 @ ₹5.80, >400 @ ₹6.20; fixed ₹50
(only when units>0); duty 4% of energy; total = energy+fixed+duty, all rounded
2dp. Ported verbatim to `backend/app/services/billing.py` + `tariff_slabs` seed.
`estimateIntervalCost` = units × 4.85 (chart tooltips only).

**Inconsistency found:** Home estimated bill = `calculateElectricityBill(meter
current−previous)`; Consumption page monthly = same function on cycle units, but
daily/weekly = flat `estimateIntervalCost` (₹4.85/kWh, ignores slabs). For the
same kWh the two screens can disagree. Backend will expose one canonical
`/consumers/me/summary` bill; frontend keeps its display logic unchanged (DEMO
screens keep demo data anyway).

## 3. Architecture (fixed)

Browser → Supabase Auth (publishable key only) → FastAPI (Bearer JWT) →
Supabase Postgres (secret key, backend env only). FastAPI imports ml-service.
Frontend never touches tables — enforced by grep test.

## 4. Data rules

- `DATA_MODE=synthetic`: every seeded row `is_synthetic=true`. No challenge data
  uploaded. Real models live in `C:\Hackathon` (invisible here) → `MODEL_DIR`
  registry; missing models → HTTP 503, never silent fake predictions.
- `tools/smoke_test_local.py` for the user's PC against real models.

## 5. Assumptions

- Supabase project `xtrqalqusglpygfmmivx` (from MCP config) is the dev target.
- Demo passwords come from env (`SEED_USER_PASSWORD`), documented in README only.
- JWT verification: Supabase issues HS256 (legacy) or ES256/RS256 (JWT signing
  keys). `core/security.py` tries JWKS first, falls back to `auth.get_user`.
- Ticket status machine lives ONLY in SQL `transition_ticket()`; backend calls
  it via RPC. InMemoryRepo mirrors it for unit tests.
- Screens without a real backend need (weather, transformers, GIS extras) stay
  DEMO and are labelled as such.

## 6. Known blockers at plan time

- Supabase credentials (URL/publishable/secret keys, CLI token/DB password)
  were not present in the environment — required for Phase 1 apply + Phase 4
  integration/RLS/e2e tests. Everything buildable without them proceeds;
  live-dependent tests will be reported NOT RUN until credentials arrive.
