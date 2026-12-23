import { useState, useMemo } from 'react';
import {
  IconSearch,
  IconPlus,
  IconCheckCircle,
  IconClock,
  IconAlertTriangle,
  IconClipboard,
  IconClose,
  IconEye,
  IconDownload,
} from '../../components/admin/Icons.jsx';
import { SourceBadge } from '../../components/admin/SourceBadge.jsx';
import { COMPLAINT_STATUSES } from '../../services/authorityDemoData.js';
import {
  calculateSummaryStats,
  evaluateDeadlineInfo,
  formatDate,
} from '../../utils/authority/calculations.js';
import {
  exportComplaintsToCSV,
  exportComplaintsToExcel,
} from '../../utils/authority/excelExport.js';

export function ComplaintManagementView({
  complaints,
  consumers,
  divisions,
  slaConfig,
  permissions,
  currentUser,
  onSelectComplaint,
  onSelectConsumerById,
  onNavigateSubmit,
  onFieldWorkDone,
  onUpdateSlaConfig,
  onRecordExport,
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [divisionFilter, setDivisionFilter] = useState('ALL');
  const [targetFilter, setTargetFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('priorityScore');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [showSlaModal, setShowSlaModal] = useState(false);
  const [slaDraft, setSlaDraft] = useState(slaConfig);

  const stats = useMemo(
    () => calculateSummaryStats(consumers, complaints, divisions, slaConfig),
    [consumers, complaints, divisions, slaConfig]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints
      .filter((c) => {
        if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
        if (divisionFilter !== 'ALL' && c.divisionId !== divisionFilter) return false;
        if (targetFilter === 'MAY_EXCEED' && !evaluateDeadlineInfo(c, slaConfig).mayExceedTarget) return false;
        if (targetFilter === 'SAFETY' && !c.prediction?.safetyLane) return false;
        if (targetFilter === 'UNDER_REVIEW' && c.status !== 'Under Review') return false;
        if (!q) return true;
        return (
          c.id.toLowerCase().includes(q) ||
          c.consumerAlias.toLowerCase().includes(q) ||
          c.registrationNo.toLowerCase().includes(q) ||
          c.divisionName.toLowerCase().includes(q) ||
          c.uiCategory.toLowerCase().includes(q) ||
          c.assignedOfficer.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let va = a[sortBy];
        let vb = b[sortBy];
        if (sortBy === 'submissionDate') {
          va = new Date(va).getTime();
          vb = new Date(vb).getTime();
        } else if (typeof va === 'number' || typeof vb === 'number') {
          va = Number(va) || 0;
          vb = Number(vb) || 0;
        } else {
          va = String(va || '').toLowerCase();
          vb = String(vb || '').toLowerCase();
        }
        if (va < vb) return sortDir === 'asc' ? -1 : 1;
        if (va > vb) return sortDir === 'asc' ? 1 : -1;
        return 0;
      });
  }, [complaints, search, statusFilter, divisionFilter, targetFilter, sortBy, sortDir, slaConfig]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (field) => {
    if (sortBy === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(field);
      setSortDir('desc');
    }
  };

  const sortIndicator = (col) => (sortBy === col ? (sortDir === 'asc' ? ' ↑' : ' ↓') : '');

  const handleExportCsv = () => {
    const res = exportComplaintsToCSV({ complaints: filtered, slaConfig });
    onRecordExport({
      id: `EXP-${Math.floor(100 + Math.random() * 900)}`,
      timestamp: res.timestamp,
      fileName: res.fileName,
      filterLabel: 'Complaints Table CSV (Aliases Only)',
      rowCount: res.rowCount,
      exportedBy: currentUser?.fullName || 'Officer (Demo)',
    });
  };

  const handleExportXlsx = () => {
    const res = exportComplaintsToExcel({
      complaints: filtered,
      slaConfig,
      filterLabel: 'Complaints Table Excel (Aliases Only)',
      exportedBy: currentUser?.fullName || 'Officer (Demo)',
    });
    onRecordExport({
      id: `EXP-${Math.floor(100 + Math.random() * 900)}`,
      timestamp: res.timestamp,
      fileName: res.fileName,
      filterLabel: 'Complaints Table Excel (Aliases Only)',
      rowCount: res.rowCount,
      exportedBy: currentUser?.fullName || 'Officer (Demo)',
    });
  };

  const handleSaveSla = (e) => {
    e.preventDefault();
    onUpdateSlaConfig({
      approachingHours: Number(slaDraft.approachingHours) || 4,
      assumed: true,
      Critical: Number(slaDraft.Critical) || 2,
      High: Number(slaDraft.High) || 6,
      Medium: Number(slaDraft.Medium) || 16,
      Low: Number(slaDraft.Low) || 36,
    });
    setShowSlaModal(false);
  };

  return (
    <div className="animate-view">
      <div className="page-header">
        <div>
          <h1>Complaint Management (Agent &amp; Officer View)</h1>
          <p>
            Predicted types, Safety-lane alerts, outage clusters, overrides with required reason, and dual-confirmation closure.
          </p>
        </div>
        <div className="header-actions">
          {permissions.exportReports && (
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCsv}>
                <IconDownload size={14} />
                Export CSV
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportXlsx}>
                <IconDownload size={14} />
                Export Excel
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setSlaDraft(slaConfig);
              setShowSlaModal(true);
            }}
          >
            SLA Settings ({slaConfig.approachingHours}h assumed)
          </button>
          {permissions.submitComplaints && (
            <button type="button" className="btn btn-primary btn-sm" onClick={onNavigateSubmit}>
              <IconPlus size={15} />
              Consumer Form
            </button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <section className="kpi-grid-6">
        <div className="kpi-card tone-blue">
          <div className="kpi-top"><span className="kpi-label">Total Complaints</span><span className="kpi-icon-box"><IconClipboard size={16} /></span></div>
          <div className="kpi-value">{stats.totalComplaints}</div>
        </div>
        <div className="kpi-card tone-green">
          <div className="kpi-top"><span className="kpi-label">Resolved (Both Confirmed)</span><span className="kpi-icon-box"><IconCheckCircle size={16} /></span></div>
          <div className="kpi-value">{stats.resolved}</div>
        </div>
        <div className="kpi-card tone-yellow">
          <div className="kpi-top"><span className="kpi-label">Awaiting Confirmation</span><span className="kpi-icon-box"><IconClock size={16} /></span></div>
          <div className="kpi-value">{stats.awaitingConfirmation}</div>
        </div>
        <div className="kpi-card tone-yellow">
          <div className="kpi-top"><span className="kpi-label">Under Review</span><span className="kpi-icon-box"><IconAlertTriangle size={16} /></span></div>
          <div className="kpi-value">{stats.underReview}</div>
        </div>
        <div className="kpi-card tone-red">
          <div className="kpi-top"><span className="kpi-label">May Exceed Target (rule)</span><span className="kpi-icon-box"><IconAlertTriangle size={16} /></span></div>
          <div className="kpi-value">{stats.mayExceedCount}</div>
        </div>
        <div className="kpi-card tone-red">
          <div className="kpi-top"><span className="kpi-label">Safety-lane / Urgent</span><span className="kpi-icon-box"><IconAlertTriangle size={16} /></span></div>
          <div className="kpi-value">{stats.safetyLaneCount}</div>
        </div>
      </section>

      {/* Quick Rule Filter Strip */}
      <div className="glass-card" style={{ marginBottom: 16, padding: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="segmented">
            <button type="button" className={targetFilter === 'ALL' ? 'active' : ''} onClick={() => setTargetFilter('ALL')}>All Cases</button>
            <button type="button" className={targetFilter === 'SAFETY' ? 'active' : ''} onClick={() => setTargetFilter('SAFETY')}>Safety-lane ({stats.safetyLaneCount})</button>
            <button type="button" className={targetFilter === 'MAY_EXCEED' ? 'active' : ''} onClick={() => setTargetFilter('MAY_EXCEED')}>May exceed target time ({stats.mayExceedCount})</button>
            <button type="button" className={targetFilter === 'UNDER_REVIEW' ? 'active' : ''} onClick={() => setTargetFilter('UNDER_REVIEW')}>Under Review ({stats.underReview})</button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-muted)' }}>
            <span>SLA warning: {slaConfig.approachingHours}h (assumed)</span>
            <SourceBadge source="rule" compact />
          </div>
        </div>
      </div>

      {/* Table */}
      <section className="glass-card">
        <div className="toolbar">
          <div className="toolbar-group">
            <div className="toolbar-search">
              <IconSearch size={15} />
              <input
                type="text"
                className="input"
                placeholder="Search ID, Meter alias, category, officer..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <select className="select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="ALL">All Statuses</option>
              {COMPLAINT_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>

            <select className="select" value={divisionFilter} onChange={(e) => { setDivisionFilter(e.target.value); setPage(1); }}>
              <option value="ALL">All Divisions</option>
              {divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{filtered.length} records</span>
        </div>

        <div className="table-wrap">
          <table className="data-table wide">
            <thead>
              <tr>
                <th>ID</th>
                <th>Meter Alias</th>
                <th>Division / Transformer</th>
                <th>Predicted Type &amp; Source</th>
                <th className="sortable" onClick={() => toggleSort('priorityScore')}>Score / Priority{sortIndicator('priorityScore')}</th>
                <th>Expected / Target</th>
                <th>Target Check (rule)</th>
                <th>Assigned Officer</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan="10">
                    <div className="empty-state">
                      <h3>No complaints match filters</h3>
                    </div>
                  </td>
                </tr>
              ) : (
                pageRows.map((cmp) => {
                  const pred = cmp.prediction || {};
                  const info = evaluateDeadlineInfo(cmp, slaConfig);
                  const tone = cmp.status === 'Resolved' ? 'green' : cmp.priority === 'Critical' || pred.safetyLane ? 'red' : 'yellow';
                  return (
                    <tr key={cmp.id} className={info.mayExceedTarget ? 'row-overdue' : ''}>
                      <td>
                        <button type="button" className="cell-link-btn" onClick={() => onSelectComplaint(cmp)}>
                          {cmp.id}
                        </button>
                        <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{formatDate(cmp.submissionDate)}</div>
                      </td>
                      <td>
                        <button type="button" className="cell-link-btn" onClick={() => onSelectConsumerById(cmp.consumerId)}>
                          {cmp.consumerAlias}
                        </button>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div>{cmp.divisionName}</div>
                        <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>{cmp.transformerId}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{pred.predictedType || cmp.uiCategory}</div>
                        <div style={{ display: 'flex', gap: 5, alignItems: 'center', marginTop: 3, flexWrap: 'wrap' }}>
                          <SourceBadge source={pred.source || 'mock'} compact />
                          {pred.safetyLane && (
                            <span style={{ fontSize: 10, color: 'var(--pm-text)', background: 'color-mix(in srgb, var(--pm-danger) 20%, transparent)', border: '1px solid var(--pm-danger)', borderRadius: 4, padding: '1px 5px', fontWeight: 700 }}>
                              Safety-lane
                            </span>
                          )}
                          {pred.clusterCount >= 3 && (
                            <span style={{ fontSize: 10, color: 'var(--pm-accent-2)', background: 'color-mix(in srgb, var(--pm-warning) 16%, transparent)', border: '1px solid var(--status-yellow-border)', borderRadius: 4, padding: '1px 5px' }}>
                              Possible outage cluster ({pred.clusterCount})
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="mono">
                        <strong>{cmp.priorityScore}</strong> ·{' '}
                        <span style={{ color: cmp.priority === 'Critical' ? 'var(--pm-danger)' : cmp.priority === 'High' ? 'var(--pm-warning)' : 'var(--accent-blue)' }}>
                          {cmp.priority}
                        </span>
                      </td>
                      <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                        {cmp.expectedHours}h / {cmp.targetHours}h
                      </td>
                      <td>
                        <span className={`status-text ${info.tone}`}>
                          {info.mayExceedTarget ? 'may exceed target time' : info.label}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{cmp.assignedOfficer}</td>
                      <td>
                        <span className={`status-text ${tone}`}>
                          <span className={`status-square ${tone}`} />
                          {cmp.status}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onSelectComplaint(cmp)}>
                            <IconEye size={13} />
                            Triage
                          </button>
                          {permissions.fieldWorkDone && !cmp.fieldWorkerConfirmed && cmp.status !== 'Resolved' && (
                            <button type="button" className="btn btn-success btn-sm" onClick={() => onFieldWorkDone(cmp.id)}>
                              Work done
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <span>Page {safePage} of {totalPages}</span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-secondary btn-sm" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={safePage >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </div>
      </section>

      {showSlaModal && (
        <div className="modal-backdrop" onClick={() => setShowSlaModal(false)} role="dialog" aria-modal="true">
          <div className="modal-panel narrow" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 style={{ fontSize: 18 }}>SLA Target Settings (assumed)</h2>
                <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>Warning threshold defaults to 4 hours (assumed).</p>
              </div>
              <button type="button" className="btn btn-secondary btn-icon" onClick={() => setShowSlaModal(false)}>
                <IconClose size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveSla}>
              <div className="modal-body">
                <div className="form-grid">
                  <div className="form-field full">
                    <label className="form-label">Approaching Warning Threshold (hours — assumed)</label>
                    <input
                      type="number"
                      min="1"
                      max="72"
                      className="input mono"
                      value={slaDraft.approachingHours}
                      onChange={(e) => setSlaDraft((s) => ({ ...s, approachingHours: e.target.value }))}
                    />
                  </div>
                  {['Critical', 'High', 'Medium', 'Low'].map((pri) => (
                    <div key={pri} className="form-field">
                      <label className="form-label">{pri} Target (hours)</label>
                      <input
                        type="number"
                        min="1"
                        max="240"
                        className="input mono"
                        value={slaDraft[pri]}
                        onChange={(e) => setSlaDraft((s) => ({ ...s, [pri]: e.target.value }))}
                      />
                    </div>
                  ))}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setShowSlaModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
