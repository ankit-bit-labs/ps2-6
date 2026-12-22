import React, { useEffect, useState } from "react";
import { Send, Inbox, CheckCircle2, FileText, Download } from "lucide-react";
import { StatusText } from "../../components/ps6/GrievanceSharedUI.jsx";
import { DEPARTMENTS, PRIORITIES, TRANSFER_STATUSES } from "../../services/grievanceSeedData.js";
import { downloadCSV, downloadExcel, priorityTone, statusTone, todayISO } from "../../utils/grievanceStorage.js";

const TRANSFER_TYPES = [
  "Forward Verified Complaint",
  "Urgent Complaint Alert",
  "Transformer Failure Report",
  "Division-Wise Summary",
  "Employee Work Update",
];

export function TransfersPage({
  transfers,
  instructions,
  complaints,
  initialComplaintId,
  onCreateTransfer,
  onUpdateTransferStatus,
  onAcknowledgeInstruction,
}) {
  const [complaintId, setComplaintId] = useState(initialComplaintId || complaints[0]?.id || "ALL-DIV");
  const [transferType, setTransferType] = useState(TRANSFER_TYPES[0]);
  const [toDept, setToDept] = useState(DEPARTMENTS[0]);
  const [priority, setPriority] = useState("High");
  const [attachedReport, setAttachedReport] = useState("");
  const [message, setMessage] = useState("");
  const [initialStatus, setInitialStatus] = useState("Sent");
  const [statusFilter, setStatusFilter] = useState("All");

  useEffect(() => {
    if (initialComplaintId) {
      setComplaintId(initialComplaintId);
      const comp = complaints.find((c) => c.id === initialComplaintId);
      if (comp) {
        setPriority(comp.priority);
        setTransferType(
          comp.transformerId ? "Transformer Failure Report" : "Forward Verified Complaint"
        );
        setAttachedReport(`${comp.id}_Report_Demo.pdf`);
      }
    }
  }, [initialComplaintId, complaints]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!message.trim()) return;
    onCreateTransfer({
      complaintId: complaintId || "ALL-DIV",
      transferType,
      fromDept: "Grievance Agent Desk",
      toDept,
      priority,
      attachedReport: attachedReport.trim() || `${transferType.replace(/\s+/g, "_")}_Demo.pdf`,
      message: message.trim(),
      status: initialStatus,
    });
    setMessage("");
    setAttachedReport("");
  };

  const filteredTransfers = transfers.filter(
    (t) => statusFilter === "All" || t.status === statusFilter
  );

  const exportHeaders = [
    "Transfer ID",
    "Complaint ID",
    "Type",
    "From",
    "To Department",
    "Date & Time",
    "Priority",
    "Attached Report",
    "Status",
  ];
  const exportRows = () =>
    filteredTransfers.map((t) => [
      t.id,
      t.complaintId,
      t.transferType,
      t.fromDept,
      t.toDept,
      t.dateTime,
      t.priority,
      t.attachedReport,
      t.status,
    ]);

  return (
    <div className="page-enter">
      <div className="page-header">
        <div>
          <h2 className="page-title">Network &amp; Department Transfer</h2>
          <p className="page-desc">
            Forward verified complaints, transformer failure reports, and receive higher-authority instructions.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => downloadCSV(`PowerMonitor_Transfers_${todayISO()}`, exportHeaders, exportRows())}
          >
            <Download size={14} /> CSV
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              downloadExcel(`PowerMonitor_Transfers_${todayISO()}`, "Department Transfers", exportHeaders, exportRows())
            }
          >
            <Download size={14} /> Excel
          </button>
        </div>
      </div>

      <div className="two-col-asymmetric">
        {/* Create New Transfer Form */}
        <section className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Send size={16} style={{ color: "var(--pm-info)" }} />
                Compose Department Transfer
              </h3>
              <p className="card-subtitle">All transfers are logged locally for this frontend demo</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 13 }}>
            <div className="form-grid">
              <div className="field-group">
                <label className="field-label">Transfer Type</label>
                <select className="select" value={transferType} onChange={(e) => setTransferType(e.target.value)}>
                  {TRANSFER_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label">Complaint ID / Reference</label>
                <select className="select" value={complaintId} onChange={(e) => setComplaintId(e.target.value)}>
                  <option value="ALL-DIV">ALL-DIV (Division Summary)</option>
                  {complaints.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.id} · {c.category}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label">Receiving Department</label>
                <select className="select" value={toDept} onChange={(e) => setToDept(e.target.value)}>
                  {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label">Priority</label>
                <select className="select" value={priority} onChange={(e) => setPriority(e.target.value)}>
                  {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label">Attached Report Filename</label>
                <input
                  className="input mono"
                  value={attachedReport}
                  onChange={(e) => setAttachedReport(e.target.value)}
                  placeholder="e.g. TX_Summary_Report.pdf"
                />
              </div>
              <div className="field-group">
                <label className="field-label">Initial Transfer Status</label>
                <select className="select" value={initialStatus} onChange={(e) => setInitialStatus(e.target.value)}>
                  <option value="Draft">Draft</option>
                  <option value="Ready to Send">Ready to Send</option>
                  <option value="Sent">Sent</option>
                </select>
              </div>
              <div className="field-group span-2">
                <label className="field-label">Summary Message / Remarks *</label>
                <textarea
                  className="textarea"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Summarize fault impact, employee updates, or required departmental action..."
                  required
                />
              </div>
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button type="submit" className="btn btn-primary">
                <Send size={15} /> Create &amp; Forward Transfer
              </button>
            </div>
          </form>
        </section>

        {/* Department Instructions Inbox */}
        <section className="glass-card" style={{ alignSelf: "start" }}>
          <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <Inbox size={16} style={{ color: "var(--pm-info)" }} />
            Department Instructions
          </h3>
          <p className="card-subtitle" style={{ marginBottom: 14 }}>
            Incoming directives from higher authorities (DEMO DATA)
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {instructions.map((ins) => (
              <div className="note-item" key={ins.id}>
                <div className="note-item-head">
                  <span style={{ fontWeight: 600, color: "var(--pm-text-soft)" }}>{ins.fromDept}</span>
                  <StatusText label={ins.priority} tone={priorityTone(ins.priority)} />
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--pm-on-solid)", marginBottom: 4 }}>
                  {ins.subject}
                </div>
                <div className="note-item-body" style={{ marginBottom: 10 }}>{ins.body}</div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span className="mono" style={{ fontSize: 11, color: "var(--pm-muted)" }}>{ins.id} · {ins.date}</span>
                  {ins.acknowledged ? (
                    <StatusText label="Acknowledged" tone="green" />
                  ) : (
                    <button
                      type="button"
                      className="btn btn-success btn-sm"
                      onClick={() => onAcknowledgeInstruction(ins.id)}
                    >
                      <CheckCircle2 size={13} /> Acknowledge
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Transfer History */}
      <section className="glass-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Transfer History &amp; Tracking</h3>
            <p className="card-subtitle">Update transfer status across Draft, Ready to Send, Sent, Received, and Acknowledged</p>
          </div>
          <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter transfers by status">
            <option value="All">All Statuses</option>
            {TRANSFER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Transfer ID</th>
                <th>Complaint ID</th>
                <th>From → To Department</th>
                <th>Date &amp; Time</th>
                <th>Priority</th>
                <th>Attached Report</th>
                <th>Transfer Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredTransfers.map((t) => (
                <tr key={t.id}>
                  <td className="mono cell-primary">{t.id}</td>
                  <td className="mono">{t.complaintId}</td>
                  <td>
                    <div className="cell-primary">{t.toDept}</div>
                    <div className="cell-sub">{t.fromDept} · {t.transferType}</div>
                  </td>
                  <td className="mono">{t.dateTime}</td>
                  <td><StatusText label={t.priority} tone={priorityTone(t.priority)} /></td>
                  <td>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
                      <FileText size={13} style={{ color: "var(--pm-info)" }} />
                      <span className="mono">{t.attachedReport}</span>
                    </span>
                  </td>
                  <td>
                    <select
                      className="select"
                      style={{ padding: "5px 8px", fontSize: 12 }}
                      aria-label={`Transfer status for ${t.id}`}
                      value={t.status}
                      onChange={(e) => onUpdateTransferStatus(t.id, e.target.value)}
                    >
                      {TRANSFER_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <div style={{ marginTop: 4 }}>
                      <StatusText label={t.status} tone={statusTone(t.status)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
