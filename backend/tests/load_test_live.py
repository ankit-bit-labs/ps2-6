"""Lightweight concurrent load smoke test against the live FastAPI server.

Run only after Supabase credentials + backend are running:
  python Hackathon-Project/backend/tests/load_test_live.py
"""
from __future__ import annotations

import asyncio
import os
import statistics
import time

import httpx

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
PUB_KEY = os.environ["SUPABASE_PUBLISHABLE_KEY"]
SEED_PASSWORD = os.environ.get("SEED_USER_PASSWORD", "Demo@12345")
API_BASE = os.environ.get("API_BASE_URL", "http://127.0.0.1:8000").rstrip("/")
CONCURRENCY = int(os.environ.get("LOAD_CONCURRENCY", "10"))
REQUESTS = int(os.environ.get("LOAD_REQUESTS", "50"))


async def main() -> None:
    async with httpx.AsyncClient(timeout=20) as client:
        r = await client.post(
            f"{SUPABASE_URL}/auth/v1/token?grant_type=password",
            headers={"apikey": PUB_KEY, "Content-Type": "application/json"},
            json={"email": "admin@demo.power", "password": SEED_PASSWORD},
        )
        r.raise_for_status()
        token = r.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        sem = asyncio.Semaphore(CONCURRENCY)
        latencies: list[float] = []
        errors = 0

        async def hit(i: int) -> None:
            nonlocal errors
            path = "/api/v1/tickets" if i % 2 == 0 else "/api/v1/dashboard/authority"
            async with sem:
                t0 = time.perf_counter()
                try:
                    resp = await client.get(f"{API_BASE}{path}", headers=headers)
                    if resp.status_code >= 400:
                        errors += 1
                except Exception:
                    errors += 1
                finally:
                    latencies.append((time.perf_counter() - t0) * 1000)

        t_start = time.perf_counter()
        await asyncio.gather(*(hit(i) for i in range(REQUESTS)))
        total_s = time.perf_counter() - t_start

    latencies.sort()
    p50 = statistics.median(latencies)
    p95 = latencies[min(len(latencies) - 1, int(len(latencies) * 0.95))]
    print(f"requests={REQUESTS} concurrency={CONCURRENCY} total_s={total_s:.2f} errors={errors} p50_ms={p50:.1f} p95_ms={p95:.1f}")
    if errors:
        raise SystemExit(1)


if __name__ == "__main__":
    asyncio.run(main())
