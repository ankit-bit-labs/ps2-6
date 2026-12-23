const STORAGE_KEY = "power_monitor_portal_state_v2";

export function loadPortalState(fallbackState) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallbackState;
    const parsed = JSON.parse(raw);
    return {
      ...fallbackState,
      ...parsed,
      settings: {
        ...fallbackState.settings,
        ...(parsed.settings || {}),
      },
    };
  } catch (err) {
    console.warn("Could not load state from localStorage:", err);
    return fallbackState;
  }
}

export function savePortalState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch (err) {
    console.warn("Could not save state to localStorage:", err);
    return { ok: false, error: "Browser storage limit reached. Try smaller file attachments." };
  }
}

export function clearPortalState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function nowStamp() {
  const d = new Date();
  const date = d.toISOString().slice(0, 10);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${date} ${hh}:${mm}`;
}

export function isOverdue(complaint) {
  if (!complaint || complaint.status === "Resolved") return false;
  if (!complaint.deadline) return false;
  return complaint.deadline < todayISO();
}

export function isTransformerComplaint(complaint) {
  if (!complaint) return false;
  return (
    complaint.category === "Transformer Failure" ||
    complaint.category === "Transformer Overheating" ||
    Boolean(complaint.transformerId)
  );
}

export function isTransformerFailure(complaint) {
  if (!complaint) return false;
  return (
    complaint.category === "Transformer Failure" ||
    complaint.transformerIssueType === "Transformer Failure"
  );
}

export function isSlaWarning(complaint, warningHours = 4) {
  if (!complaint || complaint.status === "Resolved") return false;
  if (complaint.priority !== "Critical") return false;
  if (!complaint.submittedAt) return false;
  const elapsedHours = (Date.now() - new Date(complaint.submittedAt).getTime()) / 3600000;
  return elapsedHours >= warningHours;
}

export function hoursOpen(complaint) {
  if (!complaint || !complaint.submittedAt) return 0;
  return Math.max(
    0,
    Math.round(((Date.now() - new Date(complaint.submittedAt).getTime()) / 3600000) * 10) / 10
  );
}

// Single source of truth so consumption (GWh), peak demand (MW), and bill amounts (INR)
// match identically across Dashboard, Divisions, Reports, and exports.
export function computeGridSummary(divisions = []) {
  const totalConsumptionGWh = divisions.reduce(
    (sum, d) => sum + (Number(d.demoConsumptionGWh) || 0),
    0
  );
  const totalPeakDemandMW = divisions.reduce(
    (sum, d) => sum + (Number(d.demoPeakDemandMW) || 0),
    0
  );
  const totalBillAmountINR = divisions.reduce(
    (sum, d) => sum + (Number(d.demoBillAmountINR) || 0),
    0
  );
  const avgTransformerLoadPct = divisions.length
    ? Math.round(
        divisions.reduce((sum, d) => sum + (Number(d.demoTransformerLoadPct) || 0), 0) /
          divisions.length
      )
    : 0;
  return {
    totalConsumptionGWh: Number(totalConsumptionGWh.toFixed(2)),
    totalPeakDemandMW,
    totalBillAmountINR,
    avgTransformerLoadPct,
  };
}

export function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

export function closureSummaryText(complaint) {
  const workerText = complaint?.workerConfirmed ? "Work done" : "Pending";
  const consumerText =
    complaint?.consumerConfirmed === "solved"
      ? "Solved"
      : complaint?.consumerConfirmed === "not_fixed"
      ? "Not fixed"
      : "Pending";
  return `Worker: ${workerText} · Consumer: ${consumerText}`;
}

export function findPotentialDuplicates(complaint, allComplaints) {
  if (!complaint) return [];
  return allComplaints.filter((other) => {
    if (other.id === complaint.id) return false;
    const sameReg =
      complaint.regNumber &&
      other.regNumber &&
      complaint.regNumber.toLowerCase() === other.regNumber.toLowerCase();
    const sameTx =
      complaint.transformerId &&
      other.transformerId &&
      complaint.transformerId.toLowerCase() === other.transformerId.toLowerCase();
    const sameAreaAndCat =
      complaint.area &&
      other.area &&
      complaint.category === other.category &&
      complaint.area.toLowerCase() === other.area.toLowerCase();
    return sameReg || sameTx || sameAreaAndCat;
  });
}

export function nextId(prefix, existingItems, pad = 3) {
  let maxNum = 0;
  existingItems.forEach((item) => {
    const match = String(item.id || "").match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  });
  return `${prefix}${String(maxNum + 1).padStart(pad, "0")}`;
}

export function formatFileSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function priorityTone(priority) {
  if (priority === "Critical") return "red";
  if (priority === "High") return "yellow";
  return "green";
}

export function statusTone(status) {
  if (status === "Resolved" || status === "Acknowledged" || status === "Completed") return "green";
  if (status === "Pending" || status === "Draft" || status === "Awaiting Confirmation") return "yellow";
  if (status === "Overdue" || status === "Inactive" || status === "Reopened") return "red";
  return "blue";
}

export function availabilityTone(status) {
  if (status === "Available") return "green";
  if (status === "Working" || status === "Assigned") return "yellow";
  return "red";
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCSV(filename, headers, rows) {
  const csvLines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ];
  const blob = new Blob(["\uFEFF" + csvLines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  triggerDownload(blob, filename.endsWith(".csv") ? filename : `${filename}.csv`);
}

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function downloadExcel(filename, sheetTitle, headers, rows) {
  const thead = `<tr>${headers
    .map(
      (h) =>
        `<th style="background:var(--pm-input-bg);color:var(--pm-on-solid);font-weight:bold;padding:8px;border:1px solid var(--pm-text-soft);">${escapeHtml(
          h
        )}</th>`
    )
    .join("")}</tr>`;
  const tbody = rows
    .map(
      (row) =>
        `<tr>${row
          .map(
            (cell) =>
              `<td style="padding:6px 8px;border:1px solid var(--pm-text-soft);">${escapeHtml(cell)}</td>`
          )
          .join("")}</tr>`
    )
    .join("");
  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office"
          xmlns:x="urn:schemas-microsoft-com:office:excel"
          xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="UTF-8" />
        <title>${escapeHtml(sheetTitle)}</title>
      </head>
      <body>
        <h3>${escapeHtml(sheetTitle)} (DEMO DATA)</h3>
        <table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:12px;">
          <thead>${thead}</thead>
          <tbody>${tbody}</tbody>
        </table>
      </body>
    </html>
  `;
  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
  triggerDownload(blob, filename.endsWith(".xls") ? filename : `${filename}.xls`);
}

export function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  triggerDownload(blob, filename);
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
