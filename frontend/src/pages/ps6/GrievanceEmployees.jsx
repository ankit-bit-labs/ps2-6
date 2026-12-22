import React, { useMemo, useState } from "react";
import { Search, Plus, Users, UserCheck, Wrench, Clock, UserX, Edit2, Eye, Download } from "lucide-react";
import { Modal, StatusText } from "../../components/ps6/GrievanceSharedUI.jsx";
import { availabilityTone, downloadCSV, downloadExcel, statusTone, todayISO } from "../../utils/grievanceStorage.js";

const AVAILABILITY_OPTIONS = ["Available", "Working", "Assigned", "Inactive"];

export function EmployeesPage({
  employees,
  divisions,
  assignments,
  complaints,
  initialEmployeeId,
  onAddEmployee,
  onUpdateEmployee,
}) {
  const [search, setSearch] = useState("");
  const [divisionFilter, setDivisionFilter] = useState("All");
  const [availabilityFilter, setAvailabilityFilter] = useState("All");
  const [profileEmpId, setProfileEmpId] = useState(initialEmployeeId || null);
  const [editEmp, setEditEmp] = useState(null);
  const [showAdd, setShowAdd] = useState(false);

  const summary = useMemo(() => ({
    total: employees.length,
    available: employees.filter((e) => e.availability === "Available").length,
    working: employees.filter((e) => e.availability === "Working").length,
    assigned: employees.filter((e) => e.availability === "Assigned").length,
    inactive: employees.filter((e) => e.availability === "Inactive").length,
  }), [employees]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (divisionFilter !== "All" && e.divisionId !== divisionFilter) return false;
      if (availabilityFilter !== "All" && e.availability !== availabilityFilter) return false;
      if (q) {
        const divName = divisions.find((d) => d.id === e.divisionId)?.name || "";
        return [e.id, e.name, e.mobile, e.designation, e.subdivision, divName].some((val) =>
          String(val || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [employees, search, divisionFilter, availabilityFilter, divisions]);

  const profileEmp = employees.find((e) => e.id === profileEmpId) || null;
  const profileHistory = useMemo(() => {
    if (!profileEmp) return [];
    return assignments.filter((a) => a.employeeId === profileEmp.id);
  }, [assignments, profileEmp]);

  const exportHeaders = [
    "Employee ID",
    "Name",
    "Mobile",
    "Designation",
    "Division",
    "Subdivision",
    "Assigned",
    "Completed",
    "Pending",
    "Availability",
  ];
  const exportRows = () =>
    filtered.map((emp) => [
      emp.id,
      emp.name,
      emp.mobile,
      emp.designation,
      divisions.find((d) => d.id === emp.divisionId)?.name || emp.divisionId,
      emp.subdivision,
      emp.assignedCount,
      emp.completedCount,
      emp.pendingCount,
      emp.availability,
    ]);

  return (
    <div className="page-enter">
      <div className="page-header">
        <div>
          <h2 className="page-title">Ground Level Employee Management</h2>
          <p className="page-desc">
            Track availability, division coverage, completed work, and active workloads.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => downloadCSV(`PowerMonitor_Employees_${todayISO()}`, exportHeaders, exportRows())}
          >
            <Download size={14} /> CSV
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              downloadExcel(`PowerMonitor_Employees_${todayISO()}`, "Ground Level Employees", exportHeaders, exportRows())
            }
          >
            <Download size={14} /> Excel
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowAdd(true)}>
            <Plus size={15} /> Add New Employee
          </button>
        </div>
      </div>

      {/* Summary Metrics */}
      <section className="stats-grid cols-5" aria-label="Employee availability summary">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Total Employees</span>
            <span className="stat-icon"><Users size={16} /></span>
          </div>
          <span className="stat-value">{summary.total}</span>
          <span className="stat-foot">Registered field staff</span>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Available</span>
            <span className="stat-icon green"><UserCheck size={16} /></span>
          </div>
          <span className="stat-value">{summary.available}</span>
          <span className="stat-foot">Ready for dispatch</span>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Currently Working</span>
            <span className="stat-icon yellow"><Wrench size={16} /></span>
          </div>
          <span className="stat-value">{summary.working}</span>
          <span className="stat-foot">On active field jobs</span>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Assigned to Jobs</span>
            <span className="stat-icon yellow"><Clock size={16} /></span>
          </div>
          <span className="stat-value">{summary.assigned}</span>
          <span className="stat-foot">Dispatched queue</span>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Inactive</span>
            <span className="stat-icon red"><UserX size={16} /></span>
          </div>
          <span className="stat-value">{summary.inactive}</span>
          <span className="stat-foot">Off duty / leave</span>
        </div>
      </section>

      <section className="glass-card">
        <div className="filter-bar">
          <div className="search-inline">
            <Search size={15} />
            <input
              type="search"
              className="input"
              placeholder="Search Employee ID, name, mobile, designation..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="select" value={divisionFilter} onChange={(e) => setDivisionFilter(e.target.value)} aria-label="Filter employees by division">
            <option value="All">All Divisions</option>
            {divisions.map((d) => <option key={d.id} value={d.id}>{d.shortName}</option>)}
          </select>
          <select className="select" value={availabilityFilter} onChange={(e) => setAvailabilityFilter(e.target.value)} aria-label="Filter employees by availability">
            <option value="All">All Availability</option>
            {AVAILABILITY_OPTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-title">No employees match your filter</div>
            <p>Try clearing search text or changing the selected division.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee ID</th>
                  <th>Employee Name</th>
                  <th>Mobile</th>
                  <th>Designation</th>
                  <th>Division</th>
                  <th>Subdivision</th>
                  <th className="num-right">Assigned</th>
                  <th className="num-right">Completed</th>
                  <th className="num-right">Pending</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((emp) => {
                  const div = divisions.find((d) => d.id === emp.divisionId);
                  return (
                    <tr key={emp.id}>
                      <td className="mono cell-primary">{emp.id}</td>
                      <td className="cell-primary">{emp.name}</td>
                      <td className="mono">{emp.mobile}</td>
                      <td>{emp.designation}</td>
                      <td>{div?.shortName || emp.divisionId}</td>
                      <td>{emp.subdivision}</td>
                      <td className="num-right mono">{emp.assignedCount}</td>
                      <td className="num-right mono" style={{ color: "var(--pm-success)" }}>{emp.completedCount}</td>
                      <td className="num-right mono" style={{ color: emp.pendingCount > 0 ? "var(--pm-warning)" : "var(--pm-border)" }}>
                        {emp.pendingCount}
                      </td>
                      <td>
                        <StatusText label={emp.availability} tone={availabilityTone(emp.availability)} />
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setProfileEmpId(emp.id)}
                          >
                            <Eye size={13} /> Profile
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            aria-label={`Edit ${emp.name}`}
                            onClick={() => setEditEmp(emp)}
                          >
                            <Edit2 size={13} />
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
      </section>

      {profileEmp && (
        <Modal
          title={`${profileEmp.name}`}
          subtitle={`${profileEmp.id} · ${profileEmp.designation}`}
          wide
          onClose={() => setProfileEmpId(null)}
        >
          <div className="detail-meta-grid" style={{ marginTop: 0 }}>
            <div>
              <div className="detail-item-label">Mobile Number</div>
              <div className="detail-item-value mono">{profileEmp.mobile}</div>
            </div>
            <div>
              <div className="detail-item-label">Division</div>
              <div className="detail-item-value">
                {divisions.find((d) => d.id === profileEmp.divisionId)?.name || profileEmp.divisionId}
              </div>
            </div>
            <div>
              <div className="detail-item-label">Subdivision</div>
              <div className="detail-item-value">{profileEmp.subdivision}</div>
            </div>
            <div>
              <div className="detail-item-label">Assigned Work Count</div>
              <div className="detail-item-value mono">{profileEmp.assignedCount}</div>
            </div>
            <div>
              <div className="detail-item-label">Completed Work</div>
              <div className="detail-item-value mono" style={{ color: "var(--pm-success)" }}>{profileEmp.completedCount}</div>
            </div>
            <div>
              <div className="detail-item-label">Pending Work</div>
              <div className="detail-item-value mono" style={{ color: "var(--pm-warning)" }}>{profileEmp.pendingCount}</div>
            </div>
          </div>

          <h4 style={{ fontSize: 14, marginBottom: 10 }}>Assigned Work History</h4>
          {profileHistory.length === 0 ? (
            <div style={{ color: "var(--pm-border)", fontSize: 13 }}>No assignment history recorded yet.</div>
          ) : (
            <div className="table-wrap">
              <table className="data-table" style={{ minWidth: 520 }}>
                <thead>
                  <tr>
                    <th>Assignment ID</th>
                    <th>Complaint ID</th>
                    <th>Category</th>
                    <th>Assigned</th>
                    <th>Deadline</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {profileHistory.map((a) => {
                    const comp = complaints.find((c) => c.id === a.complaintId);
                    return (
                      <tr key={a.id}>
                        <td className="mono cell-primary">{a.id}</td>
                        <td className="mono">{a.complaintId}</td>
                        <td>{comp?.category || "—"}</td>
                        <td className="mono">{a.assignedDate}</td>
                        <td className="mono">{a.deadline}</td>
                        <td><StatusText label={a.status} tone={statusTone(a.status)} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Modal>
      )}

      {(showAdd || editEmp) && (
        <EmployeeFormModal
          divisions={divisions}
          initial={editEmp}
          onClose={() => {
            setShowAdd(false);
            setEditEmp(null);
          }}
          onSubmit={(data) => {
            if (editEmp) {
              onUpdateEmployee(editEmp.id, data);
              setEditEmp(null);
            } else {
              onAddEmployee(data);
              setShowAdd(false);
            }
          }}
        />
      )}
    </div>
  );
}

function EmployeeFormModal({ divisions, initial, onClose, onSubmit }) {
  const defaultDiv = divisions.find((d) => d.id === initial?.divisionId) || divisions[0];
  const [form, setForm] = useState({
    name: initial?.name || "",
    mobile: initial?.mobile || "",
    designation: initial?.designation || "Senior Lineman",
    divisionId: defaultDiv?.id || "DIV-N01",
    subdivision: initial?.subdivision || defaultDiv?.subdivisions?.[0] || "",
    availability: initial?.availability || "Available",
  });
  const [error, setError] = useState("");

  const activeDiv = divisions.find((d) => d.id === form.divisionId) || defaultDiv;

  const handleDivisionChange = (divId) => {
    const d = divisions.find((x) => x.id === divId);
    setForm((prev) => ({
      ...prev,
      divisionId: divId,
      subdivision: d?.subdivisions?.[0] || "",
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.mobile.trim()) {
      setError("Employee Name and Mobile Number are required.");
      return;
    }
    setError("");
    onSubmit(form);
  };

  return (
    <Modal
      title={initial ? `Edit Employee (${initial.id})` : "Add Ground Level Employee"}
      subtitle="Saved directly to localStorage demo database"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="form-grid">
          <div className="field-group span-2">
            <label className="field-label">Full Name *</label>
            <input
              className="input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Amit Verma (Demo)"
            />
          </div>
          <div className="field-group">
            <label className="field-label">Mobile Number *</label>
            <input
              className="input mono"
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
              placeholder="90000-11099"
            />
          </div>
          <div className="field-group">
            <label className="field-label">Designation</label>
            <select
              className="select"
              value={form.designation}
              onChange={(e) => setForm({ ...form, designation: e.target.value })}
            >
              <option>Senior Lineman</option>
              <option>Transformer Technician</option>
              <option>Junior Engineer</option>
              <option>Line Inspector</option>
              <option>Cable Jointer</option>
              <option>Meter Technician</option>
              <option>Field Electrician</option>
            </select>
          </div>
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
          <div className="field-group span-2">
            <label className="field-label">Availability Status</label>
            <select
              className="select"
              value={form.availability}
              onChange={(e) => setForm({ ...form, availability: e.target.value })}
            >
              {AVAILABILITY_OPTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
        </div>

        {error && <div className="notice-banner danger">{error}</div>}

        <div className="modal-footer" style={{ paddingBottom: 0 }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary">
            {initial ? "Save Changes" : "Add Employee"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
