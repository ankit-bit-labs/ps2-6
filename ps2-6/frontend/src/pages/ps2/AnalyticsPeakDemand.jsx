import React, { useMemo, useState } from "react";
import { Activity, TrendingUp, ArrowDown, Clock } from "lucide-react";
import { formatDemand, formatNumber } from "../../utils/analyticsUtils.js";
import { MultiLineChart } from "../../components/ps2/AnalyticsCharts.jsx";
import { DataNotice, KpiCard } from "../../components/ps2/AnalyticsUI.jsx";

export function PeakDemandAnalysis({ areas, settings }) {
  const [selectedIds, setSelectedIds] = useState([
    "AREA-A",
    "AREA-B",
    "AREA-C",
    "AREA-D",
    "AREA-E",
  ]);
  const [viewMode, setViewMode] = useState("daily"); // daily | weekly | monthly
  const [rangeDays, setRangeDays] = useState(14);

  const toggleArea = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const scaleDemand = (kw) =>
    settings.demandUnit === "MW" ? Number((kw / 1000).toFixed(2)) : Math.round(kw);

  const selectedAreas = useMemo(
    () => areas.filter((a) => selectedIds.includes(a.id)),
    [areas, selectedIds]
  );

  const getSeriesForArea = (area) => {
    if (viewMode === "weekly") return area.weekly;
    if (viewMode === "monthly") return area.monthly;
    return area.daily.slice(-rangeDays);
  };

  const labels = useMemo(() => {
    if (!areas.length) return [];
    return getSeriesForArea(areas[0]).map((pt) => pt.label);
  }, [areas, viewMode, rangeDays]);

  const chartSeries = useMemo(() => {
    return selectedAreas.map((area) => ({
      id: area.id,
      name: area.shortName,
      color: area.color,
      values: getSeriesForArea(area).map((pt) => scaleDemand(pt.peakDemandKw)),
    }));
  }, [selectedAreas, viewMode, rangeDays, settings.demandUnit]);

  // Compute Peak Demand Summary across selected areas (or empty fallback)
  const summary = useMemo(() => {
    if (!selectedAreas.length) return null;

    let highestArea = null;
    let highestKw = -1;
    let highestDate = "";
    let highestTime = "";
    let lowestArea = null;
    let lowestKw = Infinity;
    let totalPeakSum = 0;
    let totalCount = 0;

    const areaRows = selectedAreas.map((area) => {
      const s = getSeriesForArea(area);
      const areaPeakPt = s.reduce(
        (best, pt) => (pt.peakDemandKw > best.peakDemandKw ? pt : best),
        s[0]
      );
      const areaMinPt = s.reduce(
        (best, pt) => (pt.minDemandKw < best.minDemandKw ? pt : best),
        s[0]
      );
      const avgPeakKw = s.reduce((sum, pt) => sum + pt.peakDemandKw, 0) / Math.max(1, s.length);

      totalPeakSum += s.reduce((sum, pt) => sum + pt.peakDemandKw, 0);
      totalCount += s.length;

      if (areaPeakPt.peakDemandKw > highestKw) {
        highestKw = areaPeakPt.peakDemandKw;
        highestArea = area;
        highestDate = areaPeakPt.label;
        highestTime = areaPeakPt.peakTime || area.peakHour;
      }
      if (areaMinPt.minDemandKw < lowestKw) {
        lowestKw = areaMinPt.minDemandKw;
        lowestArea = area;
      }

      return {
        id: area.id,
        name: area.name,
        division: area.division,
        color: area.color,
        peakKw: areaPeakPt.peakDemandKw,
        minKw: areaMinPt.minDemandKw,
        avgPeakKw,
        peakDate: areaPeakPt.label,
        peakTime: areaPeakPt.peakTime || area.peakHour,
      };
    });

    return {
      highestArea,
      highestKw,
      highestDate,
      highestTime,
      lowestArea,
      lowestKw,
      avgPeakKw: totalCount ? totalPeakSum / totalCount : 0,
      areaRows,
    };
  }, [selectedAreas, viewMode, rangeDays]);

  return (
    <div className="stack page-enter" style={{ gap: 20 }}>
      <DataNotice>
        <strong>Interactive Area Checkboxes:</strong> Check or uncheck any area on the left to add
        or remove its peak demand line immediately. Comparison summary updates automatically.
      </DataNotice>

      {/* Peak Demand Summary KPIs */}
      {summary ? (
        <section className="grid grid-cols-4 grid-kpi-mobile-2">
          <KpiCard
            label="Highest Peak Demand Area"
            value={summary.highestArea?.shortName || "-"}
            note={summary.highestArea?.division}
            icon={TrendingUp}
            iconTone="red"
          />
          <KpiCard
            label="Highest Recorded Demand"
            value={formatDemand(summary.highestKw, settings.demandUnit).value}
            unit={settings.demandUnit}
            note={`Recorded in ${summary.highestArea?.shortName}`}
            icon={Activity}
            iconTone="cyan"
          />
          <KpiCard
            label="Lowest Demand Area"
            value={summary.lowestArea?.shortName || "-"}
            note={`Low: ${formatDemand(summary.lowestKw, settings.demandUnit).value} ${settings.demandUnit}`}
            icon={ArrowDown}
            iconTone="green"
          />
          <KpiCard
            label="Avg Peak & Occurrence"
            value={formatDemand(summary.avgPeakKw, settings.demandUnit).value}
            unit={settings.demandUnit}
            note={`Peak at ${summary.highestDate}, ${summary.highestTime}`}
            icon={Clock}
            iconTone="purple"
          />
        </section>
      ) : (
        <DataNotice variant="warn">
          Select at least one area checkbox below to calculate peak demand metrics.
        </DataNotice>
      )}

      {/* Main Split: Checkbox Selector + Peak Demand Graph */}
      <section className="grid grid-sidebar-split">
        <div className="glass-card">
          <div className="flex-between" style={{ marginBottom: 10 }}>
            <h3 className="card-title">Select Areas</h3>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              {selectedIds.length}/{areas.length}
            </span>
          </div>
          <div className="flex-row" style={{ gap: 6, marginBottom: 12 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSelectedIds(areas.map((a) => a.id))}
            >
              All
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSelectedIds(["AREA-A", "AREA-B", "AREA-C", "AREA-D", "AREA-E"])}
            >
              A–E
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => setSelectedIds([])}
            >
              Clear
            </button>
          </div>

          <div className="checkbox-list">
            {areas.map((area) => {
              const checked = selectedIds.includes(area.id);
              const latestPeak = area.daily[area.daily.length - 1]?.peakDemandKw || 0;
              const formatted = formatDemand(latestPeak, settings.demandUnit);
              return (
                <label
                  key={area.id}
                  className={`checkbox-row ${checked ? "checked" : ""}`}
                >
                  <span className="checkbox-left">
                    <input
                      type="checkbox"
                      className="checkbox-input"
                      checked={checked}
                      onChange={() => toggleArea(area.id)}
                    />
                    <span className="series-swatch" style={{ background: area.color }} />
                    <span className="checkbox-label">{area.shortName}</span>
                  </span>
                  <span className="checkbox-meta tabular">
                    {formatted.value} {formatted.unit}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Area-Wise Peak Demand Comparison</h3>
              <p className="card-subtitle">
                {viewMode === "daily"
                  ? `Daily peak demand over last ${rangeDays} days`
                  : viewMode === "weekly"
                  ? "Weekly peak demand over 12 weeks"
                  : "Monthly peak demand across 12 months"}{" "}
                ({settings.demandUnit})
              </p>
            </div>
            <div className="flex-row">
              <div className="segmented" role="tablist" aria-label="Peak demand view">
                {["daily", "weekly", "monthly"].map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={viewMode === m}
                    className={`segmented-btn ${viewMode === m ? "active" : ""}`}
                    onClick={() => setViewMode(m)}
                  >
                    {m.charAt(0).toUpperCase() + m.slice(1)}
                  </button>
                ))}
              </div>
              {viewMode === "daily" && (
                <select
                  className="select"
                  style={{ width: "auto", minWidth: 118 }}
                  value={rangeDays}
                  onChange={(e) => setRangeDays(Number(e.target.value))}
                  aria-label="Date range"
                >
                  <option value={7}>7 Days</option>
                  <option value={14}>14 Days</option>
                  <option value={30}>30 Days</option>
                </select>
              )}
            </div>
          </div>

          <MultiLineChart
            labels={labels}
            series={chartSeries}
            unit={settings.demandUnit}
            height={360}
            emptyText="Check one or more areas on the left to plot their peak demand curve."
          />
        </div>
      </section>

      {/* Peak Demand Comparison Summary Table */}
      {summary && (
        <section className="glass-card glass-card-flush">
          <div style={{ padding: "18px 20px 10px" }}>
            <h3 className="card-title">Peak Demand Summary by Selected Area</h3>
            <p className="card-subtitle">
              Comparing peak demand, lowest demand, average peak, and occurrence time.
            </p>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Area</th>
                  <th>Division</th>
                  <th className="num">Peak Demand ({settings.demandUnit})</th>
                  <th className="num">Lowest Demand ({settings.demandUnit})</th>
                  <th className="num">Avg Peak ({settings.demandUnit})</th>
                  <th>Peak Date</th>
                  <th>Peak Time</th>
                </tr>
              </thead>
              <tbody>
                {summary.areaRows
                  .slice()
                  .sort((a, b) => b.peakKw - a.peakKw)
                  .map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div className="flex-row" style={{ gap: 8, flexWrap: "nowrap" }}>
                          <span className="series-swatch" style={{ background: r.color }} />
                          <span className="row-primary">{r.name}</span>
                        </div>
                      </td>
                      <td>{r.division}</td>
                      <td className="num" style={{ color: "var(--pm-danger)", fontWeight: 600 }}>
                        {formatDemand(r.peakKw, settings.demandUnit).value}
                      </td>
                      <td className="num" style={{ color: "var(--pm-success)" }}>
                        {formatDemand(r.minKw, settings.demandUnit).value}
                      </td>
                      <td className="num">
                        {formatDemand(r.avgPeakKw, settings.demandUnit).value}
                      </td>
                      <td>{r.peakDate}</td>
                      <td className="tabular">{r.peakTime}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
