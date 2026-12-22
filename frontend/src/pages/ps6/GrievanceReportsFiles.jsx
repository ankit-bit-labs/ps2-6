import React, { useMemo, useRef, useState } from "react";
import {
  Download,
  Upload,
  Send,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  BarChart3,
  Paperclip,
} from "lucide-react";
import { GroupedBarChart, DonutChart, StatusText } from "../../components/ps6/GrievanceSharedUI.jsx";
import { COMPLAINT_CATEGORIES, DEPARTMENTS } from "../../services/grievanceSeedData.js";
import {
  closureSummaryText,
  computeGridSummary,
  downloadCSV,
  downloadExcel,
  formatFileSize,
  formatINR,
  isTransformerComplaint,
  statusTone,
  todayISO,
} from "../../utils/grievanceStorage.js";

const MAX_DEMO_FILE_BYTES = 1.2 * 1024 * 1024; // safe localStorage cap

export function ReportsFilesPage({
  complaints,
  divisions,
  employees,
  assignments,
  files,
  onSendFile,
  onUpdateFileStatus,
}) {
  const [activeTab, setActiveTab] = useState("reports");

  return (
    <div className="page-enter">
      <div className="page-header">
        <div>
          <h2 className="page-title">Reports &amp; File Management</h2>
          <p className="page-desc">
            Analytical grievance reports, Excel/CSV exports, and document transfer to the electricity department.
          </p>
        </div>
        <div className="tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "reports"}
            className={`tab-btn ${activeTab === "reports" ? "active" : ""}`}
            onClick={() => setActiveTab("reports")}
          >
            <BarChart3 size={13} style={{ display: "inline", marginRight: 6, verticalAlign: "-2px" }} />
            Analytics &amp; Excel Reports
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "files"}
            className={`tab-btn ${activeTab === "files" ? "active" : ""}`}
            onClick={() => setActiveTab("files")}
          >
            <Paperclip size={13} style={{ display: "inline", marginRight: 6, verticalAlign: "-2px" }} />
            File Transfer to Department
          </button>
        </div>
      </div>

      {activeTab === "reports" ? (
        <AnalyticsReportsTab
          complaints={complaints}
          divisions={divisions}
          employees={employees}
          assignments={assignments}
        />
      ) : (
        <FileTransferTab
          complaints={complaints}
          files={files}
          onSendFile={onSendFile}
          onUpdateFileStatus={onUpdateFileStatus}
        />
      )}
    </div>
  );
}

