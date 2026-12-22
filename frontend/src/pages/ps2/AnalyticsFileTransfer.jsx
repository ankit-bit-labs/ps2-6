import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Upload,
  Send,
  Download,
  Eye,
  FileSpreadsheet,
  Search,
  Trash2,
} from "lucide-react";
import {
  DEPARTMENTS,
  REPORT_CATEGORIES,
  TRANSFER_STATUSES,
} from "../../services/analyticsDemoData.js";
import { downloadTextFile, getStatusCssClass } from "../../utils/analyticsUtils.js";
import { DataNotice, Modal } from "../../components/ps2/AnalyticsUI.jsx";

export function FileTransfer({
  transfers,
  profile,
  onAddTransfer,
  onUpdateTransferStatus,
  onDeleteTransfer,
  initialSearch = "",
  onNotify,
}) {
  const fileInputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [historySearch, setHistorySearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState("All");
  const [previewRecord, setPreviewRecord] = useState(null);

  const [form, setForm] = useState({
    fileName: "",
    category: REPORT_CATEGORIES[0],
    sendingDept: profile.department || DEPARTMENTS[0],
    receivingDept: DEPARTMENTS[4],
    subject: "",
    description: "",
    attachmentSize: "0 KB",
    fileType: "text/csv",
    previewText: "",
  });

  useEffect(() => {
    if (initialSearch) setHistorySearch(initialSearch);
  }, [initialSearch]);

  const handleFileObject = (file) => {
    if (!file) return;
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    const readableSize = sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(2)} MB` : `${sizeKb} KB`;

    const applyMeta = (previewText) => {
      setForm((prev) => ({
        ...prev,
        fileName: file.name,
        attachmentSize: readableSize,
        fileType: file.type || "application/octet-stream",
        subject: prev.subject || `Report Transfer: ${file.name.replace(/\.[^/.]+$/, "")}`,
        previewText,
      }));
      onNotify(`Attached "${file.name}" (${readableSize}).`, "success");
    };

    if (
      file.name.toLowerCase().endsWith(".csv") ||
      file.name.toLowerCase().endsWith(".txt") ||
      file.type.startsWith("text/")
    ) {
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result || "").slice(0, 1400);
        applyMeta(text);
      };
      reader.readAsText(file);
    } else {
      applyMeta(
        `Binary attachment preview unavailable in browser demo.\nFile: ${file.name}\nSize: ${readableSize}\nType: ${file.type || "Document"}`
      );
    }
  };

  const buildTimestamp = () => {
    const d = new Date();
    return `${d.toISOString().slice(0, 10)} ${d.toTimeString().slice(0, 5)}`;
  };

  const submitTransfer = (status) => {
    if (!form.fileName.trim() || !form.subject.trim()) {
      onNotify("Please provide a file name (or upload a file) and report subject.", "warning");
      return;
    }

    const nextNum = 107 + transfers.length;
    const newRecord = {
      id: `RPT-2026-${nextNum}`,
      fileName: form.fileName.trim(),
      category: form.category,
      sendingDept: form.sendingDept,
      receivingDept: form.receivingDept,
      subject: form.subject.trim(),
      description: form.description.trim() || "No additional description provided.",
      attachmentSize: form.attachmentSize !== "0 KB" ? form.attachmentSize : "24 KB (summary)",
      fileType: form.fileType,
      status,
      createdAt: buildTimestamp(),
      previewText:
        form.previewText ||
        `Report ID: RPT-2026-${nextNum}\nCategory: ${form.category}\nFrom: ${form.sendingDept}\nTo: ${form.receivingDept}\nSubject: ${form.subject}\n\n${form.description}`,
    };

    onAddTransfer(newRecord);
    onNotify(
      status === "Sent"
        ? `Report ${newRecord.id} queued as "Sent" in local demo history.`
        : `Report ${newRecord.id} saved as "${status}".`,
      "success"
    );

    setForm((prev) => ({
      ...prev,
      fileName: "",
      subject: "",
      description: "",
      attachmentSize: "0 KB",
      previewText: "",
    }));
  };

  const handleDownload = (record) => {
    const content =
      record.previewText ||
      `Report ID,${record.id}\nFile Name,${record.fileName}\nCategory,${record.category}\nSending Dept,${record.sendingDept}\nReceiving Dept,${record.receivingDept}\nSubject,${record.subject}\nStatus,${record.status}\nDate,${record.createdAt}`;
    const ext = record.fileName.includes(".") ? record.fileName : `${record.fileName}.txt`;
    downloadTextFile(ext, content, "text/plain;charset=utf-8;");
    onNotify(`Downloaded "${ext}".`, "success");
  };

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return transfers.filter((t) => {
      if (statusFilter !== "All" && t.status !== statusFilter) return false;
      if (
        q &&
        !t.id.toLowerCase().includes(q) &&
        !t.fileName.toLowerCase().includes(q) &&
        !t.subject.toLowerCase().includes(q) &&
        !t.receivingDept.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [transfers, historySearch, statusFilter]);

  return (
    <div className="stack page-enter" style={{ gap: 20 }}>
      <DataNotice variant="warn">
        <strong>Simulated Local Transfer:</strong> In this frontend demo, file transfer records are
        persisted in browser <code>localStorage</code>. Actual department-to-department network
        transmission requires connecting a secure backend API.
      </DataNotice>

      <section className="grid grid-dashboard-charts">
        {/* Transfer Form */}
        <div className="glass-card stack">
          <div>
            <h2 className="card-title">Prepare &amp; Transfer Department Report</h2>
            <p className="card-subtitle">
              Upload Excel, CSV, PDF, or analytical summary files for Higher Authority or operational wings.
            </p>
          </div>

          <div
            className={`dropzone ${dragging ? "dragging" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFileObject(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click();
            }}
          >
            <Upload size={26} style={{ color: "var(--accent-cyan)" }} />
            <span className="dropzone-title">
              {form.fileName
                ? `Attached: ${form.fileName} (${form.attachmentSize})`
                : "Click or drag & drop report file here"}
            </span>
            <span className="dropzone-sub">
              Accepts .xlsx, .xls, .csv, .pdf, .txt (consumption, transformer, abnormal, or meter reports)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,.pdf,.txt"
              style={{ display: "none" }}
              onChange={(e) => handleFileObject(e.target.files?.[0])}
            />
          </div>

          <div className="grid grid-cols-2">
            <div className="field">
              <label className="field-label" htmlFor="ft-name">File Name</label>
              <input
                id="ft-name"
                type="text"
                className="input"
                placeholder="e.g. peak_demand_week51.csv"
                value={form.fileName}
                onChange={(e) => setForm((p) => ({ ...p, fileName: e.target.value }))}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="ft-cat">Report Category</label>
              <select
                id="ft-cat"
                className="select"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              >
                {REPORT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="ft-from">Sending Department</label>
              <select
                id="ft-from"
                className="select"
                value={form.sendingDept}
                onChange={(e) => setForm((p) => ({ ...p, sendingDept: e.target.value }))}
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="ft-to">Receiving Department</label>
              <select
                id="ft-to"
                className="select"
                value={form.receivingDept}
                onChange={(e) => setForm((p) => ({ ...p, receivingDept: e.target.value }))}
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="field field-full">
            <label className="field-label" htmlFor="ft-subj">Subject</label>
            <input
              id="ft-subj"
              type="text"
              className="input"
              placeholder="Concise summary of findings or request..."
              value={form.subject}
              onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
            />
          </div>

          <div className="field field-full">
            <label className="field-label" htmlFor="ft-desc">Description / Analyst Notes</label>
            <textarea
              id="ft-desc"
              className="textarea"
              placeholder="Add observations, affected divisions, transformer IDs, or recommended actions..."
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </div>

          <div className="flex-between" style={{ paddingTop: 6 }}>
            <div className="flex-row">
              <button type="button" className="btn" onClick={() => submitTransfer("Draft")}>
                Save Draft
              </button>
              <button type="button" className="btn" onClick={() => submitTransfer("Uploaded")}>
                Mark Uploaded
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() =>
                  setPreviewRecord({
                    id: "PREVIEW",
                    ...form,
                    status: "Draft",
                    createdAt: buildTimestamp(),
                  })
                }
              >
                <Eye size={15} />
                Preview
              </button>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-prominent"
              onClick={() => submitTransfer("Sent")}
            >
              <Send size={16} />
              SEND REPORT TO DEPARTMENT
            </button>
          </div>
        </div>

        {/* Status Overview */}
        <div className="glass-card stack">
          <h3 className="card-title">Transfer Status Summary</h3>
          <p className="card-subtitle">Live counts across your local transfer log.</p>
          <div className="stack" style={{ gap: 10, marginTop: 4 }}>
            {TRANSFER_STATUSES.map((st) => {
              const cnt = transfers.filter((t) => t.status === st).length;
              return (
                <button
                  key={st}
                  type="button"
                  className="checkbox-row"
                  style={{
                    borderColor:
                      statusFilter === st ? "color-mix(in srgb, var(--pm-info) 45%, transparent)" : undefined,
                  }}
                  onClick={() => setStatusFilter(statusFilter === st ? "All" : st)}
                >
                  <span className={`status-text ${getStatusCssClass(st)}`}>{st}</span>
                  <span className="tabular" style={{ fontWeight: 600, fontSize: 15 }}>
                    {cnt}
                  </span>
                </button>
              );
            })}
          </div>
          <div
            style={{
              marginTop: "auto",
              paddingTop: 14,
              borderTop: "1px solid var(--border-subtle)",
              fontSize: 12.5,
              color: "var(--text-muted)",
              lineHeight: 1.55,
            }}
          >
            <strong style={{ color: "var(--text-primary)" }}>Backend Integration Ready:</strong>{" "}
            This workflow uses <code>apiAdapter.js</code> so attaching a multipart upload endpoint
            (<code>/api/reports/transfers</code>) later requires zero UI changes.
          </div>
        </div>
      </section>

      {/* Transfer History */}
      <section className="glass-card glass-card-flush">
        <div className="flex-between" style={{ padding: "18px 20px 12px" }}>
          <div>
            <h3 className="card-title">Transfer History</h3>
            <p className="card-subtitle">{filteredHistory.length} report record(s) found</p>
          </div>
          <div className="flex-row">
            <div className="search-box" style={{ minWidth: 220 }}>
              <Search size={15} className="search-icon" />
              <input
                type="text"
                className="input search-input"
                placeholder="Search report ID, file, dept..."
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
              />
            </div>
            <select
              className="select"
              style={{ width: "auto", minWidth: 140 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              {TRANSFER_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Report ID</th>
                <th>File &amp; Category</th>
                <th>Subject</th>
                <th>Receiving Department</th>
                <th>Date / Time</th>
                <th>Status</th>
                <th className="num">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredHistory.map((r) => (
                <tr key={r.id}>
                  <td className="row-primary tabular">{r.id}</td>
                  <td>
                    <div className="flex-row" style={{ gap: 6, flexWrap: "nowrap" }}>
                      <FileSpreadsheet size={15} style={{ color: "var(--accent-cyan)", flexShrink: 0 }} />
                      <span style={{ color: "var(--text-primary)", fontWeight: 500 }}>
                        {r.fileName}
                      </span>
                    </div>
                    <div className="row-secondary">
                      {r.category} · {r.attachmentSize}
                    </div>
                  </td>
                  <td style={{ maxWidth: 240 }}>{r.subject}</td>
                  <td>{r.receivingDept}</td>
                  <td className="tabular" style={{ fontSize: 12, whiteSpace: "nowrap" }}>
                    {r.createdAt}
                  </td>
                  <td>
                    <select
                      className={`select ${getStatusCssClass(r.status)}`}
                      style={{ minWidth: 136, minHeight: 32, padding: "4px 8px", fontSize: 12 }}
                      value={r.status}
                      onChange={(e) => {
                        onUpdateTransferStatus(r.id, e.target.value);
                        onNotify(`${r.id} marked as "${e.target.value}".`, "success");
                      }}
                    >
                      {TRANSFER_STATUSES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </td>
                  <td className="num">
                    <div className="flex-row" style={{ justifyContent: "flex-end", gap: 6, flexWrap: "nowrap" }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => setPreviewRecord(r)}
                        aria-label={`Preview ${r.id}`}
                        title="Preview"
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => handleDownload(r)}
                        aria-label={`Download ${r.id}`}
                        title="Download"
                      >
                        <Download size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => {
                          onDeleteTransfer(r.id);
                          onNotify(`Removed ${r.id} from local history.`, "info");
                        }}
                        aria-label={`Delete ${r.id}`}
                        title="Delete"
                      >
                        <Trash2 size={14} style={{ color: "var(--pm-danger)" }} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filteredHistory.length && (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: 28, color: "var(--text-muted)" }}>
                    No transfer records match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Preview Modal */}
      {previewRecord && (
        <Modal
          title={previewRecord.fileName || "Report Preview"}
          subtitle={`${previewRecord.id} · ${previewRecord.category} · Status: ${previewRecord.status}`}
          onClose={() => setPreviewRecord(null)}
          footer={
            <>
              <button
                type="button"
                className="btn"
                onClick={() => handleDownload(previewRecord)}
              >
                <Download size={14} />
                Download File
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setPreviewRecord(null)}
              >
                Close
              </button>
            </>
          }
        >
          <div className="detail-kv" style={{ marginBottom: 14 }}>
            <div className="kv-item">
              <span className="kv-label">Sending Department</span>
              <span className="kv-value">{previewRecord.sendingDept}</span>
            </div>
            <div className="kv-item">
              <span className="kv-label">Receiving Department</span>
              <span className="kv-value">{previewRecord.receivingDept}</span>
            </div>
            <div className="kv-item">
              <span className="kv-label">Subject</span>
              <span className="kv-value">{previewRecord.subject || "(No subject yet)"}</span>
            </div>
            <div className="kv-item">
              <span className="kv-label">Timestamp</span>
              <span className="kv-value tabular">{previewRecord.createdAt}</span>
            </div>
          </div>
          <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 14 }}>
            {previewRecord.description}
          </p>
          <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 6 }}>
            File Content Preview
          </div>
          <pre
            className="tabular"
            style={{
              background: "color-mix(in srgb, var(--pm-bg) 85%, transparent)",
              border: "1px solid var(--border-subtle)",
              borderRadius: 10,
              padding: 14,
              fontSize: 12,
              overflowX: "auto",
              whiteSpace: "pre-wrap",
              color: "var(--pm-text)",
              margin: 0,
            }}
          >
            {previewRecord.previewText || "No content preview available."}
          </pre>
        </Modal>
      )}
    </div>
  );
}
