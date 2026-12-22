import React, { useMemo, useState } from "react";
import { Search, Plus, Eye, Download } from "lucide-react";
import { StatusText, Modal } from "../../components/ps6/GrievanceSharedUI.jsx";
import { ComplaintAnalysisView } from "./GrievanceComplaintAnalysis.jsx";
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  PRIORITIES,
  TRANSFORMER_TYPES,
} from "../../services/grievanceSeedData.js";
import {
  closureSummaryText,
  downloadCSV,
  downloadExcel,
  findPotentialDuplicates,
  isOverdue,
  isSlaWarning,
  priorityTone,
  statusTone,
  todayISO,
} from "../../utils/grievanceStorage.js";

export function ComplaintsPage({
  complaints,
  divisions,
  employees,
  slaWarningHours = 4,
  selectedComplaintId,
  initialFilters,
  onSelectComplaint,
  onClearSelected,
  onAddComplaint,
  onUpdateComplaint,
  onWorkerConfirmDone,
  onConsumerConfirmSolved,
  onConsumerConfirmNotFixed,
  onAddRemark,
  onAddInspectionNote,
  onForwardAssign,
  onForwardTransfer,
  showNewModal,
  setShowNewModal,
}) {
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState(initialFilters?.priority || "All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [divisionFilter, setDivisionFilter] = useState(initialFilters?.divisionId || "All");
  const [statusFilter, setStatusFilter] = useState(initialFilters?.status || "All");
  const [dateFilter, setDateFilter] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(Boolean(initialFilters?.overdueOnly));

  const selectedComplaint = useMemo(
    () => complaints.find((c) => c.id === selectedComplaintId) || null,
    [complaints, selectedComplaintId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints.filter((c) => {
      if (priorityFilter !== "All" && c.priority !== priorityFilter) return false;
      if (categoryFilter !== "All" && c.category !== categoryFilter) return false;
      if (divisionFilter !== "All" && c.divisionId !== divisionFilter) return false;
      if (statusFilter !== "All") {
        if (statusFilter === "Pending") {
          if (c.status !== "Pending" && c.status !== "Verified" && c.status !== "Reopened") return false;
        } else if (statusFilter === "In Progress") {
          if (c.status !== "In Progress" && c.status !== "Assigned" && c.status !== "Awaiting Confirmation") return false;
        } else if (c.status !== statusFilter) return false;
      }
      if (dateFilter && c.submittedDate !== dateFilter) return false;
      if (overdueOnly && !isOverdue(c)) return false;

      if (q) {
        const divName = divisions.find((d) => d.id === c.divisionId)?.name || "";
        const empName = employees.find((e) => e.id === c.assignedEmployeeId)?.name || "";
        const matched = [
          c.id,
          c.regNumber,
          c.consumerName,
          c.transformerId,
          c.area,
          c.category,
          divName,
          empName,
        ].some((val) => String(val || "").toLowerCase().includes(q));
        if (!matched) return false;
      }
      return true;
    });
  }, [complaints, search, priorityFilter, categoryFilter, divisionFilter, statusFilter, dateFilter, overdueOnly, divisions, employees]);

  if (selectedComplaint) {
    return (
      <ComplaintAnalysisView
        complaint={selectedComplaint}
        allComplaints={complaints}
        divisions={divisions}
        employees={employees}
        slaWarningHours={slaWarningHours}
        onBack={onClearSelected}
        onUpdateComplaint={onUpdateComplaint}
        onWorkerConfirmDone={onWorkerConfirmDone}
        onConsumerConfirmSolved={onConsumerConfirmSolved}
        onConsumerConfirmNotFixed={onConsumerConfirmNotFixed}
        onAddRemark={onAddRemark}
        onAddInspectionNote={onAddInspectionNote}
        onForwardAssign={onForwardAssign}
        onForwardTransfer={onForwardTransfer}
      />
    );
  }

  const exportHeaders = [
    "Complaint ID",
    "Consumer Name",
    "Reg Number",
    "Category",
    "Transformer ID",
    "Area",
    "Division",
    "Subdivision",
    "Priority",
    "Status",
    "Closure Confirmation",
    "Verified",
    "Submitted Date",
    "Deadline",
  ];

  const exportRows = () =>
    filtered.map((c) => [
      c.id,
      c.consumerName,
      c.regNumber,
      c.category,
      c.transformerId || "-",
      c.area,
      divisions.find((d) => d.id === c.divisionId)?.name || c.divisionId,
      c.subdivision,
      c.priority,
      c.status,
      closureSummaryText(c),
      c.verified ? "Yes" : "No",
      c.submittedDate,
      c.deadline,
    ]);

  const resetFilters = () => {
    setSearch("");
    setPriorityFilter("All");
    setCategoryFilter("All");
    setDivisionFilter("All");
    setStatusFilter("All");
    setDateFilter("");
    setOverdueOnly(false);
  };

  return (
    <div className="page-enter">
      <div className="page-header">
        <div>
          <h2 className="page-title">Complaint Management</h2>
          <p className="page-desc">
            Filter, verify, inspect duplicates, and manage dual-confirmed closure (Work done + Solved).
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => downloadCSV(`PowerMonitor_Complaints_${todayISO()}`, exportHeaders, exportRows())}
          >
            <Download size={14} /> CSV
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              downloadExcel(`PowerMonitor_Complaints_${todayISO()}`, "Electricity Complaints Register", exportHeaders, exportRows())
            }
          >
            <Download size={14} /> Excel
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowNewModal(true)}>
            <Plus size={15} /> Log New Complaint
          </button>
        </div>
      </div>

      <section className="glass-card">
        <div className="filter-bar">
          <div className="search-inline">
            <Search size={15} />
            <input
              type="search"
              className="input"
              placeholder="Search ID, Consumer, Reg No, Area, Transformer ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="select" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} aria-label="Filter by priority">
            <option value="All">All Priorities</option>
            {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select className="select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Filter by category">
            <option value="All">All Categories</option>
            {COMPLAINT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="select" value={divisionFilter} onChange={(e) => setDivisionFilter(e.target.value)} aria-label="Filter by division">
            <option value="All">All Divisions</option>
            {divisions.map((d) => <option key={d.id} value={d.id}>{d.shortName}</option>)}
          </select>
          <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
            <option value="All">All Statuses</option>
            {COMPLAINT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <input
            type="date"
            className="input"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter by submission date"
          />
          <button
            type="button"
            className={`btn btn-sm ${overdueOnly ? "btn-danger" : "btn-secondary"}`}
            onClick={() => setOverdueOnly((v) => !v)}
          >
            Overdue Only
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
            Reset
          </button>
        </div>

        <div style={{ fontSize: 12, color: "var(--pm-border)", marginBottom: 12 }}>
          Showing <strong className="mono" style={{ color: "var(--pm-on-solid)" }}>{filtered.length}</strong> of{" "}
          <span className="mono">{complaints.length}</span> complaints (DEMO DATA · {slaWarningHours}h SLA warning for Critical)
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-title">No complaints match your current filters</div>
            <p>Adjust search text or reset filters to view all complaint records.</p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Complaint ID</th>
                  <th>Consumer</th>
                  <th>Category</th>
                  <th>Division</th>
                  <th>Priority</th>
                  <th>Status &amp; Closure</th>
                  <th>Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => {
                  const div = divisions.find((d) => d.id === c.divisionId);
                  const dupes = findPotentialDuplicates(c, complaints);
                  const overdue = isOverdue(c);
                  const slaWarn = isSlaWarning(c, slaWarningHours);
                  return (
                    <tr key={c.id} className="clickable" onClick={() => onSelectComplaint(c.id)}>
                      <td>
                        <div className="mono cell-primary">{c.id}</div>
                        {dupes.length > 0 && (
                          <div className="cell-sub" style={{ color: "var(--pm-warning)" }}>
                            Duplicate match ({dupes.length})
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="cell-primary">{c.consumerName}</div>
                        <div className="cell-sub mono">{c.regNumber}</div>
                      </td>
                      <td>
                        <div>{c.category}</div>
                        {c.transformerId && <div className="cell-sub mono">{c.transformerId}</div>}
                      </td>
                      <td>
                        <div>{div?.shortName || c.divisionId}</div>
                        <div className="cell-sub">{c.subdivision}</div>
                      </td>
                      <td>
                        <StatusText label={c.priority} tone={priorityTone(c.priority)} />
                        {slaWarn && (
                          <div className="cell-sub" style={{ color: "var(--pm-danger)" }}>
                            {slaWarningHours}h SLA warning
                          </div>
                        )}
                      </td>
                      <td>
                        <StatusText
                          label={overdue ? `${c.status} · Overdue` : c.status}
                          tone={overdue ? "red" : statusTone(c.status)}
                        />
                        <div className="cell-sub">{closureSummaryText(c)}</div>
                      </td>
                      <td className="mono">{c.submittedDate}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectComplaint(c.id);
                          }}
                        >
                          <Eye size={13} /> Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showNewModal && (
        <NewComplaintModal
          divisions={divisions}
          onClose={() => setShowNewModal(false)}
          onSubmit={(data) => {
            onAddComplaint(data);
            setShowNewModal(false);
          }}
        />
      )}
    </div>
  );
}

function NewComplaintModal({ divisions, onClose, onSubmit }) {
  const defaultDiv = divisions[0];
  const [form, setForm] = useState({
    consumerName: "",
    regNumber: "",
    contact: "",
    category: COMPLAINT_CATEGORIES[0],
    transformerId: "",
    transformerIssueType: "Transformer Failure",
    divisionId: defaultDiv?.id || "DIV-N01",
    subdivision: defaultDiv?.subdivisions?.[0] || "",
    area: "",
    location: "",
    priority: "Critical",
    deadline: todayISO(),
    description: "",
  });
  const [error, setError] = useState("");

  const activeDiv = divisions.find((d) => d.id === form.divisionId) || defaultDiv;
  const isTx =
    form.category === "Transformer Failure" || form.category === "Transformer Overheating";
  const isTxFailure =
    form.category === "Transformer Failure" || (isTx && form.transformerIssueType === "Transformer Failure");

  const handleCategoryChange = (category) => {
    setForm((prev) => ({
      ...prev,
      category,
      priority: category === "Transformer Failure" ? "Critical" : prev.priority,
      transformerIssueType:
        category === "Transformer Failure"
          ? "Transformer Failure"
          : category === "Transformer Overheating"
          ? "Overheating"
          : prev.transformerIssueType,
    }));
  };

  const handleDivisionChange = (divId) => {
    const d = divisions.find((x) => x.id === divId);
    setForm((prev) => ({
      ...prev,
      divisionId: divId,
      subdivision: d?.subdivisions?.[0] || "",
    }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!form.consumerName.trim() || !form.regNumber.trim() || !form.area.trim() || !form.description.trim()) {
      setError("Please fill Consumer Name, Registration Number, Area, and Description.");
      return;
    }
    setError("");
    onSubmit({
      ...form,
      priority: isTxFailure ? "Critical" : form.priority,
      transformerId: isTx ? form.transformerId.trim() || "TX-OD-NEW" : "",
      transformerIssueType: isTx ? form.transformerIssueType : "",
    });
  };

  return (
    <Modal
      title="Log New Electricity Complaint"
      subtitle="Registers a new Odisha demo complaint record in localStorage"
      wide
      onClose={onClose}
    >
      <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="form-grid">
          <div className="field-group">
            <label className="field-label">Consumer Name *</label>
            <input
              className="input"
              value={form.consumerName}
              onChange={(e) => setForm({ ...form, consumerName: e.target.value })}
              placeholder="e.g. Rajesh Patel (Demo)"
            />
          </div>
          <div className="field-group">
            <label className="field-label">Consumer Registration Number *</label>
            <input
              className="input mono"
              value={form.regNumber}
              onChange={(e) => setForm({ ...form, regNumber: e.target.value })}
              placeholder="e.g. REG-OD-90120"
            />
          </div>
          <div className="field-group">
            <label className="field-label">Contact Number</label>
            <input
              className="input mono"
              value={form.contact}
              onChange={(e) => setForm({ ...form, contact: e.target.value })}
              placeholder="98000-00000"
            />
          </div>
          <div className="field-group">
            <label className="field-label">Complaint Category</label>
            <select
              className="select"
              value={form.category}
              onChange={(e) => handleCategoryChange(e.target.value)}
            >
              {COMPLAINT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          {isTx && (
            <>
              <div className="field-group">
                <label className="field-label">Transformer ID</label>
                <input
                  className="input mono"
                  value={form.transformerId}
                  onChange={(e) => setForm({ ...form, transformerId: e.target.value })}
                  placeholder="e.g. TX-CTK-15"
                />
              </div>
              <div className="field-group">
                <label className="field-label">Transformer Issue Type</label>
                <select
                  className="select"
                  value={form.transformerIssueType}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      transformerIssueType: e.target.value,
                      priority: e.target.value === "Transformer Failure" ? "Critical" : form.priority,
                    })
                  }
                >
                  {TRANSFORMER_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </>
          )}
          <div className="field-group">
            <label className="field-label">Division</label>
            <select
              className="select"
              value={form.divisionId}
              onChange={(e) => handleDivisionChange(e.target.value)}
            >
              {divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div className="field-group">
            <label className="field-label">Subdivision</label>
            <select
              className="select"
              value={form.subdivision}
              onChange={(e) => setForm({ ...form, subdivision: e.target.value })}
            >
              {(activeDiv?.subdivisions || []).map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="field-group">
            <label className="field-label">Area *</label>
            <input
              className="input"
              value={form.area}
              onChange={(e) => setForm({ ...form, area: e.target.value })}
              placeholder="e.g. Sahid Nagar Feeder Road"
            />
          </div>
          <div className="field-group">
            <label className="field-label">Exact Location Reference</label>
            <input
              className="input"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="Odisha demo grid block / pole reference"
            />
          </div>
          <div className="field-group">
            <label className="field-label">Priority Level</label>
            <select
              className="select"
              disabled={isTxFailure}
              value={isTxFailure ? "Critical" : form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
            >
              {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            {isTxFailure && (
              <span style={{ fontSize: 11.5, color: "var(--pm-danger)" }}>
                Transformer Failures are automatically set to Critical.
              </span>
            )}
          </div>
          <div className="field-group">
            <label className="field-label">Target Completion Deadline</label>
            <input
              type="date"
              className="input"
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
            />
          </div>
          <div className="field-group span-2">
            <label className="field-label">Detailed Complaint Description *</label>
            <textarea
              className="textarea"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe outage scope, symptoms, safety hazards..."
            />
          </div>
        </div>

        {error && <div className="notice-banner danger">{error}</div>}

        <div className="modal-footer" style={{ paddingBottom: 0, marginTop: 4 }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary">Register Complaint</button>
        </div>
      </form>
    </Modal>
  );
}
