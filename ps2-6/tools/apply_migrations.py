"""Apply supabase/migrations/*.sql in order using SUPABASE_DB_URL.

Tracks applied migrations in public.schema_migrations inside a transaction per file.
Never prints connection strings or secrets.

Usage:
  python Hackathon-Project/tools/apply_migrations.py
"""
from __future__ import annotations

import hashlib
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS_DIR = ROOT / "supabase" / "migrations"


def _load_env() -> None:
    for env_path in (ROOT / "backend" / ".env", ROOT.parent / ".env"):
        if not env_path.is_file():
            continue
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            os.environ.setdefault(k, v)


def _connect(db_url: str):
    try:
        import psycopg  # type: ignore
        return psycopg.connect(db_url), "psycopg"
    except ImportError:
        pass
    try:
        import psycopg2  # type: ignore
        return psycopg2.connect(db_url), "psycopg2"
    except ImportError:
        raise SystemExit(
            "Missing Postgres driver. Install psycopg[binary] (or psycopg2-binary) to apply migrations."
        )


def main() -> int:
    _load_env()
    db_url = os.environ.get("SUPABASE_DB_URL", "").strip()
    if not db_url:
        print("ERROR: SUPABASE_DB_URL is not set in backend/.env or environment.", file=sys.stderr)
        return 1

    files = sorted(MIGRATIONS_DIR.glob("*.sql"))
    if not files:
        print("No migration files found.")
        return 0

    conn, driver = _connect(db_url)
    try:
        with conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    create table if not exists public.schema_migrations (
                      filename text primary key,
                      checksum text not null,
                      applied_at timestamptz not null default now()
                    );
                    """
                )
        for path in files:
            sql = path.read_text(encoding="utf-8")
            checksum = hashlib.sha256(sql.encode("utf-8")).hexdigest()
            with conn.cursor() as cur:
                cur.execute(
                    "select checksum from public.schema_migrations where filename = %s",
                    (path.name,),
                )
                row = cur.fetchone()
            if row:
                if row[0] == checksum:
                    print(f"SKIP {path.name} (already applied)")
                    continue
                print(f"RE-APPLY {path.name} (checksum changed)")
            else:
                print(f"APPLY {path.name} ...")

            with conn:
                with conn.cursor() as cur:
                    cur.execute(sql)
                    cur.execute(
                        """
                        insert into public.schema_migrations (filename, checksum)
                        values (%s, %s)
                        on conflict (filename) do update
                          set checksum = excluded.checksum, applied_at = now()
                        """,
                        (path.name, checksum),
                    )
            print(f"DONE {path.name} ({driver})")
    finally:
        conn.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
