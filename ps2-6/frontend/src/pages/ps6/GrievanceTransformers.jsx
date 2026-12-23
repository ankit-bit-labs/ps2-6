import React, { useMemo, useState } from "react";
import {
  Search,
  Cpu,
  AlertTriangle,
  Flame,
  Gauge,
  Droplets,
  Wrench,
  Eye,
  UserCheck,
  Download,
} from "lucide-react";
import { StatusText } from "../../components/ps6/GrievanceSharedUI.jsx";
import { PRIORITIES, TRANSFORMER_TYPES } from "../../services/grievanceSeedData.js";
import {
  downloadCSV,
  downloadExcel,
  isTransformerComplaint,
  isTransformerFailure,
  priorityTone,
  statusTone,
  todayISO,
} from "../../utils/grievanceStorage.js";

export function TransformersPage({
  complaints,
  divisions,
  employees,
  onOpenComplaint,
  onUpdateComplaint,
  onForwardAssign,
}) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");

  const txComplaints = useMemo(
    () => complaints.filter(isTransformerComplaint),
    [complaints]
  );

  const metrics = useMemo(() => {
    const countType = (label) =>
      txComplaints.filter((c) => (c.transformerIssueType || c.category) === label).length;
    return {
      total: txComplaints.length,
      failure: countType("Transformer Failure"),
      overheating: countType("Overheating") + countType("Transformer Overheating"),
      overload: countType("Overload"),
      oilLeakage: countType("Oil Leakage"),
      maintenance: countType("Maintenance"),
    };
  }, [txComplaints]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return txComplaints.filter((c) => {
      const txType = c.transformerIssueType || c.category;
      if (typeFilter !== "All" && txType !== typeFilter) return false;
      if (priorityFilter !== "All" && c.priority !== priorityFilter) return false;
      if (q) {
        const divName = divisions.find((d) => d.id === c.divisionId)?.name || "";
        return [c.id, c.transformerId, c.location, c.area, txType, divName].some((val) =>
          String(val || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [txComplaints, search, typeFilter, priorityFilter, divisions]);

  const exportHeaders = [
    "Complaint ID",
    "Transformer ID",
    "Location",
    "Division",
    "Issue Type",
    "Priority",
    "Reported Date",
    "Assigned Employee",
    "Status",
  ];
  const exportRows = () =>
    filtered.map((c) => [
      c.id,
      c.transformerId || "-",
      c.location,
      divisions.find((d) => d.id === c.divisionId)?.name || c.divisionId,
      c.transformerIssueType || c.category,
      c.priority,
      c.submittedDate,
      employees.find((e) => e.id === c.assignedEmployeeId)?.name || "Unassigned",
      c.status,
    ]);

  return (
    <div className="page-enter">
      <div className="page-header">
        <div>
          <h2 className="page-title">Transformer Complaint Monitoring</h2>
          <p className="page-desc">
            Track failures (always Critical), overheating, overload, oil leakage, and demo transformer load across Odisha divisions.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => downloadCSV(`PowerMonitor_Transformers_${todayISO()}`, exportHeaders, exportRows())}
          >
            <Download size={14} /> CSV
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              downloadExcel(`PowerMonitor_Transformers_${todayISO()}`, "Transformer Complaints", exportHeaders, exportRows())
            }
          >
            <Download size={14} /> Excel
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <section className="stats-grid" aria-label="Transformer complaint categories">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Total Transformer</span>
            <span className="stat-icon"><Cpu size={16} /></span>
          </div>
          <span className="stat-value">{metrics.total}</span>
          <span className="stat-foot">All tracked units</span>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Failure</span>
            <span className="stat-icon red"><AlertTriangle size={16} /></span>
          </div>
          <span className="stat-value">{metrics.failure}</span>
          <span className="stat-foot">Locked to Critical</span>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Overheating</span>
            <span className="stat-icon yellow"><Flame size={16} /></span>
          </div>
          <span className="stat-value">{metrics.overheating}</span>
          <span className="stat-foot">Thermal alerts</span>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Overload</span>
            <span className="stat-icon yellow"><Gauge size={16} /></span>
          </div>
          <span className="stat-value">{metrics.overload}</span>
          <span className="stat-foot">Breaker trips</span>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Oil Leakage</span>
            <span className="stat-icon yellow"><Droplets size={16} /></span>
          </div>
          <span className="stat-value">{metrics.oilLeakage}</span>
          <span className="stat-foot">Seal / valve seepage</span>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Maintenance</span>
            <span className="stat-icon green"><Wrench size={16} /></span>
          </div>
          <span className="stat-value">{metrics.maintenance}</span>
          <span className="stat-foot">Routine inspections</span>
        </div>
      </section>

      {/* Division Demo Transformer Load Strip */}
      <section className="glass-card compact" style={{ marginBottom: 18 }}>
        <div className="card-header" style={{ marginBottom: 10 }}>
          <h3 className="card-title" style={{ fontSize: 14 }}>
            Division Transformer Load Snapshot (DEMO DATA — Simulated, Not Live Telemetry)
          </h3>
        </div>
        <div className="stats-grid cols-5" style={{ marginBottom: 0 }}>
          {divisions.map((d) => (
            <div className="tx-mini-cell" key={d.id}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                <span style={{ color: "var(--pm-text-soft)", fontWeight: 600 }}>{d.shortName}</span>
                <span className="mono" style={{ color: d.demoTransformerLoadPct >= 85 ? "var(--pm-danger)" : "var(--pm-info)" }}>
                  {d.demoTransformerLoadPct}%
                </span>
              </div>
              <div className="progress-track">
                <div
                  className={`progress-fill ${d.demoTransformerLoadPct >= 85 ? "red" : d.demoTransformerLoadPct >= 75 ? "yellow" : "green"}`}
                  style={{ width: `${d.demoTransformerLoadPct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Priority Classification Key */}
      <div className="notice-banner" style={{ marginBottom: 18, justifyContent: "space-between", flexWrap: "wrap" }}>
        <span><strong style={{ color: "var(--pm-danger)" }}>Critical:</strong> Transformer failure or serious emergency (mandatory)</span>
        <span><strong style={{ color: "var(--pm-warning)" }}>High:</strong> Overheating, oil leakage, or repeated faults</span>
        <span><strong style={{ color: "var(--pm-success)" }}>Normal:</strong> Routine inspection or preventive maintenance</span>
      </div>

      {/* Table */}
      <section className="glass-card">
        <div className="filter-bar">
          <div className="search-inline">
            <Search size={15} />
            <input
              type="search"
              className="input"
              placeholder="Search Complaint ID, Transformer ID, location, division..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Filter by transformer issue type">
            <option value="All">All Issue Types</option>
            {TRANSFORMER_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select className="select" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} aria-label="Filter by priority">
            <option value="All">All Priorities</option>
            {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-title">No transformer complaints found</div>
            <p>Try clearing the search query or selecting another issue type.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Complaint ID</th>
                  <th>Transformer ID</th>
                  <th>Location</th>
                  <th>Division</th>
                  <th>Complaint Type</th>
                  <th>Priority</th>
                  <th>Reported</th>
                  <th>Assigned Employee</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => {
                  const div = divisions.find((d) => d.id === c.divisionId);
                  const emp = employees.find((e) => e.id === c.assignedEmployeeId);
                  const txFail = isTransformerFailure(c);
                  return (
                    <tr key={c.id}>
                      <td className="mono cell-primary">{c.id}</td>
                      <td className="mono" style={{ color: "var(--pm-info)", fontWeight: 600 }}>
                        {c.transformerId || "TX-UNASSIGNED"}
                      </td>
                      <td>{c.location}</td>
                      <td>{div?.shortName || c.divisionId}</td>
                      <td>{c.transformerIssueType || c.category}</td>
                      <td>
                        <select
                          className="select"
                          style={{ padding: "5px 8px", fontSize: 12 }}
                          aria-label={`Priority for ${c.id}`}
                          disabled={txFail}
                          title={txFail ? "Transformer Failure complaints must remain Critical" : undefined}
                          value={txFail ? "Critical" : c.priority}
                          onChange={(e) =>
                            onUpdateComplaint(
                              c.id,
                              { priority: e.target.value },
                              `Transformer complaint priority updated to ${e.target.value}.`
                            )
                          }
                        >
                          {PRIORITIES.map((p) => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                        </select>
                      </td>
                      <td className="mono">{c.submittedDate}</td>
                      <td>{emp ? emp.name : <span style={{ color: "var(--pm-muted)" }}>Unassigned</span>}</td>
                      <td>
                        <StatusText label={c.status} tone={statusTone(c.status)} />
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => onOpenComplaint(c.id)}
                          >
                            <Eye size={13} /> Details
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onForwardAssign(c.id)}
                          >
                            <UserCheck size={13} /> Assign
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ marginTop: 12, fontSize: 11.5, color: "var(--pm-muted)" }}>
          All transformer IDs, load figures, and locations shown above are clearly labelled DEMO DATA.
          Active Critical items: <span className="mono">{filtered.filter((c) => priorityTone(c.priority) === "red").length}</span>.
        </div>
      </section>
    </div>
  );
}
