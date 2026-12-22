"""PS2 routes — forecast / anomalies / segments / peak (tier 2, read-only)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from starlette.concurrency import run_in_threadpool

from backend.app.core.security import Principal, require_roles
from backend.app.models.schemas import AnomalyOut, SegmentOut
from backend.app.services.ml_registry import ModelUnavailable
from backend.app.services.ps2_service import recompute_all

router = APIRouter(prefix="/api/v1/ps2", tags=["ps2"])

_ANALYST_ROLES = ("consumer", "grievance", "authority", "analyst")

_SEGMENT_RECS = {
    "SEG-0": "Promote off-peak tariff scheduling and power-factor correction.",
    "SEG-1": "Offer residential energy-saving tips and smart-alert thresholds.",
    "SEG-2": "Recommend commercial Time-of-Day (ToD) load shifting.",
    "SEG-3": "Inspect meter health and intermittent supply stability.",
    "SEG-4": "Audit night-time base load for potential bypass or unscheduled loads.",
}


def _repo(request: Request):
    return request.app.state.repo


def _check_meter_access(repo, p: Principal, meter_alias: str) -> dict:
    m = repo.get_meter(meter_alias)
    if m is None:
        raise HTTPException(404, "Meter not found")
    if p.role == "consumer" and m.get("consumer_id") != p.id:
        raise HTTPException(404, "Meter not found")
    if p.role == "fieldworker":
        raise HTTPException(403, "Field workers cannot read meter analytics")
    return m


@router.get("/forecast/{meter_alias}")
def forecast(meter_alias: str, request: Request,
             p: Principal = Depends(require_roles(*_ANALYST_ROLES)),
             days: int = 7):
    _check_meter_access(_repo(request), p, meter_alias)
    rows = _repo(request).ml_forecasts_for_meter(meter_alias, limit=max(days, 1))
    if not rows:
        raise HTTPException(503, "Forecast data not available for this meter")
    return {"meter_alias": meter_alias, "days": rows[:days]}


@router.get("/anomalies", response_model=list[AnomalyOut])
def anomalies(request: Request,
              p: Principal = Depends(require_roles(*_ANALYST_ROLES)),
              meter_alias: str | None = None, flagged_only: bool = True):
    repo = _repo(request)
    if meter_alias:
        _check_meter_access(repo, p, meter_alias)
    elif p.role == "consumer":
        # consumers only see their own meters' anomalies
        mine = {m["meter_alias"] for m in repo.meters_for_consumer(p.id)}
        rows = [r for r in repo.ml_anomalies(flagged_only=flagged_only)
                if r.get("meter_alias") in mine]
        return [AnomalyOut(meter_alias=r.get("meter_alias", ""),
                           day=str(r.get("day")) if r.get("day") else None,
                           score=float(r.get("score", 0)), flag=bool(r.get("flag")),
                           reasons=r.get("reasons") or []) for r in rows]
    rows = repo.ml_anomalies(meter_alias=meter_alias, flagged_only=flagged_only)
    return [AnomalyOut(meter_alias=r.get("meter_alias", meter_alias or ""),
                       day=str(r.get("day")) if r.get("day") else None,
                       score=float(r.get("score", 0)), flag=bool(r.get("flag")),
                       reasons=r.get("reasons") or []) for r in rows]


@router.get("/segments", response_model=list[SegmentOut])
def segments(request: Request,
             p: Principal = Depends(require_roles(*_ANALYST_ROLES)),
             meter_alias: str | None = None):
    repo = _repo(request)
    if meter_alias:
        _check_meter_access(repo, p, meter_alias)
    rows = repo.ml_segments(meter_alias)
    if p.role == "consumer":
        mine = {m["meter_alias"] for m in repo.meters_for_consumer(p.id)}
        rows = [r for r in rows if r.get("meter_alias") in mine]
    return [SegmentOut(meter_alias=r.get("meter_alias", meter_alias or ""),
                       segment_id=r.get("segment_id"),
                       segment_name=r.get("segment_name"),
                       recommendation=_SEGMENT_RECS.get(r.get("segment_id"), "Monitor usage profile."))
            for r in rows]


@router.get("/consumption-analytics")
def consumption_analytics(request: Request,
                          p: Principal = Depends(require_roles("grievance", "authority", "analyst"))):
    repo = _repo(request)
    meters = repo.list_meters(approved_only=True, limit=200)
    by_division: dict[str, float] = {}
    by_tariff: dict[str, float] = {}
    total_kwh = 0.0
    for m in meters:
        pts = repo.usage_series(m["meter_alias"], "daily", None, None)
        s = sum(float(pt["kwh"]) for pt in pts)
        total_kwh += s
        div = m.get("division_id") or "UNASSIGNED"
        tar = m.get("tariff") or "domestic"
        by_division[div] = round(by_division.get(div, 0.0) + s, 2)
        by_tariff[tar] = round(by_tariff.get(tar, 0.0) + s, 2)
    return {
        "meters_count": len(meters),
        "total_kwh": round(total_kwh, 2),
        "by_division": by_division,
        "by_tariff": by_tariff,
    }


@router.get("/meter-events")
def meter_events(request: Request,
                 p: Principal = Depends(require_roles(*_ANALYST_ROLES)),
                 meter_alias: str | None = None,
                 limit: int = Query(100, le=500)):
    repo = _repo(request)
    if meter_alias:
        _check_meter_access(repo, p, meter_alias)
        return repo.list_meter_events(meter_alias=meter_alias, limit=limit)
    if p.role == "consumer":
        mine = {m["meter_alias"] for m in repo.meters_for_consumer(p.id)}
        return [e for e in repo.list_meter_events(limit=limit) if e.get("meter_alias") in mine]
    return repo.list_meter_events(limit=limit)


@router.post("/recompute")
async def ps2_recompute(request: Request,
                        p: Principal = Depends(require_roles("authority", "analyst"))):
    settings = request.app.state.settings
    try:
        return await run_in_threadpool(
            recompute_all, _repo(request),
            settings.ps2_model_dir or settings.model_dir, 7,
        )
    except ModelUnavailable as e:
        raise HTTPException(503, str(e))


@router.get("/peak")
def peak(request: Request,
         p: Principal = Depends(require_roles(*_ANALYST_ROLES))):
    """Peak-demand summary from readings (staff: all meters, consumer: own)."""
    repo = _repo(request)
    if p.role == "consumer":
        ms = repo.meters_for_consumer(p.id)
    else:
        ms = repo.list_meters(approved_only=True, limit=200)
    out = []
    for m in ms[:100]:
        alias = m["meter_alias"]
        rows = repo.list_readings(alias)
        if not rows:
            continue
        by_hour: dict[int, float] = {}
        for r in rows[-672:]:  # ~7 days of 15-min intervals
            try:
                h = int(str(r["interval_end"])[11:13])
            except Exception:
                continue
            by_hour[h] = by_hour.get(h, 0.0) + float(r["kwh"])
        if by_hour:
            peak_h = max(by_hour, key=by_hour.get)
            out.append({"meter_alias": alias, "peak_hour": peak_h,
                        "peak_kwh": round(by_hour[peak_h], 3)})
    return {"peak": out}
