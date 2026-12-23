"""Fetch missing Problem-2 tables from the manifest URL in $MANIFEST_URL.

Never prints URLs or rows. Usage:
  python tools/fetch_ps2.py manifest   # summary only
  python tools/fetch_ps2.py download   # resumable download of the 4 tables
  python tools/fetch_ps2.py verify     # aggregate verification
"""
import sys, os, json, time, urllib.request, urllib.error
from pathlib import Path

DATA = Path(r"C:\Hackathon\data")
TABLES = ["meter_events", "meter_power_fail_events", "meter_registers", "consumer_billing"]
SKIP = ["meter_load_survey", "consumer_details"]
TIME_COL = {"meter_events": "EVENT_TIME", "meter_power_fail_events": "EVENT_TIME",
            "meter_registers": "END_TIME", "consumer_billing": "pstng_mnth"}
ID_COL = {"meter_events": "METER_CODE", "meter_power_fail_events": "METER_CODE",
          "meter_registers": "METER_CODE", "consumer_billing": "contract_account_code"}


def manifest():
    url = os.environ.get("MANIFEST_URL")
    if not url:
        raise SystemExit("MANIFEST_URL env var is not set")
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=90) as r:
        return json.loads(r.read().decode("utf-8"))


def files_of(m):
    if isinstance(m, dict):
        for k in ("files", "data", "items", "result"):
            if k in m:
                m = m[k]; break
    if isinstance(m, dict):
        m = m.get("files", m)
    if isinstance(m, dict):
        # maybe {path: {...}} mapping
        out = []
        for p, v in m.items():
            if isinstance(v, dict):
                out.append({"path": v.get("path", p), "size": v.get("size"), "url": v.get("url")})
            else:
                out.append({"path": p, "size": v, "url": None})
        return out
    return m if isinstance(m, list) else []


def cmd_manifest():
    fs = files_of(manifest())
    total = sum(int(f.get("size") or 0) for f in fs)
    folders = sorted({str(f.get("path", "")).split("/")[0] for f in fs})
    print("manifest files:", len(fs), "total_size_bytes:", total, "top_level_folders:", folders)
    want = [f for f in fs if any(t in str(f.get("path", "")).lower() for t in TABLES)]
    print("target table files:", len(want), "target_size_bytes:", sum(int(f.get("size") or 0) for f in want))


def _dest(path):
    p = str(path).lstrip("/").lstrip("\\")
    # strip a leading bucket/feed prefix if the manifest nests under one folder
    parts = p.split("/")
    return DATA.joinpath(*parts)


def _download_one(f):
    path, size, url = f.get("path"), int(f.get("size") or 0), f.get("url")
    if not url:
        print("  SKIP no-url", path); return False
    dest = _dest(path)
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size == size:
        print("  SKIP exists", dest.name, size); return True
    have = dest.stat().st_size if dest.exists() else 0
    for attempt in range(6):
        try:
            headers = {"User-Agent": "Mozilla/5.0"}
            if have:
                headers["Range"] = f"bytes={have}-"
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=120) as r, open(dest, "ab" if have else "wb") as out:
                if have and r.status == 200:
                    out.seek(0); out.truncate(0); have = 0  # server ignored Range -> restart
                while True:
                    chunk = r.read(1 << 20)
                    if not chunk:
                        break
                    out.write(chunk); have += len(chunk)
            if dest.stat().st_size == size:
                print("  OK", dest.name, size); return True
            if dest.stat().st_size > size:
                dest.unlink()
            have = dest.stat().st_size if dest.exists() else 0
        except Exception as e:
            have = dest.stat().st_size if dest.exists() else 0
            time.sleep(2 * (attempt + 1))
    print("  FAIL", path, "got", have, "of", size); return False


def cmd_download():
    fs = files_of(manifest())
    want = [f for f in fs if any(t in str(f.get("path", "")).lower() for t in TABLES)]
    # skip tables already complete locally (same size handled per-file anyway)
    ok = sum(1 for f in want if _download_one(f))
    print(f"downloaded {ok}/{len(want)} target files")


