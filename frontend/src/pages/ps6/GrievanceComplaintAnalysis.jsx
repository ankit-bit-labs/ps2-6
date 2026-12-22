import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  UserCheck,
  Send,
  ShieldCheck,
  MessageSquarePlus,
  ClipboardPlus,
  XCircle,
  Clock,
} from "lucide-react";
import { StatusText } from "../../components/ps6/GrievanceSharedUI.jsx";
import { PRIORITIES, COMPLAINT_STATUSES } from "../../services/grievanceSeedData.js";
import {
  findPotentialDuplicates,
  hoursOpen,
  isOverdue,
  isSlaWarning,
  isTransformerFailure,
  priorityTone,
  statusTone,
} from "../../utils/grievanceStorage.js";

export function ComplaintAnalysisView({
  complaint,
  allComplaints,
  divisions,
  employees,
  slaWarningHours = 4,
  onBack,
  onUpdateComplaint,
  onWorkerConfirmDone,
  onConsumerConfirmSolved,
  onConsumerConfirmNotFixed,
  onAddRemark,
  onAddInspectionNote,
  onForwardAssign,
  onForwardTransfer,
}) {
  const [remarkText, setRemarkText] = useState("");
  const [noteText, setNoteText] = useState("");
  const [noteAuthor, setNoteAuthor] = useState("Field Inspection Desk");

  const division = divisions.find((d) => d.id === complaint.divisionId);
  const assignedEmployee = employees.find((e) => e.id === complaint.assignedEmployeeId);

  const duplicates = useMemo(
    () => findPotentialDuplicates(complaint, allComplaints),
    [complaint, allComplaints]
  );

  const overdue = isOverdue(complaint);
  const slaWarn = isSlaWarning(complaint, slaWarningHours);
  const isTxFailure = isTransformerFailure(complaint);
  const bothConfirmed =
    Boolean(complaint.workerConfirmed) && complaint.consumerConfirmed === "solved";

  const submitRemark = (e) => {
    e.preventDefault();
    if (!remarkText.trim()) return;
    onAddRemark(complaint.id, remarkText.trim());
    setRemarkText("");
  };

  const submitNote = (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    onAddInspectionNote(complaint.id, noteAuthor.trim() || "Grievance Agent", noteText.trim());
    setNoteText("");
  };

  const handleStatusSelect = (nextStatus) => {
    if (nextStatus === "Resolved" && !bothConfirmed) {
      onUpdateComplaint(
        complaint.id,
        { status: "Awaiting Confirmation" },
        "Status set to Awaiting Confirmation — Resolved requires both Field Worker ('Work done') and Consumer ('Solved')."
      );
      return;
    }
    onUpdateComplaint(
      complaint.id,
      { status: nextStatus },
      `Status updated to ${nextStatus}.`
    );
  };

  return (
    <div className="page-enter">
      <div className="page-header">
        <div>
          <button type="button" className="btn-link" onClick={onBack} style={{ marginBottom: 6 }}>
            <ArrowLeft size={14} /> Back to Complaints
          </button>
          <h2 className="page-title" style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <span className="mono">{complaint.id}</span>
            <StatusText label={complaint.priority} tone={priorityTone(complaint.priority)} />
            <StatusText
              label={overdue ? `${complaint.status} (Overdue)` : complaint.status}
              tone={overdue ? "red" : statusTone(complaint.status)}
            />
          </h2>
          <p className="page-desc">
            Deep Complaint Analysis · {complaint.category} · Submitted {complaint.submittedDate}
          </p>
        </div>

        <div className="page-actions">
          {!complaint.verified ? (
            <button
              type="button"
              className="btn btn-success btn-sm"
              onClick={() =>
                onUpdateComplaint(
                  complaint.id,
                  {
                    verified: true,
                    status: complaint.status === "Pending" ? "Verified" : complaint.status,
                  },
                  "Complaint details verified by Grievance Agent."
                )
              }
            >
              <ShieldCheck size={15} /> Verify Complaint
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                onUpdateComplaint(
                  complaint.id,
                  { verified: false },
                  "Verification flag cleared for re-check."
                )
              }
            >
              <CheckCircle2 size={15} style={{ color: "var(--pm-success)" }} /> Verified
            </button>
          )}

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onForwardAssign(complaint.id)}
          >
            <UserCheck size={15} /> Forward for Assignment
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onForwardTransfer(complaint.id)}
          >
            <Send size={15} /> Department Transfer
          </button>
        </div>
      </div>

      {slaWarn && (
        <div className="notice-banner danger" style={{ marginBottom: 16 }}>
          <Clock size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <strong>{slaWarningHours}-Hour SLA Warning:</strong> This Critical complaint has been open for{" "}
            <span className="mono">{hoursOpen(complaint)}h</span> (exceeds {slaWarningHours}h target warning threshold). Escalate or dispatch immediately.
          </div>
        </div>
      )}

      {duplicates.length > 0 && (
        <div className="notice-banner warn" style={{ marginBottom: 16 }}>
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <strong>Potential Duplicate Complaint Detected:</strong>{" "}
            Matches {duplicates.map((d) => `${d.id} (${d.regNumber}${d.transformerId ? ` · ${d.transformerId}` : ""})`).join(", ")}.
          </div>
        </div>
      )}

      <div className="two-col-asymmetric">
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {/* Dual-Confirmation Closure Panel */}
          <section className="glass-card">
            <div className="card-header" style={{ marginBottom: 10 }}>
              <div>
                <h3 className="card-title">Closure Confirmation (Both Required for Resolved)</h3>
                <p className="card-subtitle">
                  Complaint displays <strong>Resolved</strong> only when the Field Worker marks <strong>Work done</strong> and the Consumer confirms <strong>Solved</strong>. Clicking <strong>Not fixed</strong> reopens the complaint.
                </p>
              </div>
              <StatusText
                label={bothConfirmed ? "Resolved (Both Confirmed)" : "Open / Pending Closure"}
                tone={bothConfirmed ? "green" : complaint.consumerConfirmed === "not_fixed" ? "red" : "yellow"}
              />
            </div>

            <div className="closure-box">
              <div className="closure-parties">
                <div className="closure-party">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontWeight: 700, fontSize: 13 }}>Field Worker Action</span>
                    <StatusText
                      label={complaint.workerConfirmed ? "Work done" : "Pending"}
                      tone={complaint.workerConfirmed ? "green" : "yellow"}
                    />
                  </div>
                  <p style={{ fontSize: 12, color: "var(--pm-border)" }}>
                    {assignedEmployee ? assignedEmployee.name : "No employee assigned yet"}
                  </p>
                  <button
                    type="button"
                    className="btn btn-success btn-sm"
                    disabled={complaint.workerConfirmed && complaint.status === "Resolved"}
                    onClick={() => onWorkerConfirmDone(complaint.id)}
                  >
                    <CheckCircle2 size={14} /> Work done
                  </button>
                </div>

                <div className="closure-party">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontWeight: 700, fontSize: 13 }}>Consumer Confirmation</span>
                    <StatusText
                      label={
                        complaint.consumerConfirmed === "solved"
                          ? "Solved"
                          : complaint.consumerConfirmed === "not_fixed"
                          ? "Not fixed"
                          : "Pending"
                      }
                      tone={
                        complaint.consumerConfirmed === "solved"
                          ? "green"
                          : complaint.consumerConfirmed === "not_fixed"
                          ? "red"
                          : "yellow"
                      }
                    />
                  </div>
                  <p style={{ fontSize: 12, color: "var(--pm-border)" }}>{complaint.consumerName}</p>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn btn-success btn-sm"
                      onClick={() => onConsumerConfirmSolved(complaint.id)}
                    >
                      <CheckCircle2 size={14} /> Solved
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => onConsumerConfirmNotFixed(complaint.id)}
                    >
                      <XCircle size={14} /> Not fixed
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Complete Metadata */}
          <section className="glass-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Complete Complaint Information</h3>
                <p className="card-subtitle">All records below are clearly labelled DEMO DATA</p>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <select
                  className="select"
                  aria-label="Update priority"
                  value={complaint.priority}
                  disabled={isTxFailure}
                  title={isTxFailure ? "Transformer Failure complaints must remain Critical" : undefined}
                  onChange={(e) =>
                    onUpdateComplaint(
                      complaint.id,
                      { priority: e.target.value },
                      `Priority changed from ${complaint.priority} to ${e.target.value}.`
                    )
                  }
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>Priority: {p}</option>
                  ))}
                </select>
                <select
                  className="select"
                  aria-label="Update status"
                  value={complaint.status}
                  onChange={(e) => handleStatusSelect(e.target.value)}
                >
                  {COMPLAINT_STATUSES.map((s) => (
                    <option key={s} value={s}>Status: {s}</option>
                  ))}
                </select>
              </div>
            </div>

            {isTxFailure && (
              <div className="notice-banner danger" style={{ marginBottom: 12 }}>
                <span>Transformer Failure complaints are locked to <strong>Critical</strong> priority.</span>
              </div>
            )}

            <div className="detail-meta-grid">
              <div>
                <div className="detail-item-label">Consumer Name</div>
                <div className="detail-item-value">{complaint.consumerName}</div>
              </div>
              <div>
                <div className="detail-item-label">Registration Number</div>
                <div className="detail-item-value mono">{complaint.regNumber}</div>
              </div>
              <div>
                <div className="detail-item-label">Contact Number</div>
                <div className="detail-item-value mono">{complaint.contact}</div>
              </div>
              <div>
                <div className="detail-item-label">Complaint Category</div>
                <div className="detail-item-value">{complaint.category}</div>
              </div>
              <div>
                <div className="detail-item-label">Division</div>
                <div className="detail-item-value">{division?.name || complaint.divisionId}</div>
              </div>
              <div>
                <div className="detail-item-label">Subdivision</div>
                <div className="detail-item-value">{complaint.subdivision}</div>
              </div>
              <div>
                <div className="detail-item-label">Location &amp; Area</div>
                <div className="detail-item-value">{complaint.location}</div>
              </div>
              <div>
                <div className="detail-item-label">Assigned Employee</div>
                <div className="detail-item-value">
                  {assignedEmployee
                    ? `${assignedEmployee.name} (${assignedEmployee.id})`
                    : "Unassigned"}
                </div>
              </div>
              <div>
                <div className="detail-item-label">Target Deadline</div>
                <div className="detail-item-value mono" style={{ color: overdue ? "var(--pm-danger)" : undefined }}>
                  {complaint.deadline || "Not set"}{overdue ? " · Overdue" : ""}
                </div>
              </div>
              {complaint.transformerId && (
                <>
                  <div>
                    <div className="detail-item-label">Transformer ID</div>
                    <div className="detail-item-value mono">{complaint.transformerId}</div>
                  </div>
                  <div>
                    <div className="detail-item-label">Transformer Issue Type</div>
                    <div className="detail-item-value">{complaint.transformerIssueType || complaint.category}</div>
                  </div>
                </>
              )}
              <div>
                <div className="detail-item-label">Odisha Demo Coordinates</div>
                <div className="detail-item-value mono">
                  {complaint.coords && typeof complaint.coords.lat === "number"
                    ? `${complaint.coords.lat.toFixed(4)}°N, ${complaint.coords.lng.toFixed(4)}°E (Demo)`
                    : "Not tagged"}
                </div>
              </div>
            </div>

            <div>
              <div className="detail-item-label" style={{ marginBottom: 6 }}>Detailed Description</div>
              <p style={{ fontSize: 13.5, color: "var(--pm-text)", lineHeight: 1.6 }}>{complaint.description}</p>
            </div>
          </section>

          {/* Internal Remarks */}
          <section className="glass-card">
            <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <MessageSquarePlus size={16} style={{ color: "var(--pm-info)" }} />
              Internal Agent Remarks
            </h3>
            <p className="card-subtitle" style={{ marginBottom: 12 }}>
              Record triage decisions, verification observations, or escalation notes.
            </p>
            <form onSubmit={submitRemark} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <textarea
                className="textarea"
                placeholder="Write internal remark..."
                value={remarkText}
                onChange={(e) => setRemarkText(e.target.value)}
              />
              <div>
                <button type="submit" className="btn btn-primary btn-sm">Add Internal Remark</button>
              </div>
            </form>
            <div className="notes-list">
              {(complaint.remarks || []).length === 0 ? (
                <div style={{ fontSize: 12.5, color: "var(--pm-muted)" }}>No internal remarks recorded yet.</div>
              ) : (
                complaint.remarks.map((r) => (
                  <div className="note-item" key={r.id}>
                    <div className="note-item-head">
                      <span>{r.author}</span>
                      <span className="mono">{r.date}</span>
                    </div>
                    <div className="note-item-body">{r.text}</div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Inspection Notes */}
          <section className="glass-card">
            <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <ClipboardPlus size={16} style={{ color: "var(--pm-success)" }} />
              Field Inspection Notes
            </h3>
            <p className="card-subtitle" style={{ marginBottom: 12 }}>
              Log ground-level inspection findings and repair observations.
            </p>
            <form onSubmit={submitNote} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <input
                type="text"
                className="input"
                placeholder="Inspector / Employee name"
                value={noteAuthor}
                onChange={(e) => setNoteAuthor(e.target.value)}
              />
              <textarea
                className="textarea"
                placeholder="Record physical inspection note, readings, or parts needed..."
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
              />
              <div>
                <button type="submit" className="btn btn-secondary btn-sm">Save Inspection Note</button>
              </div>
            </form>
            <div className="notes-list">
              {(complaint.inspectionNotes || []).length === 0 ? (
                <div style={{ fontSize: 12.5, color: "var(--pm-muted)" }}>No field inspection notes added yet.</div>
              ) : (
                complaint.inspectionNotes.map((n) => (
                  <div className="note-item" key={n.id}>
                    <div className="note-item-head">
                      <span>{n.author}</span>
                      <span className="mono">{n.date}</span>
                    </div>
                    <div className="note-item-body">{n.text}</div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Complaint History Sidebar */}
        <section className="glass-card" style={{ alignSelf: "start" }}>
          <h3 className="card-title">Complaint History</h3>
          <p className="card-subtitle" style={{ marginBottom: 16 }}>
            Chronological log of updates, assignments &amp; closure confirmations
          </p>
          <div className="timeline">
            {[...(complaint.history || [])].reverse().map((entry, idx, arr) => (
              <div className="timeline-item" key={`${entry.date}-${idx}`}>
                <div className="timeline-dot-col">
                  <span className="timeline-dot" />
                  {idx < arr.length - 1 && <span className="timeline-line" />}
                </div>
                <div className="timeline-body">
                  <div className="timeline-title">{entry.action}</div>
                  <div className="timeline-meta mono">{entry.date}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
