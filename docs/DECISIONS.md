# Engineering Decisions (`integration` branch)

1. **Workspace root for the app**: All application code (`frontend/`, `backend/`, `ml-service/`, `supabase/`, `docs/`, `tools/`, `scripts/`) lives under `Hackathon-Project/` on branch `integration`.
2. **Python environment**: `C:\Hackathon\venv\Scripts\python.exe` is used when running ML-dependent scripts (`lightgbm`, `publish_predictions.py`, `ml-service/tests`) if the global Python lacks `lightgbm`.
3. **Database migrations (`tools/apply_migrations.py`)**: Uses `psycopg` (v3) or `psycopg2` against `SUPABASE_DB_URL`, wraps each `supabase/migrations/*.sql` file in a transaction, and records applied filenames + SHA-256 checksums in `public.schema_migrations`.
4. **Supabase MCP scope**: Locked strictly to project ref `xtrqalqusglpygfmmivx`. MCP is used only for read-only inspection and `get_advisors` because mutating MCP calls are auto-cancelled by the client.
5. **Security advisor fix**: `revoke all on function public.rls_auto_enable() from public, anon, authenticated;` is included in `0002_full_schema.sql` (function is preserved, not dropped).
6. **Synthetic data calibration**: Aggregate statistics (monthly kWh ranges by tariff, 24-hour load curve shape, outage frequencies, event type distributions) are read locally from `DATA_DIR` (`C:\Hackathon\data`) to calibrate the deterministic generator (`seed=42`). Zero real rows, meter codes, or identifiers are ever uploaded.
7. **Simulated smart-meter feed**: Because the challenge has no physical smart meters, the background `METER_SIMULATOR` generates 15-minute readings per `meters.profile_kind` and is labeled `"Simulated smart-meter feed"` in the UI.
8. **Role & auth source of truth**: Supabase Auth handles sign-in/JWT only; `public.profiles.role` and `public.profiles.active` are authoritative. Deactivating a user sets `profiles.active = false` and bans the user in Supabase Auth via Admin API.
9. **Tiering**: Tier 1 (all core live flows, admin user/meter management, simulator, tests, run scripts) is completed and verified before Tier 2 (`work-photos` private bucket signed-URL upload). Tier 3 (maps/UI redesign) is excluded.
