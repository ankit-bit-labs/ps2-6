"""DuckDB helpers for reading folders/globs of part-files."""
from __future__ import annotations

import duckdb


def connect() -> duckdb.DuckDBPyConnection:
    """Return a DuckDB connection."""
    return duckdb.connect()


def parquet_glob(folder_or_pattern: str) -> str:
    """Return a forward-slash glob string for parquet files."""
    return folder_or_pattern.replace("\\", "/")


def read_parquet(pattern: str):
    """Read parquet files into a DuckDB relation (lazy)."""
    con = connect()
    return con.execute(f"SELECT * FROM read_parquet('{pattern}', union_by_name=true)")


def read_csv(pattern: str, header: bool = True):
    """Read CSV file(s) into a DuckDB relation (lazy)."""
    con = connect()
    return con.execute(
        f"SELECT * FROM read_csv('{pattern}', header={str(header).lower()}, union_by_name=true)"
    )


def copy_to_parquet(sql: str, dest: str) -> None:
    """Run a DuckDB query and write the result to parquet."""
    con = connect()
    try:
        con.execute(f"COPY ({sql}) TO '{dest.replace(chr(92), '/')}' (FORMAT PARQUET)")
    finally:
        con.close()
