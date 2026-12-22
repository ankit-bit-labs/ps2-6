import React, { useMemo, useState } from "react";
import { Building2, Eye, Download } from "lucide-react";
import { GroupedBarChart, StatusText } from "../../components/ps6/GrievanceSharedUI.jsx";
import {
  computeGridSummary,
  downloadCSV,
  downloadExcel,
  formatINR,
  isTransformerComplaint,
  priorityTone,
  statusTone,
  todayISO,
} from "../../utils/grievanceStorage.js";

export function DivisionsPage({
  complaints,
  divisions,
  employees,
  initialDivisionId,
  onOpenComplaint,
}) {
  const [selectedDivId, setSelectedDivId] = useState(initialDivisionId || divisions[0]?.id || "");
  const [subdivisionFilter, setSubdivisionFilter] = useState("All");

  const gridSummary = useMemo(() => computeGridSummary(divisions), [divisions]);

  const divisionStats = useMemo(
    () =>
      divisions.map((div) => {
        const list = complaints.filter((c) => c.divisionId === div.id);
        const empList = employees.filter((e) => e.divisionId === div.id);
        const resolved = list.filter((c) => c.status === "Resolved").length;
        const pending = list.filter((c) => c.status !== "Resolved").length;
        const urgent = list.filter((c) => c.priority === "Critical" && c.status !== "Resolved").length;
        const transformers = list.filter(isTransformerComplaint).length;
        const resolutionRate = list.length ? Math.round((resolved / list.length) * 100) : 0;

        return {
          ...div,
          total: list.length,
          pending,
          resolved,
          urgent,
          transformers,
          employeeCount: empList.length,
          resolutionRate,
        };
      }),
    [divisions, complaints, employees]
  );

  const selectedDiv = divisionStats.find((d) => d.id === selectedDivId) || divisionStats[0];

  const divComplaints = useMemo(() => {
    if (!selectedDiv) return [];
    return complaints.filter((c) => {
      if (c.divisionId !== selectedDiv.id) return false;
      if (subdivisionFilter !== "All" && c.subdivision !== subdivisionFilter) return false;
      return true;
    });
  }, [complaints, selectedDiv, subdivisionFilter]);

  const handleSelectDivision = (divId) => {
    setSelectedDivId(divId);
    setSubdivisionFilter("All");
  };

  const exportHeaders = [
    "Division ID",
    "Division Name",
    "Consumption (GWh - Demo)",
    "Peak Demand (MW - Demo)",
    "Bill Amount (INR - Demo)",
    "Transformer Load % (Demo)",
    "Total Complaints",
    "Pending",
    "Resolved",
    "Urgent Open",
    "Transformers",
    "Employees",
  ];
  const exportRows = () =>
    divisionStats.map((d) => [
      d.id,
      d.name,
      d.demoConsumptionGWh.toFixed(2),
      d.demoPeakDemandMW,
      d.demoBillAmountINR,
      `${d.demoTransformerLoadPct}%`,
      d.total,
      d.pending,
      d.resolved,
      d.urgent,
      d.transformers,
      d.employeeCount,
    ]);

  return (
    <div className="page-enter">
      <div className="page-header">
        <div>
          <h2 className="page-title">Odisha Division-Wise Monitoring</h2>
          <p className="page-desc">
            Authority consumption (GWh), peak demand (MW), and bill amounts match Dashboard &amp; Reports (DEMO DATA).
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => downloadCSV(`PowerMonitor_Divisions_${todayISO()}`, exportHeaders, exportRows())}
          >
            <Download size={14} /> CSV
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              downloadExcel(`PowerMonitor_Divisions_${todayISO()}`, "Odisha Division Summary", exportHeaders, exportRows())
            }
          >
            <Download size={14} /> Excel
          </button>
        </div>
      </div>

      {/* Matching Authority Totals */}
      <section className="stats-grid cols-4" style={{ marginBottom: 18 }}>
        <div className="stat-card">
          <span className="stat-label">Total Consumption (Demo)</span>
          <span className="stat-value" style={{ color: "var(--pm-info)" }}>{gridSummary.totalConsumptionGWh.toFixed(2)} GWh</span>
          <span className="stat-foot">Matches Dashboard &amp; Reports</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Total Peak Demand (Demo)</span>
          <span className="stat-value" style={{ color: "var(--pm-warning)" }}>{gridSummary.totalPeakDemandMW} MW</span>
          <span className="stat-foot">Combined across 5 divisions</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Total Bill Amount (Demo)</span>
          <span className="stat-value" style={{ color: "var(--pm-success)" }}>{formatINR(gridSummary.totalBillAmountINR)}</span>
          <span className="stat-foot">Simulated billing cycle total</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Avg Transformer Load (Demo)</span>
          <span className="stat-value">{gridSummary.avgTransformerLoadPct}%</span>
          <span className="stat-foot">Simulated snapshot</span>
        </div>
      </section>

      {/* Division Comparison Bar Chart */}
      <section className="glass-card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title">Division Performance Comparison</h3>
            <p className="card-subtitle">Click any division bar group to inspect its subdivisions &amp; complaints</p>
          </div>
        </div>
        <GroupedBarChart
          data={divisionStats.map((d) => ({
            id: d.id,
            label: d.name,
            shortLabel: d.shortName,
            total: d.total,
            pending: d.pending,
            resolved: d.resolved,
            urgent: d.urgent,
          }))}
          height={260}
          series={[
            { key: "total", label: "Total", color: "var(--pm-surface-active)" },
            { key: "pending", label: "Pending / Active", color: "var(--pm-warning)" },
            { key: "resolved", label: "Resolved", color: "var(--pm-success)" },
            { key: "urgent", label: "Urgent", color: "var(--pm-danger)" },
          ]}
          onBarClick={(item) => handleSelectDivision(item.id)}
        />
      </section>

      {/* Division Summary Cards */}
      <section className="division-grid" aria-label="Electricity divisions">
        {divisionStats.map((d) => {
          const isSelected = selectedDiv?.id === d.id;
          return (
            <button
              key={d.id}
              type="button"
              className={`division-card ${isSelected ? "selected" : ""}`}
              onClick={() => handleSelectDivision(d.id)}
            >
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                <div>
                  <div className="mono" style={{ fontSize: 11.5, color: "var(--pm-info)" }}>{d.id}</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "var(--pm-on-solid)", marginTop: 2 }}>{d.name}</div>
                </div>
                <Building2 size={17} style={{ color: isSelected ? "var(--pm-info)" : "var(--pm-border)", flexShrink: 0 }} />
              </div>

              <div style={{ fontSize: 12, color: "var(--pm-text-soft)" }} className="mono">
                {d.demoConsumptionGWh.toFixed(2)} GWh · {d.demoPeakDemandMW} MW · {formatINR(d.demoBillAmountINR)}
              </div>

              <div style={{ fontSize: 11.5, color: "var(--pm-border)" }}>
                Demo Weather: {d.demoWeather.tempC}°C ({d.demoWeather.condition}) · Load: {d.demoTransformerLoadPct}%
              </div>

              <div className="division-mini-stats">
                <div>
                  <strong>{d.total}</strong>
                  <span>Total</span>
                </div>
                <div>
                  <strong style={{ color: "var(--pm-warning)" }}>{d.pending}</strong>
                  <span>Pending</span>
                </div>
                <div>
                  <strong style={{ color: "var(--pm-success)" }}>{d.resolved}</strong>
                  <span>Resolved</span>
                </div>
                <div>
                  <strong style={{ color: "var(--pm-danger)" }}>{d.urgent}</strong>
                  <span>Urgent</span>
                </div>
                <div>
                  <strong style={{ color: "var(--pm-info)" }}>{d.transformers}</strong>
                  <span>Transformers</span>
                </div>
                <div>
                  <strong>{d.employeeCount}</strong>
                  <span>Employees</span>
                </div>
              </div>

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, color: "var(--pm-border)", marginBottom: 5 }}>
                  <span>Resolution Rate</span>
                  <span className="mono" style={{ color: "var(--pm-on-solid)" }}>{d.resolutionRate}%</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill green" style={{ width: `${d.resolutionRate}%` }} />
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Selected Division Complaints */}
      {selectedDiv && (
        <section className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">{selectedDiv.name} — Complaints</h3>
              <p className="card-subtitle">
                Subdivisions: {selectedDiv.subdivisions.join(" · ")}
              </p>
            </div>
            <select
              className="select"
              value={subdivisionFilter}
              onChange={(e) => setSubdivisionFilter(e.target.value)}
              aria-label="Filter by subdivision"
            >
              <option value="All">All Subdivisions</option>
              {selectedDiv.subdivisions.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {divComplaints.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">No complaints in this subdivision</div>
              <p>Select another subdivision or division card above.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Complaint ID</th>
                    <th>Consumer Reg No</th>
                    <th>Category</th>
                    <th>Subdivision</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {divComplaints.map((c) => (
                    <tr key={c.id} className="clickable" onClick={() => onOpenComplaint(c.id)}>
                      <td className="mono cell-primary">{c.id}</td>
                      <td className="mono">{c.regNumber}</td>
                      <td>{c.category}</td>
                      <td>{c.subdivision}</td>
                      <td><StatusText label={c.priority} tone={priorityTone(c.priority)} /></td>
                      <td><StatusText label={c.status} tone={statusTone(c.status)} /></td>
                      <td className="mono">{c.submittedDate}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenComplaint(c.id);
                          }}
                        >
                          <Eye size={13} /> Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