def _files_for(table):
    out = []
    tl = table.lower()
    for p in DATA.rglob("*"):
        if p.is_file() and p.suffix.lower() == ".parquet" and tl in str(p).lower():
            out.append(p)
    return sorted(set(out))


def _duck(paths):
    import duckdb
    return duckdb.connect(), ",".join(f"read_parquet('{str(p).replace(chr(92),'/')}')" if p.suffix=='.parquet' else f"read_csv('{str(p).replace(chr(92),'/')}', header=true, all_varchar=false)" for p in paths)


def cmd_verify():
    import duckdb
    con = duckdb.connect()
    for t in TABLES:
        files = _files_for(t)
        if not files:
            print(t, "FILES 0"); continue
        tc = TIME_COL[t]; ic = ID_COL[t]
        src = " union all by name ".join(
            f"select * from read_parquet('{str(p).replace(chr(92),'/')}')" for p in files)
        if not src:
            print(t, "no parquet files"); continue
        con.execute(f"create or replace temp table tt as {src}")
        cols = [r[0] for r in con.execute("describe tt").fetchall()]
        tc = tc if tc in cols else (ic if ic in cols else cols[-1])
        ic = ic if ic in cols else tc
        n = con.execute("select count(*) from tt").fetchone()[0]
        distinct = con.execute(f"select count(distinct \"{ic}\") from tt").fetchone()[0]
        # monthly counts
        if tc == "pstng_mnth":
            mon = con.execute(f"select \"{tc}\", count(*) from tt group by 1 order by 1").fetchall()
        else:
            mon = con.execute(f"select strftime('%Y-%m', \"{tc}\") m, count(*) from tt group by 1 order by 1").fetchall()
        rng = con.execute(f"select min(\"{tc}\"), max(\"{tc}\") from tt").fetchone()
        # coverage Sep2025-Sep2026 in non-test splits
        cov = None
        try:
            cov = con.execute(f"""select count(*) from tt where "{tc}" >= '2025-09-01' and "{tc}" < '2026-10-01'""").fetchone()[0]
        except Exception:
            pass
        print(f"{t}: files={len(files)} rows={n} meters={distinct} range={rng[0]}..{rng[1]} cov_rows={cov}")
        print("   months:", {str(m): int(c) for m, c in mon})
    # power-fail pairing
    pf = _files_for("meter_power_fail_events")
    if pf:
        src = " union all by name ".join(
            f"select * from read_parquet('{str(p).replace(chr(92),'/')}')" for p in pf)
        con.execute(f"create or replace temp table pf as {src}")
        cols = [r[0] for r in con.execute("describe pf").fetchall()]
        ec = "EVENT_CATEGORY" if "EVENT_CATEGORY" in cols else cols[2]
        q = f"""
        with o as (select METER_CODE, MASTER_EVENT_DESCRIPTION, EVENT_TIME,
                   row_number() over (partition by METER_CODE, MASTER_EVENT_DESCRIPTION order by EVENT_TIME) rn
                   from pf where "{ec}"='Occurrence'),
        r as (select METER_CODE, MASTER_EVENT_DESCRIPTION, EVENT_TIME,
                   row_number() over (partition by METER_CODE, MASTER_EVENT_DESCRIPTION order by EVENT_TIME) rn
                   from pf where "{ec}"='Restoration')
        select (select count(*) from o) occ,
               (select count(*) from r) rest,
               (select count(*) from o join r using(METER_CODE,MASTER_EVENT_DESCRIPTION,rn)) paired"""
        try:
            print("power_fail pairing (occ,rest,paired_by_seq):", con.execute(q).fetchone())
        except Exception as e:
            print("power_fail pairing error:", e)


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "manifest"
    {"manifest": cmd_manifest, "download": cmd_download, "verify": cmd_verify}[cmd]()
