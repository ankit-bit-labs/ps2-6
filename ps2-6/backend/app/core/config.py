"""Backend configuration — pydantic-settings, fails fast on missing env."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# ml-service is the import root for all ML code.
_BACKEND = Path(__file__).resolve().parents[2]
_ML = Path(__file__).resolve().parents[3] / "ml-service"
import sys
if str(_ML) not in sys.path:
    sys.path.insert(0, str(_ML))


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(_BACKEND / ".env"), ".env"),
        extra="ignore",
    )

    # Supabase (secret key stays server-side only)
    supabase_url: str = ""
    supabase_publishable_key: str = ""
    supabase_secret_key: str = ""
    supabase_db_url: str = ""
    supabase_jwt_secret: str = ""          # legacy HS256 fallback
    supabase_jwt_audience: str = "authenticated"

    # ML
    model_dir: str = str(_ML / "models_ps6_final")
    ps2_model_dir: str = ""
    data_mode: str = "synthetic"           # synthetic | real

    # API
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173"
    rate_limit_tickets_per_min: int = 30
    rate_limit_admin_per_min: int = 30

    # Simulator
    meter_simulator: bool = False
    sim_tick_seconds: int = 15

    # Demo seed
    seed_user_password: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def ml_path(self) -> Path:
        return Path(self.model_dir)

    def require_supabase(self) -> None:
        missing = [k for k, v in {
            "SUPABASE_URL": self.supabase_url,
            "SUPABASE_SECRET_KEY": self.supabase_secret_key,
        }.items() if not v]
        if missing:
            raise RuntimeError(f"Missing required env: {', '.join(missing)}")


@lru_cache
def get_settings() -> Settings:
    return Settings()
