"""Run the real PS2 ML models (anomaly, segmentation, demand_forecast) on the
synthetic Supabase readings + meter_events and write ml_* rows.

If model artifacts are missing, prints a clear error and exits non-zero (never fakes).

Usage:
  C:\Hackathon\venv\Scripts\python.exe Hackathon-Project/tools/publish_predictions.py
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from backend.app.repos.supabase_repo import SupabaseRepo  # noqa: E402
from backend.app.services.ml_registry import ModelUnavailable  # noqa: E402
from backend.app.services.ps2_service import recompute_all  # noqa: E402


def _load_env() -> None:
    for env_path in (ROOT / "backend" / ".env", ROOT.parent / ".env"):
        if not env_path.is_file():
            continue
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def main() -> int:
    _load_env()
    url = os.environ.get("SUPABASE_URL", "").strip()
    key = os.environ.get("SUPABASE_SECRET_KEY", "").strip()
    if not (url and key):
        print("ERROR: SUPABASE_URL and SUPABASE_SECRET_KEY must be set.", file=sys.stderr)
        return 1

    repo = SupabaseRepo(url=url, key=key)
    try:
        summary = recompute_all(repo, model_dir=os.environ.get("PS2_MODEL_DIR") or os.environ.get("MODEL_DIR"))
    except ModelUnavailable as e:
        print(f"BLOCKED (models missing): {e}", file=sys.stderr)
        return 2
    print("Published ML predictions:", summary)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
