"""Read-only inventory of C:\\Hackathon\\data. Prints aggregates only."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import duckdb
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from common.safe import safe_print
from config import DATA_DIR, REPORTS_DIR, TABLE_COLUMNS

TIME_COLUMNS = ["INTERVAL_END_TIME", "EVENT_TIME", "END_TIME", "pstng_mnth"]
KEY_COLUMNS = ["METER_CODE", "meter_code", "contract_account_code"]


def _csv_pattern(path: Path) -> str:
    return str(path).replace("\\", "/")


def _schema(con, path: Path) -> tuple[list[str], dict[str, str]]:
    pat = _csv_pattern(path)
    rows = con.execute(
        f"DESCRIBE SELECT * FROM read_csv('{pat}', header=true, auto_detect=true)"
    ).fetchall()
    names = [r[0] for r in rows]
    types = {r[0]: str(r[1]) for r in rows}
    return names, types


def _count(con, path: Path) -> int:
    pat = _csv_pattern(path)
    return int(con.execute(f"SELECT COUNT(*) FROM read_csv('{pat}', header=true)").fetchone()[0])


def _date_range(con, path: Path, columns: list[str]):
    col = next((c for c in TIME_COLUMNS if c in columns), None)
    key = next((c for c in KEY_COLUMNS if c in columns), None)
    if col is None:
        return None, None, None
    pat = _csv_pattern(path)
    sql = f"SELECT MIN(\"{col}\"), MAX(\"{col}\") FROM read_csv('{pat}', header=true)"
    dmin, dmax = con.execute(sql).fetchone()
    ndist = None
    if key is not None:
        ndist = int(
            con.execute(
                f"SELECT COUNT(DISTINCT \"{key}\") FROM read_csv('{pat}', header=true)"
            ).fetchone()[0]
        )
    return str(dmin), str(dmax), ndist


def _table_for(stem: str) -> str:
    for table in TABLE_COLUMNS:
        if stem == table or stem.startswith(table + "_"):
            return table
    return stem


def main() -> None:
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    con = duckdb.connect()
    files = sorted(p for p in DATA_DIR.iterdir() if p.is_file() and p.suffix.lower() == ".csv")
    records = []
    for p in files:
        stem = p.stem
        table = _table_for(stem)
        columns, types = _schema(con, p)
        n_rows = _count(con, p)
        dmin, dmax, ndist = _date_range(con, p, columns)
        records.append({
            "file": p.name,
            "table": table,
            "size_mb": round(p.stat().st_size / 1e6, 3),
            "n_rows": n_rows,
            "n_cols": len(columns),
            "columns": columns,
            "column_types": types,
            "date_min": dmin,
            "date_max": dmax,
            "n_distinct_keys": ndist,
            "has_energy": "Int-kWh-I" in columns,
        })
    con.close()

    # Aggregate per table.
    tables: dict[str, dict] = {}
    for r in records:
        t = tables.setdefault(r["table"], {
            "n_files": 0, "n_rows": 0, "size_mb": 0.0,
            "date_min": None, "date_max": None, "has_energy": False,
            "n_cols": 0, "columns": [],
        })
        t["n_files"] += 1
        t["n_rows"] += r["n_rows"]
        t["size_mb"] = round(t["size_mb"] + r["size_mb"], 3)
        t["n_cols"] = max(t["n_cols"], r["n_cols"])
        t["has_energy"] = t["has_energy"] or r["has_energy"]
        if not t["columns"]:
            t["columns"] = r["columns"]
        for k, v in (("date_min", r["date_min"]), ("date_max", r["date_max"])):
            if v is None:
                continue
            cur = t[k]
            if cur is None or (k == "date_min" and v < cur) or (k == "date_max" and v > cur):
                t[k] = v

    summary = pd.DataFrame([
        {
            "table": name,
            "n_files": t["n_files"],
            "n_rows": t["n_rows"],
            "size_mb": t["size_mb"],
            "date_min": t["date_min"],
            "date_max": t["date_max"],
            "has_energy": "yes" if t["has_energy"] else "no",
        }
        for name, t in sorted(tables.items())
    ])

    out = {
        "data_dir": str(DATA_DIR),
        "n_files": len(records),
        "tables": tables,
        "files": records,
    }
    out_path = REPORTS_DIR / "data_inventory.json"
    out_path.write_text(json.dumps(out, indent=2), encoding="utf-8")

    print(f"Inventoried {len(records)} files in {DATA_DIR}")
    safe_print(summary)
    print(f"Report written to {out_path}")


if __name__ == "__main__":
    main()
