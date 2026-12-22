"""Odisha Energy backend - FastAPI app.

Run:  uvicorn backend.app.main:app --port 8000

Architecture: Browser -> Supabase Auth (JWT) -> FastAPI -> Supabase Postgres.
The repository layer picks SupabaseRepo when SUPABASE_URL+SUPABASE_SECRET_KEY
are set, otherwise InMemoryRepo (demo/tests only, clearly labelled).
"""
from __future__ import annotations

import asyncio
import os
import sys
from contextlib import asynccontextmanager
from pathlib import Path

# ml-service is the import root for all ML code (not a package name).
_ML = Path(__file__).resolve().parents[2] / "ml-service"
if str(_ML) not in sys.path:
    sys.path.insert(0, str(_ML))

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.app.core.config import get_settings
from backend.app.routers import admin, core, ps2, tickets
from backend.app.services.ml_registry import MLRegistry
from backend.app.services.simulator import simulator_loop

settings = get_settings()


def _make_repo():
    if settings.supabase_url and settings.supabase_secret_key:
        from backend.app.repos.supabase_repo import SupabaseRepo
        return SupabaseRepo(settings.supabase_url, settings.supabase_secret_key)
    from backend.app.repos.memory import InMemoryRepo
    print("WARNING: Supabase not configured — using InMemoryRepo (demo mode). "
          "Set SUPABASE_URL and SUPABASE_SECRET_KEY for production data.")
    return InMemoryRepo()


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.settings = settings
    app.state.repo = _make_repo()
    app.state.ml = MLRegistry(settings.ml_path)
    try:
        app.state.ml.load()
        print(f"ML models loaded from {settings.ml_path}")
    except Exception as e:
        print(f"ML models NOT loaded ({e}) — prediction endpoints will return 503")
    sim_task = None
    if settings.meter_simulator:
        sim_task = asyncio.create_task(simulator_loop(app, settings.sim_tick_seconds))
        print(f"METER_SIMULATOR started (tick={settings.sim_tick_seconds}s)")
    try:
        yield
    finally:
        if sim_task:
            sim_task.cancel()
            try:
                await sim_task
            except asyncio.CancelledError:
                pass


app = FastAPI(title="Odisha Energy Backend", version="0.2", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Request-Id"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    resp = await call_next(request)
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["X-Frame-Options"] = "DENY"
    resp.headers["Referrer-Policy"] = "no-referrer"
    resp.headers["Cache-Control"] = "no-store"
    return resp


@app.exception_handler(Exception)
async def unhandled(request: Request, exc: Exception):
    # never leak stack traces to clients
    return JSONResponse(status_code=500,
                        content={"code": "internal_error", "message": "Internal server error"})


@app.get("/health")
def health():
    return {"status": "ok", "data_mode": settings.data_mode,
            "repo": type(app.state.repo).__name__ if hasattr(app.state, "repo") else "booting",
            "ml_loaded": bool(getattr(getattr(app.state, "ml", None), "_loaded", False))}


app.include_router(core.router)
app.include_router(tickets.router)
app.include_router(ps2.router)
app.include_router(admin.router)
