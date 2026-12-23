# Integration Progress Checklist

Branch: `integration` | Project Ref: `xtrqalqusglpygfmmivx`

| Step | Task | Status | Notes |
|---|---|---|---|
| 0 | Create `docs/PROGRESS.md` & `docs/DECISIONS.md` | DONE | Session tracking & defaults |
| 1 | Check credentials, MCP, `get_advisors` (before), & `.gitignore` | BLOCKED | `Hackathon-Project/backend/.env` missing (`SUPABASE_SECRET_KEY`, `SUPABASE_DB_URL`, `SEED_USER_PASSWORD`); MCP DDL auto-cancelled by client |
| 2 | Calibrate synthetic data generator from `C:\Hackathon\data` & write `docs/data.md` | TODO | Local calibration only; synthetic-only to Supabase |
| 3 | Review `0001_init.sql` & author `0002_full_schema.sql` + `tools/apply_migrations.py` | TODO | Add divisions, billing, meter_events, support_requests, department_reports, admin_audit, `rls_auto_enable` revoke |
| 4 | Author `tools/seed_demo_data.py`, `docs/demo_accounts.md`, `tools/publish_predictions.py` | TODO | 4 divisions, 24 staff, 20+2 consumers, 12 tickets, real ML predictions |
| 5 | Backend API endpoints + `METER_SIMULATOR` + `InMemoryRepo` & `SupabaseRepo` | TODO | Consumer, ticket, analyst, authority, admin user/meter management |
| 6 | Frontend live wiring + Admin User Management & Meter Registrations + labels | TODO | Auth via Supabase, data via FastAPI, grep guard, no UI redesign |
| 7 | Unit tests (backend, ML, frontend, grep checks) | TODO | Offline verification |
| 8 | Apply migrations + seed + live integration, RLS, load, & Playwright E2E | TODO | Requires `backend/.env` credentials |
| 9 | Run scripts (`scripts/dev_up`, `scripts/demo_reset`), `README.md`, `docs/DEMO_GUIDE.md` | TODO | One-command startup & reset |
| 10 | Tier 2 (photo upload in private bucket `work-photos` + notifications polish) | TODO | After Tier 1 passes |
