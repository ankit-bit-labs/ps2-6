"""Supabase JWT verification + role guard.

Verification order:
 1. JWKS asymmetric (ES256/RS256) via PyJWKClient — current Supabase default.
 2. HS256 with SUPABASE_JWT_SECRET (legacy projects).
 3. Fallback: POST {SUPABASE_URL}/auth/v1/user with the token (get_user).

exp / aud / issuer are checked by PyJWT where applicable. The caller's role is
read from the profiles table (never user-editable metadata) and cached 30 s.
"""
from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Callable

import httpx
import jwt
from fastapi import Depends, HTTPException, Request
from jwt import PyJWKClient

from backend.app.core.config import get_settings

_settings = get_settings()
_jwks = None
_profile_cache: dict[str, tuple[float, "Principal"]] = {}
CACHE_TTL = 30.0


def _supabase_url() -> str:
    return (_settings.supabase_url or "").rstrip("/")


def _jwks_client() -> PyJWKClient | None:
    global _jwks
    base = _supabase_url()
    if _jwks is None and base:
        try:
            _jwks = PyJWKClient(f"{base}/auth/v1/.well-known/jwks.json")
        except Exception:
            _jwks = None
    return _jwks


def _decode(token: str) -> dict:
    """Return verified claims or raise 401."""
    base = _supabase_url()
    # 1. JWKS
    client = _jwks_client()
    if client is not None:
        try:
            key = client.get_signing_key_from_jwt(token)
            return jwt.decode(
                token, key.key,
                algorithms=["ES256", "RS256"],
                audience=_settings.supabase_jwt_audience,
                issuer=f"{base}/auth/v1",
                options={"require": ["exp", "sub"]},
            )
        except jwt.PyJWTError:
            pass  # fall through to HS256 / get_user
    # 2. HS256 legacy
    if _settings.supabase_jwt_secret:
        try:
            return jwt.decode(
                token, _settings.supabase_jwt_secret,
                algorithms=["HS256"],
                audience=_settings.supabase_jwt_audience,
                issuer=f"{base}/auth/v1",
                options={"require": ["exp", "sub"]},
            )
        except jwt.PyJWTError:
            pass
    # 3. get_user fallback (also validates token server-side)
    if base and _settings.supabase_secret_key:
        r = httpx.get(
            f"{base}/auth/v1/user",
            headers={"apikey": _settings.supabase_secret_key,
                     "Authorization": f"Bearer {token}"},
            timeout=10,
        )
        if r.status_code == 200:
            u = r.json()
            return {"sub": u["id"], "email": u.get("email", ""),
                    "role": "authenticated", "aud": "authenticated"}
    raise HTTPException(401, "Invalid or expired token")


@dataclass
class Principal:
    id: str
    email: str
    role: str
    full_name: str = ""
    employee_id: str | None = None
    consumer_alias: str | None = None
    division_id: str | None = None
    language: str = "en"
    active: bool = True
    phone: str | None = None


def invalidate_profile_cache(user_id: str) -> None:
    _profile_cache.pop(user_id, None)


def _profile_for(user_id: str, repo, email: str = "") -> Principal | None:
    now = time.monotonic()
    hit = _profile_cache.get(user_id)
    if hit and now - hit[0] < CACHE_TTL:
        cached = hit[1]
        if email and not cached.email:
            return Principal(
                id=cached.id, email=email, role=cached.role,
                full_name=cached.full_name, employee_id=cached.employee_id,
                consumer_alias=cached.consumer_alias,
                division_id=cached.division_id, language=cached.language,
                active=cached.active, phone=cached.phone,
            )
        return cached
    p = repo.get_profile(user_id)
    if p is None:
        return None
    principal = Principal(
        id=str(p["id"]),
        email=email or p.get("email") or "",
        role=p["role"],
        full_name=p.get("full_name") or "",
        employee_id=p.get("employee_id"),
        consumer_alias=p.get("consumer_alias"),
        division_id=p.get("division_id"),
        language=p.get("language") or "en",
        active=bool(p.get("active", True)),
        phone=p.get("phone"),
    )
    _profile_cache[user_id] = (now, principal)
    return principal


def get_principal(request: Request) -> Principal:
    auth = request.headers.get("authorization", "")
    if not auth.lower().startswith("bearer "):
        raise HTTPException(401, "Missing bearer token")
    claims = _decode(auth[7:].strip())
    repo = request.app.state.repo
    principal = _profile_for(claims["sub"], repo, email=claims.get("email") or "")
    if principal is None:
        raise HTTPException(403, "No profile for this user")
    if not principal.active:
        raise HTTPException(403, "Account deactivated")
    return principal


def require_roles(*roles: str) -> Callable:
    def dep(p: Principal = Depends(get_principal)) -> Principal:
        if p.role not in roles:
            raise HTTPException(403, f"Role '{p.role}' not permitted")
        return p
    return dep