function AnalyticsReportsTab({ complaints, divisions, employees, assignments }) {
  const gridSummary = useMemo(() => computeGridSummary(divisions), [divisions]);

  const analytics = useMemo(() => {
    const total = complaints.length;
    const resolved = complaints.filter((c) => c.status === "Resolved");
    const pending = total - resolved.length;
    const tx = complaints.filter(isTransformerComplaint).length;
    const assigned = complaints.filter((c) => c.assignedEmployeeId).length;
    const avgResHours = resolved.length
      ? Math.round(
          resolved.reduce((sum, c) => sum + (Number(c.resolutionHours) || 12), 0) / resolved.length
        )
      : 0;

    const categoryCounts = COMPLAINT_CATEGORIES.map((cat) => ({
      label: cat,
      count: complaints.filter((c) => c.category === cat).length,
    })).sort((a, b) => b.count - a.count);

    const maxCat = Math.max(1, ...categoryCounts.map((c) => c.count));

    const divBars = divisions.map((d) => {
      const list = complaints.filter((c) => c.divisionId === d.id);
      return {
        id: d.id,
        label: d.name,
        shortLabel: d.shortName,
        total: list.length,
        resolved: list.filter((c) => c.status === "Resolved").length,
        pending: list.filter((c) => c.status !== "Resolved").length,
      };
    });

    const empPerf = [...employees].sort((a, b) => b.completedCount - a.completedCount);

    return {
      total,
      resolvedCount: resolved.length,
      pending,
      tx,
      assigned,
      resolutionRate: total ? Math.round((resolved.length / total) * 100) : 0,
      assignmentRate: total ? Math.round((assigned / total) * 100) : 0,
      avgResHours,
      categoryCounts,
      maxCat,
      divBars,
      empPerf,
    };
  }, [complaints, divisions, employees]);

  const complaintHeaders = [
    "Complaint ID",
    "Consumer Name",
    "Reg Number",
    "Category",
    "Transformer ID",
    "Division",
    "Area",
    "Priority",
    "Status",
    "Closure Confirmation",
    "Submitted",
    "Deadline",
  ];
  const complaintRows = () =>
    complaints.map((c) => [
      c.id,
      c.consumerName,
      c.regNumber,
      c.category,
      c.transformerId || "-",
      divisions.find((d) => d.id === c.divisionId)?.name || c.divisionId,
      c.area,
      c.priority,
      c.status,
      closureSummaryText(c),
      c.submittedDate,
      c.deadline,
    ]);

  const exportComplaintsExcel = () => {
    downloadExcel(`PowerMonitor_Complaints_Report_${todayISO()}`, "Power Monitor Complaints Report", complaintHeaders, complaintRows());
  };

  const exportComplaintsCSV = () => {
    downloadCSV(`PowerMonitor_Complaints_Report_${todayISO()}`, complaintHeaders, complaintRows());
  };

  const exportAssignmentsExcel = () => {
    downloadExcel(
      `PowerMonitor_Employee_Assignments_${todayISO()}`,
      "Employee Assignment Report",
      ["Assignment ID", "Complaint ID", "Employee ID", "Employee Name", "Division", "Assigned Date", "Deadline", "Status", "Instructions"],
      assignments.map((a) => {
        const emp = employees.find((e) => e.id === a.employeeId);
        return [
          a.id,
          a.complaintId,
          a.employeeId,
          emp?.name || "-",
          divisions.find((d) => d.id === a.divisionId)?.name || a.divisionId,
          a.assignedDate,
          a.deadline,
          a.status,
          a.instructions,
        ];
      })
    );
  };

  const exportTransformersCSV = () => {
    const txRows = complaints.filter(isTransformerComplaint);
    downloadCSV(
      `PowerMonitor_Transformer_Report_${todayISO()}`,
      ["Complaint ID", "Transformer ID", "Issue Type", "Division", "Location", "Priority", "Status", "Reported Date"],
      txRows.map((c) => [
        c.id,
        c.transformerId || "-",
        c.transformerIssueType || c.category,
        divisions.find((d) => d.id === c.divisionId)?.name || c.divisionId,
        c.location,
        c.priority,
        c.status,
        c.submittedDate,
      ])
    );
  };

  const exportDivisionsExcel = () => {
    downloadExcel(
      `PowerMonitor_Division_Summary_${todayISO()}`,
      "Odisha Division Summary Report",
      ["Division ID", "Division Name", "Consumption (GWh - Demo)", "Peak Demand (MW - Demo)", "Bill Amount (INR - Demo)", "Total", "Pending", "Resolved", "Transformer Complaints", "Employees"],
      divisions.map((d) => {
        const list = complaints.filter((c) => c.divisionId === d.id);
        return [
          d.id,
          d.name,
          d.demoConsumptionGWh.toFixed(2),
          d.demoPeakDemandMW,
          d.demoBillAmountINR,
          list.length,
          list.filter((c) => c.status !== "Resolved").length,
          list.filter((c) => c.status === "Resolved").length,
          list.filter(isTransformerComplaint).length,
          employees.filter((e) => e.divisionId === d.id).length,
        ];
      })
    );
  };

  return (
    <div>
      {/* Matching Authority Consumption, Demand & Billing Summary */}
      <section className="stats-grid cols-4" style={{ marginBottom: 16 }}>
        <div className="stat-card">
          <span className="stat-label">Authority Consumption (Demo)</span>
          <span className="stat-value" style={{ color: "var(--pm-info)" }}>{gridSummary.totalConsumptionGWh.toFixed(2)} GWh</span>
          <span className="stat-foot">Matches Dashboard &amp; Divisions</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Peak Demand (Demo)</span>
          <span className="stat-value" style={{ color: "var(--pm-warning)" }}>{gridSummary.totalPeakDemandMW} MW</span>
          <span className="stat-foot">Combined across 5 divisions</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Total Bill Amount (Demo)</span>
          <span className="stat-value" style={{ color: "var(--pm-success)" }}>{formatINR(gridSummary.totalBillAmountINR)}</span>
          <span className="stat-foot">Simulated billing figure</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Resolution Rate</span>
          <span className="stat-value" style={{ color: "var(--pm-success)" }}>{analytics.resolutionRate}%</span>
          <span className="stat-foot">{analytics.resolvedCount} of {analytics.total} both-confirmed</span>
        </div>
      </section>

      {/* Downloadable Excel/CSV Reports Bar */}
      <section className="glass-card" style={{ marginBottom: 20 }}>
        <div className="card-header" style={{ marginBottom: 12 }}>
          <div>
            <h3 className="card-title">Downloadable Reports (Excel &amp; CSV)</h3>
            <p className="card-subtitle">Generates live spreadsheets from current localStorage DEMO DATA (not real model predictions)</p>
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={exportComplaintsExcel}>
            <Download size={14} /> Complaints (.xls)
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={exportComplaintsCSV}>
            <Download size={14} /> Complaints (.csv)
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={exportAssignmentsExcel}>
            <Download size={14} /> Assignments (.xls)
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={exportDivisionsExcel}>
            <Download size={14} /> Division Summary (.xls)
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={exportTransformersCSV}>
            <Download size={14} /> Transformers (.csv)
          </button>
        </div>
      </section>

      {/* Charts */}
      <div className="two-col">
        <section className="glass-card">
          <h3 className="card-title" style={{ marginBottom: 4 }}>Complaints by Division</h3>
          <p className="card-subtitle" style={{ marginBottom: 14 }}>Total vs resolved vs active backlog</p>
          <GroupedBarChart
            data={analytics.divBars}
            height={240}
            series={[
              { key: "total", label: "Total", color: "var(--pm-surface-active)" },
              { key: "resolved", label: "Resolved", color: "var(--pm-success)" },
              { key: "pending", label: "Pending", color: "var(--pm-warning)" },
            ]}
          />
        </section>

        <section className="glass-card">
          <h3 className="card-title" style={{ marginBottom: 4 }}>Status Distribution</h3>
          <p className="card-subtitle" style={{ marginBottom: 14 }}>Live snapshot of current portal workload</p>
          <DonutChart
            centerValue={analytics.total}
            centerLabel="Complaints"
            segments={[
              { label: "Resolved", value: analytics.resolvedCount, color: "var(--pm-success)" },
              { label: "Pending / Open", value: analytics.pending, color: "var(--pm-info)" },
            ]}
          />
          <div className="chart-legend" style={{ justifyContent: "center" }}>
            <span className="chart-legend-item">
              <span className="chart-swatch" style={{ background: "var(--pm-success)" }} />
              Resolved ({analytics.resolvedCount})
            </span>
            <span className="chart-legend-item">
              <span className="chart-swatch" style={{ background: "var(--pm-info)" }} />
              Pending / Active ({analytics.pending})
            </span>
          </div>
        </section>
      </div>

      {/* Category Breakdown */}
      <section className="glass-card" style={{ marginBottom: 20 }}>
        <h3 className="card-title" style={{ marginBottom: 4 }}>Complaints by Category</h3>
        <p className="card-subtitle" style={{ marginBottom: 16 }}>Volume distribution across all 10 electricity fault categories</p>
        <div className="hbar-list">
          {analytics.categoryCounts.map((item) => (
            <div className="hbar-row" key={item.label}>
              <span className="hbar-label">{item.label}</span>
              <div className="progress-track">
                <div
                  className="progress-fill blue"
                  style={{ width: `${Math.round((item.count / analytics.maxCat) * 100)}%` }}
                />
              </div>
              <span className="hbar-value">{item.count}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Employee Performance Table */}
      <section className="glass-card">
        <h3 className="card-title" style={{ marginBottom: 4 }}>Employee Performance Summary</h3>
        <p className="card-subtitle" style={{ marginBottom: 14 }}>Ranked by completed work count</p>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee ID</th>
                <th>Name</th>
                <th>Division</th>
                <th className="num-right">Completed</th>
                <th className="num-right">Pending</th>
                <th className="num-right">Assigned Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {analytics.empPerf.map((emp) => (
                <tr key={emp.id}>
                  <td className="mono cell-primary">{emp.id}</td>
                  <td className="cell-primary">{emp.name}</td>
                  <td>{divisions.find((d) => d.id === emp.divisionId)?.shortName || emp.divisionId}</td>
                  <td className="num-right mono" style={{ color: "var(--pm-success)" }}>{emp.completedCount}</td>
                  <td className="num-right mono">{emp.pendingCount}</td>
                  <td className="num-right mono">{emp.assignedCount}</td>
                  <td><StatusText label={emp.availability} tone={emp.availability === "Available" ? "green" : emp.availability === "Inactive" ? "red" : "yellow"} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function FileTransferTab({ complaints, files, onSendFile, onUpdateFileStatus }) {
  const inputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [complaintId, setComplaintId] = useState(complaints[0]?.id || "DIV-SUMMARY");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState("");

  const handleFilePick = (file) => {
    if (!file) return;
    setError("");
    if (file.size > MAX_DEMO_FILE_BYTES) {
      setSelectedFile({
        name: file.name,
        size: file.size,
        type: file.type || "application/octet-stream",
        dataUrl: null,
        oversizeWarning: true,
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSelectedFile({
        name: file.name,
        size: file.size,
        type: file.type || "application/octet-stream",
        dataUrl: typeof reader.result === "string" ? reader.result : null,
        oversizeWarning: false,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setError("Please upload a file first.");
      return;
    }
    if (!subject.trim()) {
      setError("Please enter a subject for the department transfer.");
      return;
    }
    setError("");
    onSendFile({
      fileName: selectedFile.name,
      fileSize: selectedFile.size,
      fileType: selectedFile.type,
      dataUrl: selectedFile.dataUrl,
      department,
      complaintId,
      subject: subject.trim(),
      message: message.trim() || "Attached report forwarded from Grievance Agent Portal.",
    });
    setSelectedFile(null);
    setSubject("");
    setMessage("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const downloadStoredFile = (record) => {
    if (record.dataUrl) {
      const a = document.createElement("a");
      a.href = record.dataUrl;
      a.download = record.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }
    // Demo placeholder text download for pre-seeded sample metadata records
    const blob = new Blob(
      [
        `POWER MONITOR – DEMO FILE RECORD\nFile: ${record.fileName}\nDepartment: ${record.department}\nComplaint: ${record.complaintId}\nSubject: ${record.subject}\nMessage: ${record.message}\n`,
      ],
      { type: "text/plain" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${record.fileName}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="notice-banner warn">
        <span>
          <strong>Demo Storage Notice:</strong> Uploaded files and metadata are stored locally in your browser (localStorage). Cross-device transfer to an external electricity department server requires backend integration.
        </span>
      </div>

      <section className="glass-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Upload &amp; Send Document to Department</h3>
            <p className="card-subtitle">
              Supports complaint reports, transformer inspections, photos, PDFs, Excel sheets, and completion docs.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div
            className={`dropzone ${dragOver ? "dragover" : ""}`}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFilePick(e.dataTransfer.files?.[0]);
            }}
          >
            <Upload size={26} style={{ color: "var(--pm-info)" }} />
            <div style={{ fontSize: 14, fontWeight: 600, color: "var(--pm-on-solid)" }}>
              Click to select a file or drag &amp; drop here
            </div>
            <div style={{ fontSize: 12, color: "var(--pm-border)" }}>
              PDF, XLSX, XLS, CSV, JPG, PNG, TXT (files under 1.2 MB persist full binary locally)
            </div>
            <input
              ref={inputRef}
              type="file"
              style={{ display: "none" }}
              onChange={(e) => handleFilePick(e.target.files?.[0])}
            />
          </div>

          {selectedFile && (
            <div className="file-preview-box">
              {selectedFile.dataUrl && selectedFile.type.startsWith("image/") ? (
                <img src={selectedFile.dataUrl} alt={selectedFile.name} className="file-thumb" />
              ) : (
                <div className="stat-icon" style={{ width: 48, height: 48 }}>
                  {selectedFile.type.startsWith("image/") ? <ImageIcon size={22} /> : <FileText size={22} />}
                </div>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="cell-primary" style={{ wordBreak: "break-word" }}>{selectedFile.name}</div>
                <div className="cell-sub mono">
                  {formatFileSize(selectedFile.size)} · {selectedFile.type}
                </div>
                {selectedFile.oversizeWarning && (
                  <div style={{ fontSize: 11.5, color: "var(--pm-warning)", marginTop: 4 }}>
                    Large file: only metadata will be persisted in browser demo storage.
                  </div>
                )}
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setSelectedFile(null);
                  if (inputRef.current) inputRef.current.value = "";
                }}
              >
                Remove
              </button>
            </div>
          )}

          <div className="form-grid">
            <div className="field-group">
              <label className="field-label">Receiving Department</label>
              <select className="select" value={department} onChange={(e) => setDepartment(e.target.value)}>
                {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div className="field-group">
              <label className="field-label">Attach Complaint ID</label>
              <select className="select" value={complaintId} onChange={(e) => setComplaintId(e.target.value)}>
                <option value="DIV-SUMMARY">DIV-SUMMARY (General Report)</option>
                {complaints.map((c) => <option key={c.id} value={c.id}>{c.id} · {c.category}</option>)}
              </select>
            </div>
            <div className="field-group span-2">
              <label className="field-label">Subject *</label>
              <input
                className="input"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Transformer Inspection Photos & Failure Report"
              />
            </div>
            <div className="field-group span-2">
              <label className="field-label">Message</label>
              <textarea
                className="textarea"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Add context, observations, or action requested from the department..."
              />
            </div>
          </div>

          {error && <div className="notice-banner danger">{error}</div>}

          <div>
            <button type="submit" className="btn btn-primary">
              <Send size={15} /> SEND TO DEPARTMENT
            </button>
          </div>
        </form>
      </section>

      {/* Uploaded File Transfer History */}
      <section className="glass-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Document Transfer History</h3>
            <p className="card-subtitle">Download transferred files and track departmental acknowledgement</p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>File ID</th>
                <th>Document &amp; Subject</th>
                <th>Department</th>
                <th>Complaint ID</th>
                <th>Size</th>
                <th>Uploaded</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {files.map((f) => (
                <tr key={f.id}>
                  <td className="mono cell-primary">{f.id}</td>
                  <td>
                    <div className="cell-primary">{f.fileName}</div>
                    <div className="cell-sub">{f.subject}</div>
                  </td>
                  <td>{f.department}</td>
                  <td className="mono">{f.complaintId}</td>
                  <td className="mono">{formatFileSize(f.fileSize)}</td>
                  <td className="mono">{f.uploadedAt}</td>
                  <td>
                    <StatusText label={f.status} tone={statusTone(f.status)} />
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => downloadStoredFile(f)}
                      >
                        <Download size={13} /> Download
                      </button>
                      {f.status !== "Acknowledged" && (
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          onClick={() => onUpdateFileStatus(f.id, "Acknowledged")}
                        >
                          <CheckCircle2 size={13} /> Ack
                        </button>
                      )}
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
