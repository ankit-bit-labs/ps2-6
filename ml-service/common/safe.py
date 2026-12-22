"""Guard so only aggregates (never rows or identifiers) are printed."""
from __future__ import annotations

import re

import pandas as pd

# Forbidden substrings (uppercase) that would expose identifiers.
_FORBIDDEN_SUBSTRINGS = ("METER", "CONSUMER", "CONTRACT")
# "ID" is forbidden only as a separate token (e.g. meter_id, segment_id, id)
# so ordinary words like "valid" are not blocked.
_FORBIDDEN_ID = re.compile(r"(^|_)ID($|_)")


def _is_forbidden(column: str) -> bool:
    up = str(column).upper()
    if any(tok in up for tok in _FORBIDDEN_SUBSTRINGS):
        return True
    return bool(_FORBIDDEN_ID.search(up))


def safe_summary(df: pd.DataFrame, group_col: str | None = None,
                 count_col: str = "n_members", min_group: int = 20) -> pd.DataFrame:
    """Return an aggregate table that is safe to print.

    Raises ValueError if any column looks like an identifier, or if a grouped
    table has a group smaller than ``min_group``.
    """
    bad = [c for c in df.columns if _is_forbidden(c)]
    if bad:
        raise ValueError(f"Refusing to print table with identifier-like columns: {bad}")
    if group_col is not None and group_col in df.columns:
        if count_col in df.columns:
            smallest = int(df[count_col].min())
        else:
            smallest = int(df[group_col].value_counts().min())
        if smallest < min_group:
            raise ValueError(f"Refusing to print table: smallest group has {smallest} < {min_group}")
    return df


def safe_print(df: pd.DataFrame, **kwargs) -> None:
    """Print a safe aggregate table."""
    print(safe_summary(df, **kwargs).to_string(index=False))
