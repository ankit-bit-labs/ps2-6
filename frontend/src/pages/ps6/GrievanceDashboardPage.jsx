import React, { useMemo } from "react";
import {
  FileText,
  Clock,
  CheckCircle2,
  Wrench,
  AlertTriangle,
  CalendarX2,
  ArrowRight,
  Cpu,
  Download,
  Zap,
  CloudSun,
} from "lucide-react";
import { StatusText, GroupedBarChart, DonutChart } from "../../components/ps6/GrievanceSharedUI.jsx";
import {
  computeGridSummary,
  downloadCSV,
  downloadExcel,
  formatINR,
  isOverdue,
  isSlaWarning,
  isTransformerComplaint,
  priorityTone,
  statusTone,
  todayISO,
} from "../../utils/grievanceStorage.js";

export function DashboardPage({
  complaints,
  divisions,
  slaWarningHours = 4,
  onNavigate,
  onOpenComplaint,
  onFilterComplaints,
}) {
  const gridSummary = useMemo(() => computeGridSummary(divisions), [divisions]);

  const stats = useMemo(() => {
    const total = complaints.length;
    const pending = complaints.filter(
      (c) => c.status === "Pending" || c.status === "Verified" || c.status === "Reopened"
    ).length;
    const resolved = complaints.filter((c) => c.status === "Resolved").length;
    const inProgress = complaints.filter(
      (c) => c.status === "In Progress" || c.status === "Assigned" || c.status === "Awaiting Confirmation"
    ).length;
    const urgent = complaints.filter((c) => c.priority === "Critical" && c.status !== "Resolved").length;
    const overdue = complaints.filter((c) => isOverdue(c)).length;
    const slaWarnings = complaints.filter((c) => isSlaWarning(c, slaWarningHours)).length;

    const critical = complaints.filter((c) => c.priority === "Critical").length;
    const high = complaints.filter((c) => c.priority === "High").length;
    const normal = complaints.filter((c) => c.priority === "Normal").length;

    const txAll = complaints.filter(isTransformerComplaint);
    const txSummary = {
      total: txAll.length,
      critical: txAll.filter((c) => c.priority === "Critical").length,
      high: txAll.filter((c) => c.priority === "High").length,
      normal: txAll.filter((c) => c.priority === "Normal").length,
      resolved: txAll.filter((c) => c.status === "Resolved").length,
      pending: txAll.filter((c) => c.status !== "Resolved").length,
    };

    const pct = (val) => (total ? Math.round((val / total) * 100) : 0);

    return {
      total,
      pending,
      resolved,
      inProgress,
      urgent,
      overdue,
      slaWarnings,
      critical,
      high,
      normal,
      criticalPct: pct(critical),
      highPct: pct(high),
      normalPct: pct(normal),
      txSummary,
    };
  }, [complaints, slaWarningHours]);

  const divisionChartData = useMemo(
    () =>
      divisions.map((div) => {
        const list = complaints.filter((c) => c.divisionId === div.id);
        return {
          id: div.id,
          label: div.name,
          shortLabel: div.shortName,
          pending: list.filter((c) => c.status !== "Resolved").length,
          resolved: list.filter((c) => c.status === "Resolved").length,
          urgent: list.filter((c) => c.priority === "Critical" && c.status !== "Resolved").length,
        };
      }),
    [complaints, divisions]
  );

  const recentComplaints = useMemo(
    () => [...complaints].sort((a, b) => b.submittedDate.localeCompare(a.submittedDate)).slice(0, 6),
    [complaints]
  );

  const divName = (id) => divisions.find((d) => d.id === id)?.shortName || id;

  const exportHeaders = [
    "Complaint ID",
    "Consumer Reg No",
    "Category",
    "Area",
    "Division",
    "Priority",
    "Date",
    "Status",
    "SLA Warning (4h)",
  ];
  const exportRows = () =>
    complaints.map((c) => [
      c.id,
      c.regNumber,
      c.category,
      c.area,
      divName(c.divisionId),
      c.priority,
      c.submittedDate,
      c.status,
      isSlaWarning(c, slaWarningHours) ? "Yes" : "No",
    ]);

  return (
    <div className="page-enter">
      <div className="page-header">
        <div>
          <h2 className="page-title">Grievance Command Overview</h2>
          <p className="page-desc">
            Live state calculations across complaints, transformers, and Odisha demo divisions. Simulated values are clearly marked DEMO DATA (not real model predictions).
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => downloadCSV(`PowerMonitor_Dashboard_${todayISO()}`, exportHeaders, exportRows())}
          >
            <Download size={14} /> CSV
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              downloadExcel(`PowerMonitor_Dashboard_${todayISO()}`, "Dashboard Complaint Summary", exportHeaders, exportRows())
            }
          >
            <Download size={14} /> Excel
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate("complaints")}>
            View All Complaints
            <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* A. Complaint Summary Cards */}
      <section className="stats-grid" aria-label="Complaint summary statistics">
        <button
          type="button"
          className="stat-card"
          onClick={() => onFilterComplaints({ status: "All", priority: "All", overdueOnly: false })}
        >
          <div className="stat-top">
            <span className="stat-label">Total Complaints</span>
            <span className="stat-icon"><FileText size={16} /></span>
          </div>
          <span className="stat-value">{stats.total}</span>
          <span className="stat-foot">All recorded grievances</span>
        </button>

        <button
          type="button"
          className="stat-card"
          onClick={() => onFilterComplaints({ status: "Pending", priority: "All", overdueOnly: false })}
        >
          <div className="stat-top">
            <span className="stat-label">Pending Complaints</span>
            <span className="stat-icon yellow"><Clock size={16} /></span>
          </div>
          <span className="stat-value">{stats.pending}</span>
          <span className="stat-foot">Pending, verified &amp; reopened</span>
        </button>

        <button
          type="button"
          className="stat-card"
          onClick={() => onFilterComplaints({ status: "Resolved", priority: "All", overdueOnly: false })}
        >
          <div className="stat-top">
            <span className="stat-label">Resolved Complaints</span>
            <span className="stat-icon green"><CheckCircle2 size={16} /></span>
          </div>
          <span className="stat-value">{stats.resolved}</span>
          <span className="stat-foot">Both worker &amp; consumer confirmed</span>
        </button>

        <button
          type="button"
          className="stat-card"
          onClick={() => onFilterComplaints({ status: "In Progress", priority: "All", overdueOnly: false })}
        >
          <div className="stat-top">
            <span className="stat-label">In Progress</span>
            <span className="stat-icon"><Wrench size={16} /></span>
          </div>
          <span className="stat-value">{stats.inProgress}</span>
          <span className="stat-foot">Assigned &amp; awaiting confirmation</span>
        </button>

        <button
          type="button"
          className="stat-card"
          onClick={() => onFilterComplaints({ status: "All", priority: "Critical", overdueOnly: false })}
        >
          <div className="stat-top">
            <span className="stat-label">Urgent</span>
            <span className="stat-icon red"><AlertTriangle size={16} /></span>
          </div>
          <span className="stat-value">{stats.urgent}</span>
          <span className="stat-foot">{stats.slaWarnings} at {slaWarningHours}h SLA warning</span>
        </button>

        <button
          type="button"
          className="stat-card"
          onClick={() => onFilterComplaints({ status: "All", priority: "All", overdueOnly: true })}
        >
          <div className="stat-top">
            <span className="stat-label">Overdue Complaints</span>
            <span className="stat-icon red"><CalendarX2 size={16} /></span>
          </div>
          <span className="stat-value">{stats.overdue}</span>
          <span className="stat-foot">Past target deadline</span>
        </button>
      </section>

      {/* Authority Consumption (GWh), Peak Demand, Bill Amount & Simulated Weather / Transformer Load */}
      <section className="glass-card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Zap size={17} style={{ color: "var(--pm-info)" }} />
              Authority Consumption, Demand &amp; Billing Summary
            </h3>
            <p className="card-subtitle">
              DEMO DATA — figures match identically across Divisions &amp; Reports (simulated snapshot, not live telemetry or model output)
            </p>
          </div>
          <span style={{ fontSize: 12, color: "var(--pm-warning)", fontWeight: 600 }}>
            SLA Warning Threshold: {slaWarningHours} hours
          </span>
        </div>

        <div className="stats-grid cols-4" style={{ marginBottom: 14 }}>
          <div className="tx-mini-cell">
            <span className="tx-mini-label">Authority Consumption (Demo)</span>
            <span className="tx-mini-num" style={{ color: "var(--pm-info)" }}>
              {gridSummary.totalConsumptionGWh.toFixed(2)} GWh
            </span>
          </div>
          <div className="tx-mini-cell">
            <span className="tx-mini-label">Total Peak Demand (Demo)</span>
            <span className="tx-mini-num" style={{ color: "var(--pm-warning)" }}>
              {gridSummary.totalPeakDemandMW} MW
            </span>
          </div>
          <div className="tx-mini-cell">
            <span className="tx-mini-label">Total Billing Amount (Demo)</span>
            <span className="tx-mini-num" style={{ color: "var(--pm-success)" }}>
              {formatINR(gridSummary.totalBillAmountINR)}
            </span>
          </div>
          <div className="tx-mini-cell">
            <span className="tx-mini-label">Avg Transformer Load (Demo)</span>
            <span className="tx-mini-num" style={{ color: gridSummary.avgTransformerLoadPct >= 85 ? "var(--pm-danger)" : "var(--pm-on-solid)" }}>
              {gridSummary.avgTransformerLoadPct}%
            </span>
          </div>
        </div>

        <div className="notice-banner" style={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <CloudSun size={16} style={{ color: "var(--pm-info)" }} />
            <strong>Odisha Weather Snapshot (DEMO DATA — Simulated):</strong>{" "}
            {divisions.map((d) => `${d.shortName}: ${d.demoWeather.tempC}°C (${d.demoWeather.condition})`).join(" · ")}
          </span>
        </div>
      </section>

      {/* B. Priority Breakdown & C. Transformer Complaint Summary */}
      <div className="two-col">
        <section className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Complaint Priority Breakdown</h3>
              <p className="card-subtitle">Red emergency, Yellow high priority, Green normal queue</p>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "180px 1fr", gap: 20, alignItems: "center" }} className="priority-grid-inner">
            <DonutChart
              centerValue={stats.total}
              centerLabel="Total Cases"
              segments={[
                { label: "Critical", value: stats.critical, color: "var(--pm-danger)" },
                { label: "High", value: stats.high, color: "var(--pm-warning)" },
                { label: "Normal", value: stats.normal, color: "var(--pm-success)" },
              ]}
            />
            <div className="priority-list">
              <div className="priority-row">
                <div className="priority-row-top">
                  <span className="priority-row-title" style={{ color: "var(--pm-danger)" }}>
                    <span className="indicator-bar" style={{ background: "var(--pm-danger)" }} />
                    RED – Critical / Emergency
                  </span>
                  <span className="priority-row-stats">
                    {stats.critical}<span>({stats.criticalPct}%)</span>
                  </span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill red" style={{ width: `${stats.criticalPct}%` }} />
                </div>
              </div>

              <div className="priority-row">
                <div className="priority-row-top">
                  <span className="priority-row-title" style={{ color: "var(--pm-warning)" }}>
                    <span className="indicator-bar" style={{ background: "var(--pm-warning)" }} />
                    YELLOW – High Priority
                  </span>
                  <span className="priority-row-stats">
                    {stats.high}<span>({stats.highPct}%)</span>
                  </span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill yellow" style={{ width: `${stats.highPct}%` }} />
                </div>
              </div>

              <div className="priority-row">
                <div className="priority-row-top">
                  <span className="priority-row-title" style={{ color: "var(--pm-success)" }}>
                    <span className="indicator-bar" style={{ background: "var(--pm-success)" }} />
                    GREEN – Normal Priority
                  </span>
                  <span className="priority-row-stats">
                    {stats.normal}<span>({stats.normalPct}%)</span>
                  </span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill green" style={{ width: `${stats.normalPct}%` }} />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Cpu size={17} style={{ color: "var(--pm-info)" }} />
                Transformer Complaint Summary
              </h3>
              <p className="card-subtitle">All Transformer Failures are classified Critical</p>
            </div>
            <button type="button" className="btn-link" onClick={() => onNavigate("transformers")}>
              Open Monitor <ArrowRight size={13} />
            </button>
          </div>

          <div className="tx-mini-grid">
            <div className="tx-mini-cell">
              <span className="tx-mini-num" style={{ color: "var(--pm-info)" }}>{stats.txSummary.total}</span>
              <span className="tx-mini-label">Total Transformer</span>
            </div>
            <div className="tx-mini-cell">
              <span className="tx-mini-num" style={{ color: "var(--pm-danger)" }}>{stats.txSummary.critical}</span>
              <span className="tx-mini-label">Critical Faults</span>
            </div>
            <div className="tx-mini-cell">
              <span className="tx-mini-num" style={{ color: "var(--pm-warning)" }}>{stats.txSummary.high}</span>
              <span className="tx-mini-label">High Priority</span>
            </div>
            <div className="tx-mini-cell">
              <span className="tx-mini-num" style={{ color: "var(--pm-success)" }}>{stats.txSummary.normal}</span>
              <span className="tx-mini-label">Normal Priority</span>
            </div>
            <div className="tx-mini-cell">
              <span className="tx-mini-num" style={{ color: "var(--pm-success)" }}>{stats.txSummary.resolved}</span>
              <span className="tx-mini-label">Resolved</span>
            </div>
            <div className="tx-mini-cell">
              <span className="tx-mini-num" style={{ color: "var(--pm-warning)" }}>{stats.txSummary.pending}</span>
              <span className="tx-mini-label">Pending</span>
            </div>
          </div>
        </section>
      </div>

      {/* Division Quick Graph */}
      <section className="glass-card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title">Odisha Division-Wise Load Comparison</h3>
            <p className="card-subtitle">Click a division bar group to view division analytics</p>
          </div>
          <button type="button" className="btn-link" onClick={() => onNavigate("divisions")}>
            Full Division View <ArrowRight size={13} />
          </button>
        </div>
        <GroupedBarChart
          data={divisionChartData}
          height={230}
          series={[
            { key: "pending", label: "Active / Pending", color: "var(--pm-info)" },
            { key: "resolved", label: "Resolved", color: "var(--pm-success)" },
            { key: "urgent", label: "Urgent (Critical Open)", color: "var(--pm-danger)" },
          ]}
          onBarClick={() => onNavigate("divisions")}
        />
      </section>

      {/* D. Recent Complaints */}
      <section className="glass-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Recent Complaints</h3>
            <p className="card-subtitle">Select any row to open Deep Complaint Analysis</p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onFilterComplaints({ status: "All", priority: "All", overdueOnly: false })}
          >
            View All Complaints
            <ArrowRight size={14} />
          </button>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Complaint ID</th>
                <th>Consumer Reg No</th>
                <th>Category</th>
                <th>Area</th>
                <th>Division</th>
                <th>Priority</th>
                <th>Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recentComplaints.map((c) => {
                const overdue = isOverdue(c);
                const slaWarn = isSlaWarning(c, slaWarningHours);
                return (
                  <tr key={c.id} className="clickable" onClick={() => onOpenComplaint(c.id)}>
                    <td className="mono cell-primary">{c.id}</td>
                    <td className="mono">{c.regNumber}</td>
                    <td>{c.category}</td>
                    <td>{c.area}</td>
                    <td>{divName(c.divisionId)}</td>
                    <td>
                      <StatusText label={c.priority} tone={priorityTone(c.priority)} />
                      {slaWarn && (
                        <div className="cell-sub" style={{ color: "var(--pm-danger)" }}>
                          {slaWarningHours}h SLA warning
                        </div>
                      )}
                    </td>
                    <td className="mono">{c.submittedDate}</td>
                    <td>
                      <StatusText
                        label={overdue ? `${c.status} (Overdue)` : c.status}
                        tone={overdue ? "red" : statusTone(c.status)}
                      />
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
