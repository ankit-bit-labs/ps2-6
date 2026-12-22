# Hackathon-Project

Restructured monorepo: `frontend/` (React+Vite), `backend/` (FastAPI),
`ml-service/` (all ML code + tests + tools + Streamlit demo).

## Run

1. Frontend: `cd frontend && npm install && npm run dev` (demo data only;
   backend calls are OFF unless `VITE_USE_API=true` + `VITE_API_BASE_URL`).
2. Backend: `uvicorn backend.app.main:app --port 8000` from repo root
   (ml-service is added to sys.path automatically).
3. Tests: `cd ml-service && python -m pytest tests -q` (40 tests).
4. Streamlit demo: `cd ml-service && python demo_app.py`.

## Roles / routes (demo auth, not real security)

| Role | Login (demo) | Route prefix | Pages folder |
|---|---|---|---|
| Consumer | `consumer` / `Consumer@123` | `/consumer/*` | `frontend/src/pages/ps2/` (+ `pages/ps6/` for complaints) |
| Grievance agent | `grievance` / `Grievance@123` | `/grievance/*` | `frontend/src/pages/ps6/` |
| Field worker | `worker` / `Field@123` | `/field-worker/*` | `frontend/src/pages/ps6/` |
| Authority (admin) | `admin` / `Admin@123` | `/authority/*` | `frontend/src/pages/admin/` |
| Analytics | `analytics` / `Analytics@123` | `/analytics/*` | `frontend/src/pages/ps2/` |

Shared pages (profile, notifications, settings): `frontend/src/pages/shared/`.
Auth pages (login, forgot password, 404): `frontend/src/pages/auth/`.

## Notes
- Tickets: single source of truth = `frontend/src/services/ps6Service.js`
  (localStorage `ps6:tickets`, cross-tab sync, 3-ticket demo seed).
  Backend ticket API exists but is disabled in the frontend until
  `VITE_USE_API=true`.
- Data/models stay in `C:\Hackathon` via env vars; nothing committed.
