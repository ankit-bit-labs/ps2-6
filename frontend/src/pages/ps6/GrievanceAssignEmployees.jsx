import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ShieldAlert, UserCheck, RotateCw, XCircle, Download } from "lucide-react";
import { StatusText } from "../../components/ps6/GrievanceSharedUI.jsx";
import {
  availabilityTone,
  closureSummaryText,
  downloadCSV,
  downloadExcel,
  priorityTone,
  statusTone,
  todayISO,
} from "../../utils/grievanceStorage.js";

export function AssignEmployeesPage({
  complaints,
  employees,
  divisions,
  assignments,
  initialComplaintId,
  onVerifyComplaint,
  onAssignEmployee,
  onWorkerConfirmDone,
  onConsumerConfirmSolved,
  onConsumerConfirmNotFixed,
  onOpenComplaint,
}) {
  const openComplaints = useMemo(
    () => complaints.filter((c) => c.status !== "Resolved"),
    [complaints]
  );

  const [selectedComplaintId, setSelectedComplaintId] = useState(
    initialComplaintId || openComplaints[0]?.id || ""
  );
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [deadline, setDeadline] = useState(todayISO());
  const [instructions, setInstructions] = useState("");
  const [showAllDivisions, setShowAllDivisions] = useState(false);
  const [allowReassign, setAllowReassign] = useState(false);
  const [lastConfirmation, setLastConfirmation] = useState(null);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (initialComplaintId) {
      setSelectedComplaintId(initialComplaintId);
      setAllowReassign(false);
      setFormError("");
    }
  }, [initialComplaintId]);

  const complaint = complaints.find((c) => c.id === selectedComplaintId) || null;
  const division = divisions.find((d) => d.id === complaint?.divisionId);
  const alreadyAssigned = Boolean(
    complaint && complaint.assignedEmployeeId && complaint.status !== "Resolved"
  );

  const candidateEmployees = useMemo(() => {
    const base = showAllDivisions || !complaint
      ? employees
      : employees.filter((e) => e.divisionId === complaint.divisionId);
    return [...base].sort((a, b) => {
      if (a.availability === "Inactive" && b.availability !== "Inactive") return 1;
      if (b.availability === "Inactive" && a.availability !== "Inactive") return -1;
      return a.pendingCount - b.pendingCount;
    });
  }, [employees, complaint, showAllDivisions]);

  const selectedEmployee = employees.find((e) => e.id === selectedEmployeeId) || null;

  const handleConfirm = (e) => {
    e.preventDefault();
    setFormError("");

    if (!complaint) {
      setFormError("Select a complaint first.");
      return;
    }
    if (!complaint.verified) {
      setFormError("Only verified complaints can be dispatched. Click Verify Complaint first.");
      return;
    }
    if (alreadyAssigned && !allowReassign) {
      setFormError("This complaint already has an active assignment. Enable Authorized Reassignment to reassign.");
      return;
    }
    if (!selectedEmployee) {
      setFormError("Select a ground-level employee from the list.");
      return;
    }
    if (selectedEmployee.availability === "Inactive") {
      setFormError("Cannot assign work to an Inactive employee.");
      return;
    }
    if (!deadline) {
      setFormError("Please set a completion deadline.");
      return;
    }

    const assignmentId = onAssignEmployee({
      complaintId: complaint.id,
      employeeId: selectedEmployee.id,
      deadline,
      instructions: instructions.trim() || "Inspect site, restore safe power supply, and log completion note.",
      isReassign: alreadyAssigned && allowReassign,
    });

    setLastConfirmation({
      assignmentId,
      complaintId: complaint.id,
      employeeName: selectedEmployee.name,
      deadline,
      isReassign: alreadyAssigned && allowReassign,
    });
    setInstructions("");
    setSelectedEmployeeId("");
    setAllowReassign(false);
  };

  const exportHeaders = [
    "Assignment ID",
    "Complaint ID",
    "Employee",
    "Division",
    "Assigned Date",
    "Deadline",
    "Assignment Status",
    "Complaint Closure",
  ];

  const exportRows = () =>
    assignments.map((a) => {
      const emp = employees.find((e) => e.id === a.employeeId);
      const div = divisions.find((d) => d.id === a.divisionId);
      const comp = complaints.find((c) => c.id === a.complaintId);
      return [
        a.id,
        a.complaintId,
        emp?.name || a.employeeId,
        div?.name || a.divisionId,
        a.assignedDate,
        a.deadline,
        a.status,
        comp ? closureSummaryText(comp) : "-",
      ];
    });

  return (
    <div className="page-enter">
      <div className="page-header">
        <div>
          <h2 className="page-title">Assign Ground Level Employees</h2>
          <p className="page-desc">
            Dispatch verified complaints, mark field <strong>Work done</strong>, and record consumer <strong>Solved</strong> / <strong>Not fixed</strong> confirmation.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => downloadCSV(`PowerMonitor_Assignments_${todayISO()}`, exportHeaders, exportRows())}
          >
            <Download size={14} /> CSV
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              downloadExcel(`PowerMonitor_Assignments_${todayISO()}`, "Employee Assignments", exportHeaders, exportRows())
            }
          >
            <Download size={14} /> Excel
          </button>
        </div>
      </div>

      {lastConfirmation && (
        <div className="notice-banner success" style={{ marginBottom: 18, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <CheckCircle2 size={18} />
            <span>
              <strong>{lastConfirmation.isReassign ? "Reassignment Confirmed" : "Assignment Confirmed"}:</strong>{" "}
              <span className="mono">{lastConfirmation.assignmentId}</span> · {lastConfirmation.complaintId} assigned to{" "}
              <strong>{lastConfirmation.employeeName}</strong> (Due {lastConfirmation.deadline}).
            </span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onOpenComplaint(lastConfirmation.complaintId)}
          >
            Inspect Complaint
          </button>
        </div>
      )}

      <div className="two-col">
        {/* Step 1–3: Select Complaint & Verify */}
        <section className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <h3 className="card-title">1. Select Complaint &amp; Check Division</h3>
            <p className="card-subtitle">Active complaints eligible for dispatch or authorized reassignment</p>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="assign-complaint">Complaint Record</label>
            <select
              id="assign-complaint"
              className="select"
              value={selectedComplaintId}
              onChange={(e) => {
                setSelectedComplaintId(e.target.value);
                setSelectedEmployeeId("");
                setAllowReassign(false);
                setFormError("");
              }}
            >
              {openComplaints.length === 0 && <option value="">No open complaints</option>}
              {openComplaints.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id} · {c.category} · {c.priority} · {c.status}{!c.verified ? " [Unverified]" : ""}
                </option>
              ))}
            </select>
          </div>

          {complaint && (
            <>
              <div
                style={{
                  background: "color-mix(in srgb, var(--pm-sidebar-bg) 68%, transparent)",
                  border: "1px solid color-mix(in srgb, var(--pm-border) 16%, transparent)",
                  borderRadius: 10,
                  padding: 14,
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                  <span className="mono" style={{ fontSize: 15, fontWeight: 700 }}>{complaint.id}</span>
                  <div style={{ display: "flex", gap: 12 }}>
                    <StatusText label={complaint.priority} tone={priorityTone(complaint.priority)} />
                    <StatusText label={complaint.status} tone={statusTone(complaint.status)} />
                  </div>
                </div>
                <div className="form-grid" style={{ gap: 10 }}>
                  <div>
                    <div className="detail-item-label">Category</div>
                    <div className="detail-item-value">
                      {complaint.category}
                      {complaint.transformerId ? ` (${complaint.transformerId})` : ""}
                    </div>
                  </div>
                  <div>
                    <div className="detail-item-label">Relevant Division</div>
                    <div className="detail-item-value">{division?.name || complaint.divisionId}</div>
                  </div>
                  <div className="span-2">
                    <div className="detail-item-label">Location</div>
                    <div className="detail-item-value">{complaint.location} · {complaint.subdivision}</div>
                  </div>
                </div>
              </div>

              {!complaint.verified && (
                <div className="notice-banner warn" style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <ShieldAlert size={17} />
                    <span>This complaint is not yet verified. Verify it before assigning.</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-success btn-sm"
                    onClick={() => onVerifyComplaint(complaint.id)}
                  >
                    Verify Now
                  </button>
                </div>
              )}

              {alreadyAssigned && (
                <div className="notice-banner warn" style={{ flexDirection: "column", gap: 8 }}>
                  <div>
                    <strong>Active Assignment Exists:</strong> Already assigned to{" "}
                    <strong>
                      {employees.find((e) => e.id === complaint.assignedEmployeeId)?.name || complaint.assignedEmployeeId}
                    </strong>{" "}
                    ({complaint.assignmentId}). Duplicate assignments are prevented by default.
                  </div>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer", color: "var(--pm-on-solid)", fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={allowReassign}
                      onChange={(e) => setAllowReassign(e.target.checked)}
                    />
                    Authorize Reassignment to a Different Employee
                  </label>
                </div>
              )}

              <form onSubmit={handleConfirm} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div className="field-group">
                  <label className="field-label" htmlFor="assign-deadline">Completion Deadline</label>
                  <input
                    id="assign-deadline"
                    type="date"
                    className="input"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="assign-instructions">Instructions for Ground Employee</label>
                  <textarea
                    id="assign-instructions"
                    className="textarea"
                    placeholder="Safety precautions, parts to carry, feeder isolation step, reporting instructions..."
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                  />
                </div>

                {formError && <div className="notice-banner danger">{formError}</div>}

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={!complaint.verified || (alreadyAssigned && !allowReassign)}
                >
                  {alreadyAssigned && allowReassign ? (
                    <><RotateCw size={15} /> Confirm Authorized Reassignment</>
                  ) : (
                    <><UserCheck size={15} /> Confirm Employee Assignment</>
                  )}
                </button>
              </form>
            </>
          )}
        </section>

        {/* Step 4–6: Pick Employee with Workload Check */}
        <section className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h3 className="card-title">2. Select Ground Level Employee</h3>
              <p className="card-subtitle">
                {showAllDivisions
                  ? "Showing employees from all Odisha divisions"
                  : `Showing employees in ${division?.shortName || "selected division"}`}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowAllDivisions((v) => !v)}
            >
              {showAllDivisions ? "Match Division Only" : "Show All Divisions"}
            </button>
          </div>

          <div className="assign-emp-list">
            {candidateEmployees.map((emp) => {
              const isInactive = emp.availability === "Inactive";
              const isSelected = selectedEmployeeId === emp.id;
              const workloadPct = Math.min(100, emp.pendingCount * 33);
              const empDiv = divisions.find((d) => d.id === emp.divisionId);
              return (
                <button
                  key={emp.id}
                  type="button"
                  disabled={isInactive}
                  className={`assign-emp-card ${isSelected ? "selected" : ""}`}
                  onClick={() => setSelectedEmployeeId(emp.id)}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--pm-on-solid)" }}>
                        {emp.name}
                      </div>
                      <div style={{ fontSize: 11.5, color: "var(--pm-border)" }}>
                        <span className="mono">{emp.id}</span> · {emp.designation} · {empDiv?.shortName}
                      </div>
                    </div>
                    <StatusText label={emp.availability} tone={availabilityTone(emp.availability)} />
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div className="progress-track" style={{ flex: 1 }}>
                      <div
                        className={`progress-fill ${emp.pendingCount >= 2 ? "red" : emp.pendingCount === 1 ? "yellow" : "green"}`}
                        style={{ width: `${Math.max(6, workloadPct)}%` }}
                      />
                    </div>
                    <span className="mono" style={{ fontSize: 11.5, color: "var(--pm-text-soft)", whiteSpace: "nowrap" }}>
                      {emp.pendingCount} pending · {emp.completedCount} done
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Assignment History Log with Dual-Confirmation Closure */}
      <section className="glass-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Active &amp; Recent Assignments</h3>
            <p className="card-subtitle">
              A complaint shows <strong>Resolved</strong> only when both Worker (<strong>Work done</strong>) and Consumer (<strong>Solved</strong>) confirm. <strong>Not fixed</strong> reopens it.
            </p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Assignment ID</th>
                <th>Complaint ID</th>
                <th>Assigned Employee</th>
                <th>Deadline</th>
                <th>Status &amp; Confirmation</th>
                <th>Field Worker</th>
                <th>Consumer</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map((a) => {
                const emp = employees.find((e) => e.id === a.employeeId);
                const comp = complaints.find((c) => c.id === a.complaintId);
                const isResolved = comp?.status === "Resolved";
                return (
                  <tr key={a.id}>
                    <td className="mono cell-primary">{a.id}</td>
                    <td className="mono">
                      <button
                        type="button"
                        className="btn-link mono"
                        onClick={() => onOpenComplaint(a.complaintId)}
                      >
                        {a.complaintId}
                      </button>
                    </td>
                    <td>{emp?.name || a.employeeId}</td>
                    <td className="mono">{a.deadline}</td>
                    <td>
                      <StatusText
                        label={comp ? comp.status : a.status}
                        tone={statusTone(comp ? comp.status : a.status)}
                      />
                      {comp && <div className="cell-sub">{closureSummaryText(comp)}</div>}
                    </td>
                    <td>
                      {isResolved ? (
                        <StatusText label="Work done" tone="green" />
                      ) : comp ? (
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          disabled={Boolean(comp.workerConfirmed)}
                          onClick={() => onWorkerConfirmDone(comp.id)}
                        >
                          <CheckCircle2 size={13} /> {comp.workerConfirmed ? "Marked Done" : "Work done"}
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      {comp ? (
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            disabled={comp.consumerConfirmed === "solved" && isResolved}
                            onClick={() => onConsumerConfirmSolved(comp.id)}
                          >
                            Solved
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => onConsumerConfirmNotFixed(comp.id)}
                          >
                            <XCircle size={12} /> Not fixed
                          </button>
                        </div>
                      ) : (
                        "—"
                      )}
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
