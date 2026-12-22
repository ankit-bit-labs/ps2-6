import React, { useEffect, useMemo, useState } from "react";
import { Cpu, CheckCircle2, PauseCircle, Wrench, AlertTriangle } from "lucide-react";
import { DIVISIONS } from "../../services/analyticsDemoData.js";
import { formatNumber, getTransformerAlertState } from "../../utils/analyticsUtils.js";
import {
  AreaTrendChart,
  GroupedBarChart,
  TransformerLoadBars,
} from "../../components/ps2/AnalyticsCharts.jsx";
import { DataNotice, KpiCard, Modal } from "../../components/ps2/AnalyticsUI.jsx";

export function TransformerMonitoring({
  transformers,
  settings,
  onUpdateThreshold,
  initialTransformerId,
}) {
  const [divisionFilter, setDivisionFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedTrf, setSelectedTrf] = useState(null);

  const enriched = useMemo(
    () =>
      transformers.map((t) => ({
        ...t,
        ...getTransformerAlertState(t, settings.safeLoadThreshold),
      })),
    [transformers, settings.safeLoadThreshold]
  );

  useEffect(() => {
    if (initialTransformerId) {
      const found = enriched.find((t) => t.id === initialTransformerId);
      if (found) setSelectedTrf(found);
    }
  }, [initialTransformerId, enriched]);

  const counts = useMemo(() => {
    return {
      total: enriched.length,
      active: enriched.filter((t) => t.status === "Active").length,
      inactive: enriched.filter((t) => t.status === "Inactive").length,
      maintenance: enriched.filter((t) => t.status === "Maintenance").length,
      alerts: enriched.filter((t) => t.isAlert).length,
    };
  }, [enriched]);

  const filtered = useMemo(() => {
    return enriched.filter((t) => {
      if (divisionFilter !== "All" && t.division !== divisionFilter) return false;
      if (statusFilter === "Alerts" && !t.isAlert) return false;
      if (
        statusFilter !== "All" &&
        statusFilter !== "Alerts" &&
        t.status !== statusFilter
      ) {
        return false;
      }
      return true;
    });
  }, [enriched, divisionFilter, statusFilter]);

  const divisionComparison = useMemo(() => {
    return DIVISIONS.map((div) => {
      const units = enriched.filter((t) => t.division === div);
      const totalCap = units.reduce((s, u) => s + u.capacityKva, 0);
      const totalLoad = units.reduce((s, u) => s + u.currentLoadKva, 0);
      return {
        label: div.split(" ")[0],
        fullLabel: div,
        capacity: totalCap,
        currentLoad: totalLoad,
      };
    });
  }, [enriched]);

  return (
    <div className="stack page-enter" style={{ gap: 20 }}>
      <DataNotice variant={counts.alerts > 0 ? "warn" : "info"}>
        <strong>Demo Transformer Data:</strong>{" "}
        {counts.alerts > 0
          ? `${counts.alerts} active unit(s) currently exceed the configured ${settings.safeLoadThreshold}% safe operating threshold.`
          : `All active transformers are operating within the ${settings.safeLoadThreshold}% safe threshold.`}
      </DataNotice>

      {/* KPI Row */}
      <section className="grid grid-kpi-mobile-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
        <KpiCard label="Total Transformers" value={String(counts.total)} icon={Cpu} iconTone="blue" />
        <KpiCard label="Active Transformers" value={String(counts.active)} icon={CheckCircle2} iconTone="green" />
        <KpiCard label="Inactive Transformers" value={String(counts.inactive)} icon={PauseCircle} iconTone="purple" />
        <KpiCard label="Under Maintenance" value={String(counts.maintenance)} icon={Wrench} iconTone="cyan" />
        <KpiCard
          label="Transformers with Alerts"
          value={String(counts.alerts)}
          note={`Threshold: ${settings.safeLoadThreshold}% load`}
          noteTone={counts.alerts > 0 ? "danger" : "positive"}
          icon={AlertTriangle}
          iconTone={counts.alerts > 0 ? "red" : "green"}
        />
      </section>

      {/* Safe Threshold Control & Filters */}
      <section className="glass-card">
        <div className="filter-bar" style={{ alignItems: "center", justifyContent: "space-between" }}>
          <div className="flex-row" style={{ gap: 12 }}>
            <div className="field">
              <label className="field-label" htmlFor="trf-div">Division</label>
              <select
                id="trf-div"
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
              <label className="field-label" htmlFor="trf-stat">Status Filter</label>
              <select
                id="trf-stat"
                className="select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="All">All Statuses</option>
                <option value="Alerts">Overload Alerts Only</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="Maintenance">Maintenance</option>
              </select>
            </div>
          </div>

          <div className="field" style={{ minWidth: 230 }}>
            <label className="field-label" htmlFor="trf-threshold">
              Safe Operating Threshold:{" "}
              <strong className="tabular" style={{ color: "var(--accent-cyan)" }}>
                {settings.safeLoadThreshold}%
              </strong>
            </label>
            <input
              id="trf-threshold"
              type="range"
              min="60"
              max="98"
              step="1"
              className="range-input"
              value={settings.safeLoadThreshold}
              onChange={(e) => onUpdateThreshold(Number(e.target.value))}
            />
          </div>
        </div>
      </section>

      {/* Load Bars + Division Capacity Comparison */}
      <section className="grid grid-dashboard-charts">
        <div className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Transformer-Wise Load Percentage</h3>
              <p className="card-subtitle">
                Yellow marker denotes configured {settings.safeLoadThreshold}% safe operating limit. Click any unit for its 24h trend.
              </p>
            </div>
          </div>
          <TransformerLoadBars
            items={filtered}
            threshold={settings.safeLoadThreshold}
            onSelect={(t) => setSelectedTrf(t)}
          />
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Division Capacity vs Current Load</h3>
              <p className="card-subtitle">Aggregated substation transformer capacity (kVA)</p>
            </div>
          </div>
          <GroupedBarChart
            data={divisionComparison}
            bars={[
              { key: "capacity", name: "Total Capacity", color: "var(--pm-surface-active)" },
              { key: "currentLoad", name: "Current Load", color: "var(--pm-info)" },
            ]}
            unit="kVA"
            height={280}
          />
        </div>
      </section>

      {/* Transformer Directory Table */}
      <section className="glass-card glass-card-flush">
        <div style={{ padding: "18px 20px 10px" }}>
          <h3 className="card-title">Transformer Inventory &amp; Alert Status</h3>
          <p className="card-subtitle">Click any row to inspect 24-hour load performance trends.</p>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Transformer ID</th>
                <th>Location</th>
                <th>Division</th>
                <th className="num">Capacity (kVA)</th>
                <th className="num">Current Load</th>
                <th className="num">Load %</th>
                <th className="num">Peak Load</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={t.id} className="clickable" onClick={() => setSelectedTrf(t)}>
                  <td className="row-primary tabular">{t.id}</td>
                  <td>{t.location}</td>
                  <td>{t.division}</td>
                  <td className="num">{formatNumber(t.capacityKva)}</td>
                  <td className="num">{formatNumber(t.currentLoadKva)}</td>
                  <td className="num" style={{ fontWeight: 600 }}>
                    <span className={t.isAlert ? "status-red" : ""}>{t.loadPct}%</span>
                  </td>
                  <td className="num">{formatNumber(t.peakLoadKva)}</td>
                  <td>
                    <span className={`status-text ${t.cssClass}`}>{t.label}</span>
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={8} style={{ textAlign: "center", padding: 28, color: "var(--text-muted)" }}>
                    No transformers match your current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Performance Trend Modal */}
      {selectedTrf && (
        <Modal
          title={`${selectedTrf.id} · Performance Profile`}
          subtitle={`${selectedTrf.location} (${selectedTrf.division} Division)`}
          onClose={() => setSelectedTrf(null)}
          footer={
            <button type="button" className="btn" onClick={() => setSelectedTrf(null)}>
              Close
            </button>
          }
        >
          <div className="detail-kv" style={{ marginBottom: 18 }}>
            <div className="kv-item">
              <span className="kv-label">Rated Capacity</span>
              <span className="kv-value tabular">{formatNumber(selectedTrf.capacityKva)} kVA</span>
            </div>
            <div className="kv-item">
              <span className="kv-label">Current Load</span>
              <span className="kv-value tabular">
                {formatNumber(selectedTrf.currentLoadKva)} kVA ({selectedTrf.loadPct}%)
              </span>
            </div>
            <div className="kv-item">
              <span className="kv-label">Peak Load Recorded</span>
              <span className="kv-value tabular">{formatNumber(selectedTrf.peakLoadKva)} kVA</span>
            </div>
            <div className="kv-item">
              <span className="kv-label">Operating Status</span>
              <span className={`kv-value ${selectedTrf.cssClass}`}>{selectedTrf.label}</span>
            </div>
            <div className="kv-item">
              <span className="kv-label">Primary Voltage</span>
              <span className="kv-value tabular">{selectedTrf.voltageKv} kV</span>
            </div>
            <div className="kv-item">
              <span className="kv-label">Winding Oil Temperature</span>
              <span className="kv-value tabular">{selectedTrf.oilTempC} °C</span>
            </div>
          </div>

          <h4 style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 8 }}>
            24-Hour Load Utilization Trend (%)
          </h4>
          <AreaTrendChart
            data={selectedTrf.trend.map((pt) => ({ label: pt.label, value: pt.loadPct }))}
            unit="%"
            color={selectedTrf.isAlert ? "var(--pm-danger)" : "var(--pm-info)"}
            secondaryColor="var(--pm-surface-active)"
            height={220}
            seriesName="Load Utilization"
          />
        </Modal>
      )}
    </div>
  );
}
