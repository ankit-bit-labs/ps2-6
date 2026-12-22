import { useState, useMemo } from 'react';
import { IconDownload, IconFileSpreadsheet, IconCheckCircle } from '../../components/admin/Icons.jsx';
import { exportComplaintsToExcel, exportComplaintsToCSV } from '../../utils/authority/excelExport.js';
import { evaluateDeadlineInfo, formatDateTime } from '../../utils/authority/calculations.js';

export function ReportsExportView({
  complaints,
  divisions,
  slaConfig,
  currentUser,
  exportHistory,
  onRecordExport,
}) {
  const [preset, setPreset] = useState('ALL');
  const [divisionId, setDivisionId] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const filtered = useMemo(() => {
    return complaints.filter((cmp) => {
      if (divisionId !== 'ALL' && cmp.divisionId !== divisionId) return false;

      if (preset === 'RESOLVED' && cmp.status !== 'Resolved') return false;
      if (preset === 'UNDER_REVIEW' && cmp.status !== 'Under Review') return false;
      if (preset === 'PENDING' && cmp.status === 'Resolved') return false;
      if (
        preset === 'MAY_EXCEED' &&
        (cmp.status === 'Resolved' || !evaluateDeadlineInfo(cmp, slaConfig).mayExceedTarget)
      ) {
        return false;
      }

      const subTime = new Date(cmp.submissionDate).getTime();
      if (dateFrom) {
        const fromMs = new Date(`${dateFrom}T00:00:00`).getTime();
        if (subTime < fromMs) return false;
      }
      if (dateTo) {
        const toMs = new Date(`${dateTo}T23:59:59`).getTime();
        if (subTime > toMs) return false;
      }
      return true;
    });
  }, [complaints, preset, divisionId, dateFrom, dateTo, slaConfig]);

  const runExcelExport = (list, label, prefix) => {
    const result = exportComplaintsToExcel({
      complaints: list,
      slaConfig,
      filterLabel: `${label} (Aliases Only)`,
      filePrefix: prefix,
      exportedBy: currentUser.fullName,
    });
    onRecordExport({
      id: `EXP-${Math.floor(100 + Math.random() * 900)}`,
      timestamp: result.timestamp,
      fileName: result.fileName,
      filterLabel: `${label} (.xlsx, Aliases Only)`,
      rowCount: result.rowCount,
      exportedBy: currentUser.fullName,
    });
  };

  const runCsvExport = (list, label, prefix) => {
    const result = exportComplaintsToCSV({
      complaints: list,
      slaConfig,
      filePrefix: prefix,
    });
    onRecordExport({
      id: `EXP-${Math.floor(100 + Math.random() * 900)}`,
      timestamp: result.timestamp,
      fileName: result.fileName,
      filterLabel: `${label} (.csv, Aliases Only)`,
      rowCount: result.rowCount,
      exportedBy: currentUser.fullName,
    });
  };

  const presetLabel = () => {
    const base =
      preset === 'RESOLVED'
        ? 'Resolved Complaints'
        : preset === 'UNDER_REVIEW'
        ? 'Under Review Complaints'
        : preset === 'PENDING'
        ? 'Active / Pending Complaints'
        : preset === 'MAY_EXCEED'
        ? 'May Exceed Target Time'
        : 'All Complaints';
    const divName = divisionId === 'ALL' ? '' : ` (${divisions.find((d) => d.id === divisionId)?.code || divisionId})`;
    return `${base}${divName}`;
  };

  const allResolved = complaints.filter((c) => c.status === 'Resolved');
  const allReview = complaints.filter((c) => c.status === 'Under Review');
  const allMayExceed = complaints.filter(
    (c) => c.status !== 'Resolved' && evaluateDeadlineInfo(c, slaConfig).mayExceedTarget
  );

  return (
    <div className="animate-view">
      <div className="page-header">
        <div>
          <h1>Reports &amp; Export (Aliases Only)</h1>
          <p>
            Download formatted <span className="mono">.xlsx</span> Excel or <span className="mono">.csv</span> files containing meter aliases only — zero phone numbers or emails.
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={filtered.length === 0}
            onClick={() => runCsvExport(filtered, presetLabel(), `power_monitor_${preset.toLowerCase()}`)}
          >
            <IconDownload size={15} />
            Export CSV
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={filtered.length === 0}
            onClick={() => runExcelExport(filtered, presetLabel(), `power_monitor_${preset.toLowerCase()}`)}
          >
            <IconFileSpreadsheet size={15} />
            Export Excel (.xlsx)
          </button>
        </div>
      </div>

      {/* Quick One-Click Excel Downloads */}
      <section className="kpi-grid-4">
        <button
          type="button"
          className="kpi-card tone-blue"
          style={{ textAlign: 'left', width: '100%' }}
          onClick={() => runExcelExport(complaints, 'All Complaints', 'complaints_all')}
        >
          <div className="kpi-top">
            <span className="kpi-label">All Complaints</span>
            <span className="kpi-icon-box"><IconFileSpreadsheet size={16} /></span>
          </div>
          <div className="kpi-value">{complaints.length}</div>
          <div className="kpi-meta"><span className="trend-neutral">Click for .xlsx</span></div>
        </button>

        <button
          type="button"
          className="kpi-card tone-green"
          style={{ textAlign: 'left', width: '100%' }}
          onClick={() => runExcelExport(allResolved, 'Resolved Complaints', 'complaints_resolved')}
        >
          <div className="kpi-top">
            <span className="kpi-label">Resolved (Both Confirmed)</span>
            <span className="kpi-icon-box"><IconCheckCircle size={16} /></span>
          </div>
          <div className="kpi-value">{allResolved.length}</div>
          <div className="kpi-meta"><span className="trend-up">Click for .xlsx</span></div>
        </button>

        <button
          type="button"
          className="kpi-card tone-yellow"
          style={{ textAlign: 'left', width: '100%' }}
          onClick={() => runExcelExport(allReview, 'Under Review', 'complaints_under_review')}
        >
          <div className="kpi-top">
            <span className="kpi-label">Under Review</span>
            <span className="kpi-icon-box"><IconDownload size={16} /></span>
          </div>
          <div className="kpi-value">{allReview.length}</div>
          <div className="kpi-meta"><span className="trend-warn">Click for .xlsx</span></div>
        </button>

        <button
          type="button"
          className="kpi-card tone-red"
          style={{ textAlign: 'left', width: '100%' }}
          onClick={() => runExcelExport(allMayExceed, 'May Exceed Target Time', 'complaints_may_exceed')}
        >
          <div className="kpi-top">
            <span className="kpi-label">May Exceed Target (rule)</span>
            <span className="kpi-icon-box"><IconDownload size={16} /></span>
          </div>
          <div className="kpi-value">{allMayExceed.length}</div>
          <div className="kpi-meta"><span className="trend-down">Click for .xlsx</span></div>
        </button>
      </section>

      {/* Custom Filter Builder */}
      <section className="glass-card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Custom Report Filter</h2>
            <p className="card-subtitle">Filter by status, division, and submission date before exporting</p>
          </div>
          <span className="mono" style={{ fontSize: 13, color: 'var(--accent-blue)', fontWeight: 600 }}>
            {filtered.length} matching row{filtered.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="form-grid-4">
          <div className="form-field">
            <label className="form-label" htmlFor="exp-preset">Status Category</label>
            <select id="exp-preset" className="select" value={preset} onChange={(e) => setPreset(e.target.value)}>
              <option value="ALL">All Complaints</option>
              <option value="RESOLVED">Resolved (Both Confirmed)</option>
              <option value="PENDING">Active / Pending</option>
              <option value="UNDER_REVIEW">Under Review</option>
              <option value="MAY_EXCEED">May exceed target time (rule)</option>
            </select>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="exp-div">Division</label>
            <select id="exp-div" className="select" value={divisionId} onChange={(e) => setDivisionId(e.target.value)}>
              <option value="ALL">All Divisions</option>
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="exp-from">From Date</label>
            <input id="exp-from" type="date" className="input mono" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="exp-to">To Date</label>
            <input id="exp-to" type="date" className="input mono" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setPreset('ALL');
              setDivisionId('ALL');
              setDateFrom('');
              setDateTo('');
            }}
          >
            Reset Report Filters
          </button>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={filtered.length === 0}
              onClick={() => runCsvExport(filtered, presetLabel(), `complaints_${preset.toLowerCase()}`)}
            >
              Download CSV ({filtered.length})
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={filtered.length === 0}
              onClick={() => runExcelExport(filtered, presetLabel(), `complaints_${preset.toLowerCase()}`)}
            >
              <IconDownload size={16} />
              Download Excel ({filtered.length})
            </button>
          </div>
        </div>
      </section>

      {/* Preview Table (Aliases Only — no Mobile Number!) */}
      <section className="glass-card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Export Column Preview (Aliases Only)</h2>
            <p className="card-subtitle">
              Previewing {Math.min(filtered.length, 8)} of {filtered.length} rows — no personal names, phones, or emails included
            </p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table wide">
            <thead>
              <tr>
                <th>#</th>
                <th>Complaint ID</th>
                <th>Meter Alias</th>
                <th>Reg No.</th>
                <th>Division</th>
                <th>Transformer</th>
                <th>Predicted Type</th>
                <th>Source</th>
                <th>Priority</th>
                <th>Target Check (rule)</th>
                <th>Field / Consumer</th>
                <th>Status</th>
                <th>Assigned Officer</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan="13">
                    <div className="empty-state" style={{ padding: 24 }}>
                      <p>No complaint records match the selected filters.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.slice(0, 8).map((cmp, idx) => {
                  const info = evaluateDeadlineInfo(cmp, slaConfig);
                  return (
                    <tr key={cmp.id}>
                      <td className="mono">{idx + 1}</td>
                      <td className="mono">{cmp.id}</td>
                      <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{cmp.consumerAlias}</td>
                      <td className="mono">{cmp.registrationNo}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{cmp.divisionName}</td>
                      <td className="mono">{cmp.transformerId}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{cmp.prediction?.predictedType || cmp.uiCategory}</td>
                      <td className="mono">{cmp.prediction?.source || 'mock'}</td>
                      <td>{cmp.priority}</td>
                      <td>{info.mayExceedTarget ? 'may exceed target time' : info.label}</td>
                      <td>{cmp.fieldWorkerConfirmed ? 'Yes' : 'No'} / {cmp.consumerConfirmed ? 'Yes' : 'No'}</td>
                      <td>{cmp.status}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{cmp.assignedOfficer}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Export History Log */}
      <section className="glass-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Recent Exports</h2>
            <p className="card-subtitle">Saved locally in browser storage</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>File Name</th>
                <th>Filter Preset</th>
                <th className="num">Rows</th>
                <th>Exported By</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {exportHistory.map((item) => (
                <tr key={item.id}>
                  <td className="mono" style={{ color: 'var(--accent-blue)' }}>{item.fileName}</td>
                  <td>{item.filterLabel}</td>
                  <td className="num mono">{item.rowCount}</td>
                  <td>{item.exportedBy}</td>
                  <td>{formatDateTime(item.timestamp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
