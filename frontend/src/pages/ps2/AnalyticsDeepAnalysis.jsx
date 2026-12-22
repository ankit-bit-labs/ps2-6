import React, { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { DIVISIONS } from "../../services/analyticsDemoData.js";
import {
  enrichAreas,
  formatDemand,
  formatEnergy,
  formatNumber,
  getTransformerAlertState,
} from "../../utils/analyticsUtils.js";
import { AreaTrendChart, MultiLineChart } from "../../components/ps2/AnalyticsCharts.jsx";
import { DataNotice } from "../../components/ps2/AnalyticsUI.jsx";

export function DeepAnalysis({ areas, transformers, settings, initialSelectedAreaId }) {
  const [search, setSearch] = useState("");
  const [divisionFilter, setDivisionFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [rangeDays, setRangeDays] = useState(30);
  const [compareIds, setCompareIds] = useState(["AREA-A", "AREA-B", "AREA-D"]);
  const [detailAreaId, setDetailAreaId] = useState(initialSelectedAreaId || "AREA-A");

  useEffect(() => {
    if (initialSelectedAreaId) {
      setDetailAreaId(initialSelectedAreaId);
      setCompareIds((prev) =>
        prev.includes(initialSelectedAreaId) ? prev : [...prev, initialSelectedAreaId]
      );
    }
  }, [initialSelectedAreaId]);

  const enrichedAll = useMemo(
    () => enrichAreas(areas, "daily", rangeDays),
    [areas, rangeDays]
  );

  const filteredAreas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedAll.filter((a) => {
      if (divisionFilter !== "All" && a.division !== divisionFilter) return false;
      if (categoryFilter !== "All" && a.category.key !== categoryFilter) return false;
      if (
        q &&
        !a.name.toLowerCase().includes(q) &&
        !a.id.toLowerCase().includes(q) &&
        !a.division.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [enrichedAll, search, divisionFilter, categoryFilter]);

  const toggleCompare = (id) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const scaleEnergy = (kwh) =>
    settings.energyUnit === "MWh" ? Number((kwh / 1000).toFixed(2)) : Math.round(kwh);

  const chartLabels = useMemo(() => {
    const ref = areas[0]?.daily.slice(-rangeDays) || [];
    return ref.map((d) => d.label);
  }, [areas, rangeDays]);

  const comparisonSeries = useMemo(() => {
    return enrichedAll
      .filter((a) => compareIds.includes(a.id))
      .map((a) => ({
        id: a.id,
        name: a.shortName,
        color: a.color,
        values: a.series.map((pt) => scaleEnergy(pt.consumptionKwh)),
      }));
  }, [enrichedAll, compareIds, settings.energyUnit]);

  const selectedArea =
    enrichedAll.find((a) => a.id === detailAreaId) || filteredAreas[0] || enrichedAll[0];

  const areaTransformers = useMemo(() => {
    if (!selectedArea) return [];
    return transformers
      .filter((t) => t.areaId === selectedArea.id)
      .map((t) => ({ ...t, ...getTransformerAlertState(t, settings.safeLoadThreshold) }));
  }, [transformers, selectedArea, settings.safeLoadThreshold]);

  return (
    <div className="stack page-enter" style={{ gap: 20 }}>
      <DataNotice>
        <strong>Area-Wise Deep Analysis:</strong> Compare multiple areas simultaneously on the line
        chart, or click any area row below to inspect its complete consumption and demand breakdown.
      </DataNotice>

      {/* Filters */}
      <section className="glass-card">
        <div className="filter-bar">
          <div className="field" style={{ flex: 1, minWidth: 200 }}>
            <label className="field-label" htmlFor="da-search">Search Area</label>
            <div className="search-box">
              <Search size={15} className="search-icon" />
              <input
                id="da-search"
                type="text"
                className="input search-input"
                placeholder="Search by area name, ID, or division..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="da-div">Division</label>
            <select
              id="da-div"
              className="select"
              value={divisionFilter}
              onChange={(e) => setDivisionFilter(e.target.value)}
            >
              <option value="All">All Divisions</option>
              {DIVISIONS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="da-cat">Consumption Category</label>
            <select
              id="da-cat"
              className="select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="All">All Categories</option>
              <option value="very-high">Very High</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="da-range">Date Range</label>
            <select
              id="da-range"
              className="select"
              value={rangeDays}
              onChange={(e) => setRangeDays(Number(e.target.value))}
            >
              <option value={7}>Last 7 Days</option>
              <option value={14}>Last 14 Days</option>
              <option value={30}>Last 30 Days</option>
            </select>
          </div>
        </div>
      </section>

      {/* Multi-Area Line Comparison */}
      <section className="grid grid-sidebar-split">
        <div className="glass-card" style={{ maxHeight: 440, overflowY: "auto" }}>
          <div className="flex-between" style={{ marginBottom: 12 }}>
            <h3 className="card-title">Compare Areas</h3>
            <div className="flex-row" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setCompareIds(filteredAreas.map((a) => a.id))}
              >
                All
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setCompareIds([])}
              >
                Clear
              </button>
            </div>
          </div>

          <div className="checkbox-list">
            {filteredAreas.map((area) => {
              const checked = compareIds.includes(area.id);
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
                      onChange={() => toggleCompare(area.id)}
                    />
                    <span className="series-swatch" style={{ background: area.color }} />
                    <span className="checkbox-label">{area.shortName}</span>
                  </span>
                  <span className={`status-text ${area.category.cssClass}`} style={{ fontSize: 11 }}>
                    {area.category.shortLabel}
                  </span>
                </label>
              );
            })}
            {!filteredAreas.length && (
              <p className="card-subtitle">No areas match filters.</p>
            )}
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Multi-Area Electricity Consumption Comparison</h3>
              <p className="card-subtitle">
                {compareIds.length} area{compareIds.length === 1 ? "" : "s"} plotted over last{" "}
                {rangeDays} days ({settings.energyUnit})
              </p>
            </div>
          </div>
          <MultiLineChart
            labels={chartLabels}
            series={comparisonSeries}
            unit={settings.energyUnit}
            height={320}
            emptyText="Check one or more areas on the left to compare consumption trends."
          />
        </div>
      </section>

      {/* Selected Area Detail Panel */}
      {selectedArea && (
        <section className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">{selectedArea.name}</h3>
              <p className="card-subtitle">
                {selectedArea.division} Division · {selectedArea.dominantCategory} dominant ·{" "}
                <span className={selectedArea.category.cssClass} style={{ fontWeight: 600 }}>
                  {selectedArea.category.label}
                </span>
              </p>
            </div>
          </div>

          <div className="summary-strip" style={{ marginBottom: 18 }}>
            <div className="summary-item">
              <span className="summary-label">Total Consumers</span>
              <span className="summary-val">{formatNumber(selectedArea.consumers)}</span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Total ({rangeDays}d)</span>
              <span className="summary-val">
                {formatEnergy(selectedArea.totalKwh, settings.energyUnit).value}{" "}
                {settings.energyUnit}
              </span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Avg Daily Load</span>
              <span className="summary-val">
                {formatEnergy(selectedArea.avgKwh, settings.energyUnit).value}{" "}
                {settings.energyUnit}
              </span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Maximum Demand</span>
              <span className="summary-val">
                {formatDemand(selectedArea.maxDemandKw, settings.demandUnit).value}{" "}
                {settings.demandUnit}
              </span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Minimum Demand</span>
              <span className="summary-val">
                {formatDemand(selectedArea.minDemandKw, settings.demandUnit).value}{" "}
                {settings.demandUnit}
              </span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Typical Peak Hour</span>
              <span className="summary-val">{selectedArea.peakHour}</span>
            </div>
          </div>

          <div className="grid grid-dashboard-charts">
            <div>
              <h4 style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>
                Area Daily Consumption Trend ({rangeDays} days)
              </h4>
              <AreaTrendChart
                data={selectedArea.series.map((pt) => ({
                  label: pt.label,
                  value: scaleEnergy(pt.consumptionKwh),
                }))}
                unit={settings.energyUnit}
                color={selectedArea.color}
                secondaryColor="var(--pm-surface-active)"
                height={240}
                seriesName={selectedArea.shortName}
              />
            </div>

            <div>
              <h4 style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>
                Assigned Transformers ({areaTransformers.length})
              </h4>
              {areaTransformers.length ? (
                <div className="stack" style={{ gap: 10 }}>
                  {areaTransformers.map((t) => (
                    <div
                      key={t.id}
                      style={{
                        padding: "12px 14px",
                        borderRadius: 12,
                        border: "1px solid var(--border-subtle)",
                        background: "color-mix(in srgb, var(--pm-sidebar-bg) 60%, transparent)",
                      }}
                    >
                      <div className="flex-between">
                        <span style={{ fontWeight: 600, fontSize: 13.5 }}>{t.id}</span>
                        <span className={`status-text ${t.cssClass}`}>{t.label}</span>
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 3 }}>
                        {t.location}
                      </div>
                      <div className="flex-between" style={{ marginTop: 8, fontSize: 12 }}>
                        <span className="tabular">
                          {formatNumber(t.currentLoadKva)} / {formatNumber(t.capacityKva)} kVA
                        </span>
                        <span className="tabular" style={{ fontWeight: 600 }}>{t.loadPct}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="card-subtitle">No dedicated transformers listed for this area.</p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Full Area Breakdown Table */}
      <section className="glass-card glass-card-flush">
        <div style={{ padding: "18px 20px 10px" }}>
          <h3 className="card-title">Area-Wise Consumption Directory</h3>
          <p className="card-subtitle">Click any row to load its detailed analytics panel above.</p>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Area Name</th>
                <th>Division</th>
                <th className="num">Total Consumers</th>
                <th className="num">Total ({settings.energyUnit})</th>
                <th className="num">Average ({settings.energyUnit})</th>
                <th className="num">Max Demand ({settings.demandUnit})</th>
                <th className="num">Min Demand ({settings.demandUnit})</th>
                <th>Category</th>
              </tr>
            </thead>
            <tbody>
              {filteredAreas.map((a) => {
                const isSelected = selectedArea?.id === a.id;
                return (
                  <tr
                    key={a.id}
                    className={`clickable ${isSelected ? "selected-row" : ""}`}
                    onClick={() => setDetailAreaId(a.id)}
                  >
                    <td>
                      <div className="row-primary">{a.name}</div>
                      <div className="row-secondary">{a.id}</div>
                    </td>
                    <td>{a.division}</td>
                    <td className="num">{formatNumber(a.consumers)}</td>
                    <td className="num">{formatEnergy(a.totalKwh, settings.energyUnit).value}</td>
                    <td className="num">{formatEnergy(a.avgKwh, settings.energyUnit).value}</td>
                    <td className="num">{formatDemand(a.maxDemandKw, settings.demandUnit).value}</td>
                    <td className="num">{formatDemand(a.minDemandKw, settings.demandUnit).value}</td>
                    <td>
                      <span className={`status-text ${a.category.cssClass}`}>
                        {a.category.shortLabel}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
