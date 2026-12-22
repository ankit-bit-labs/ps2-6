import { useState, useMemo } from 'react';
import { IconSearch, IconBuilding, IconUsers, IconCheckCircle, IconDownload } from '../../components/admin/Icons.jsx';
import { BarChart, DualBarChart } from '../../components/admin/Charts.jsx';
import { OFFICER_ROSTER } from '../../services/authorityDemoData.js';
import {
  calculateDivisionStats,
  formatEnergy,
  formatINR,
  evaluateDeadlineInfo,
} from '../../utils/authority/calculations.js';
import { exportDivisionsCSV } from '../../utils/authority/excelExport.js';

export function DivisionManagementView({
  divisions,
  consumers,
  complaints,
  slaConfig,
  permissions,
  currentUser,
  initialSelectedDivisionId,
  onSelectComplaint,
  onSelectConsumer,
  onRecordExport,
}) {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(initialSelectedDivisionId || divisions[0]?.id || '');
  const [compareMode, setCompareMode] = useState(false);

  const divStats = useMemo(
    () => calculateDivisionStats(divisions, consumers, complaints, slaConfig),
    [divisions, consumers, complaints, slaConfig]
  );

  const formatOfficers = (ids = []) => ids.map((id) => OFFICER_ROSTER[id] || id).join(', ');

  const filteredDivisions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return divStats;
    return divStats.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.id.toLowerCase().includes(q) ||
        (d.officers || []).some((id) => (OFFICER_ROSTER[id] || id).toLowerCase().includes(q))
    );
  }, [divStats, search]);

  const selectedDiv = divStats.find((d) => d.id === selectedId) || divStats[0];

  const divComplaints = useMemo(
    () => complaints.filter((c) => c.divisionId === selectedDiv?.id),
    [complaints, selectedDiv]
  );

  const divConsumers = useMemo(
    () => consumers.filter((c) => c.divisionId === selectedDiv?.id),
    [consumers, selectedDiv]
  );

  const divMonthlyTrend = useMemo(() => {
    if (!selectedDiv) return [];
    const base = selectedDiv.totalConsumptionKWh;
    return ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'].map((m, i) => ({
      label: m,
      fullLabel: `${selectedDiv.name} — ${m}`,
      value: Math.round(base * [1.06, 1.1, 1.02, 0.99, 0.97, 1.0][i]),
    }));
  }, [selectedDiv]);

  const dualBarItems = divStats.map((d) => ({
    label: d.code,
    fullLabel: d.name,
    solved: d.solvedComplaints,
    pending: d.pendingComplaints,
  }));

  const handleExportCsv = () => {
    const res = exportDivisionsCSV(divStats, 'power_monitor_divisions_pilot');
    onRecordExport({
      id: `EXP-${Math.floor(100 + Math.random() * 900)}`,
      timestamp: res.timestamp,
      fileName: res.fileName,
      filterLabel: 'Divisions Performance CSV',
      rowCount: res.rowCount,
      exportedBy: currentUser?.fullName || 'Authority User (Demo)',
    });
  };

  return (
    <div className="animate-view">
      <div className="page-header">
        <div>
          <h1>Division Management (5 Pilot Divisions)</h1>
          <p>Odisha pilot divisions totalling 1,091 smart meters and ~46.6 MWh/day. Names marked (Demo).</p>
        </div>
        <div className="header-actions">
          {permissions?.exportReports && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCsv}>
              <IconDownload size={14} />
              Export CSV
            </button>
          )}
          <button
            type="button"
            className={`btn btn-sm ${compareMode ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setCompareMode((v) => !v)}
          >
            {compareMode ? 'Exit Compare Mode' : 'Compare Divisions'}
          </button>
        </div>
      </div>

      {/* Searchable Divisions Table */}
      <section className="glass-card" style={{ marginBottom: 18 }}>
        <div className="toolbar">
          <div>
            <h2 className="card-title">All Electricity Divisions ({filteredDivisions.length})</h2>
            <p className="card-subtitle">Click any division row to load its dedicated dashboard below</p>
          </div>
          <div className="toolbar-search">
            <IconSearch size={15} />
            <input
              type="text"
              className="input"
              placeholder="Search division ID, name, or officer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Division ID</th>
                <th>Division Name</th>
                <th className="num">Smart Meters</th>
                <th className="num">Daily Energy</th>
                <th className="num">Resolved / Open</th>
                <th className="num">Illustrative Mo. ₹</th>
                <th>Assigned Officers (Demo)</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredDivisions.length === 0 ? (
                <tr>
                  <td colSpan="8">
                    <div className="empty-state" style={{ padding: 24 }}>
                      <p>No divisions match &ldquo;{search}&rdquo;.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredDivisions.map((d) => (
                  <tr
                    key={d.id}
                    style={{
                      background: d.id === selectedDiv?.id ? 'color-mix(in srgb, var(--pm-info) 9%, transparent)' : undefined,
                      cursor: 'pointer',
                    }}
                    onClick={() => setSelectedId(d.id)}
                  >
                    <td className="mono" style={{ color: 'var(--accent-blue)' }}>{d.id}</td>
                    <td style={{ fontWeight: 600 }}>{d.name}</td>
                    <td className="num mono">{d.meterCount}</td>
                    <td className="num mono">{formatEnergy(d.dailyEnergyKWh)}</td>
                    <td className="num mono">
                      <span style={{ color: 'var(--pm-success)' }}>{d.solvedComplaints}</span>
                      <span style={{ color: 'var(--text-muted)' }}> / </span>
                      <span style={{ color: d.pendingComplaints > 0 ? 'var(--pm-warning)' : 'var(--text-muted)' }}>
                        {d.pendingComplaints}
                      </span>
                    </td>
                    <td className="num mono">{formatINR(d.illustrativeMonthlyBillINR)}</td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{formatOfficers(d.officers)}</td>
                    <td>
                      <button
                        type="button"
                        className={`btn btn-sm ${d.id === selectedDiv?.id ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(d.id);
                        }}
                      >
                        {d.id === selectedDiv?.id ? 'Viewing' : 'Select'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {compareMode ? (
        <section className="grid-2">
          <div className="glass-card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Resolved vs Pending Complaints</h2>
                <p className="card-subtitle">Green = Resolved · Yellow = Active / Under Review</p>
              </div>
            </div>
            <DualBarChart items={dualBarItems} height={260} />
          </div>

          <div className="glass-card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Division Efficiency Leaderboard</h2>
                <p className="card-subtitle">Resolution rate and pilot energy share</p>
              </div>
            </div>
            <div className="alert-list">
              {[...divStats]
                .sort((a, b) => b.resolutionRate - a.resolutionRate)
                .map((d) => (
                  <div key={d.id} className="division-card" style={{ padding: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 13.5 }}>{d.name}</strong>
                      <span className="mono" style={{ color: 'var(--pm-success)', fontWeight: 700 }}>
                        {d.resolutionRate}% resolved
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className={`progress-fill ${d.resolutionRate >= 60 ? 'green' : d.resolutionRate >= 35 ? 'yellow' : 'red'}`}
                        style={{ width: `${d.resolutionRate}%` }}
                      />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-muted)' }}>
                      <span>{formatEnergy(d.dailyEnergyKWh)}/day ({d.contributionPct}%)</span>
                      <span>{d.deadlineRiskComplaints} may exceed target</span>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </section>
      ) : selectedDiv ? (
        <section>
          <div className="glass-card" style={{ marginBottom: 18 }}>
            <div className="card-header">
              <div>
                <div style={{ fontSize: 11.5, color: 'var(--accent-blue)', fontWeight: 600 }}>
                  DIVISION DASHBOARD · {selectedDiv.id}
                </div>
                <h2 style={{ fontSize: 20, marginTop: 2 }}>{selectedDiv.name}</h2>
                <p className="card-subtitle">
                  {selectedDiv.subDivision} · {selectedDiv.areaType} · Officers: {formatOfficers(selectedDiv.officers)}
                </p>
              </div>
              <span className="status-text blue">
                <IconBuilding size={15} />
                Demo coords: {selectedDiv.demoCoords.lat}, {selectedDiv.demoCoords.lng}
              </span>
            </div>

            <div className="kpi-grid-4" style={{ marginBottom: 18 }}>
              <div className="kpi-card tone-blue">
                <div className="kpi-label">Smart Meters</div>
                <div className="kpi-value">{selectedDiv.meterCount}</div>
              </div>
              <div className="kpi-card tone-green">
                <div className="kpi-label">Resolved Complaints</div>
                <div className="kpi-value">{selectedDiv.solvedComplaints}</div>
              </div>
              <div className="kpi-card tone-yellow">
                <div className="kpi-label">Active / May Exceed</div>
                <div className="kpi-value">
                  {selectedDiv.pendingComplaints}
                  <span style={{ fontSize: 13, color: 'var(--pm-danger)', marginLeft: 6 }}>
                    ({selectedDiv.deadlineRiskComplaints} flagged)
                  </span>
                </div>
              </div>
              <div className="kpi-card tone-blue">
                <div className="kpi-label">Monthly Energy</div>
                <div className="kpi-value">{formatEnergy(selectedDiv.totalConsumptionKWh)}</div>
              </div>
            </div>

            <div className="grid-2" style={{ marginBottom: 0 }}>
              <div>
                <h3 style={{ fontSize: 14.5, marginBottom: 10 }}>6-Month Division Consumption (kWh)</h3>
                <div style={{ padding: '12px 10px 6px', borderRadius: 12, background: 'color-mix(in srgb, var(--pm-sidebar-bg) 55%, transparent)', border: '1px solid var(--border-divider)' }}>
                  <BarChart items={divMonthlyTrend} height={210} unit="kWh" />
                </div>
              </div>

              <div>
                <h3 style={{ fontSize: 14.5, marginBottom: 10 }}>Division Complaints ({divComplaints.length})</h3>
                <div className="alert-list" style={{ maxHeight: 230, overflowY: 'auto' }}>
                  {divComplaints.map((cmp) => {
                    const info = evaluateDeadlineInfo(cmp, slaConfig);
                    const tone = cmp.status === 'Resolved' ? 'green' : info.mayExceedTarget ? 'red' : 'yellow';
                    return (
                      <button
                        key={cmp.id}
                        type="button"
                        className={`alert-row ${info.mayExceedTarget ? 'overdue' : info.isApproaching ? 'warning' : ''}`}
                        onClick={() => onSelectComplaint(cmp)}
                      >
                        <div className="alert-row-main">
                          <div className="alert-row-title">
                            <span className="mono">{cmp.id}</span> · {cmp.uiCategory}
                          </div>
                          <div className="alert-row-sub">
                            {cmp.consumerAlias} · {cmp.assignedOfficer}
                          </div>
                        </div>
                        <span className={`status-text ${tone}`}>
                          <span className={`status-square ${tone}`} />
                          {cmp.status}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="glass-card">
            <div className="card-header">
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <IconUsers size={16} />
                Sampled Smart Meters in {selectedDiv.name} ({divConsumers.length})
              </h3>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Registration No.</th>
                    <th>Meter Alias</th>
                    <th>Tariff</th>
                    <th className="num">Monthly Usage</th>
                    <th className="num">Illustrative ₹</th>
                    <th>Health</th>
                  </tr>
                </thead>
                <tbody>
                  {divConsumers.map((c) => (
                    <tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => onSelectConsumer(c)}>
                      <td>
                        <button type="button" className="cell-link-btn" onClick={() => onSelectConsumer(c)}>
                          {c.registrationNo}
                        </button>
                      </td>
                      <td style={{ fontWeight: 600 }}>{c.alias}</td>
                      <td>{c.tariffCategory}</td>
                      <td className="num mono">{formatEnergy(c.monthlyConsumptionKWh)}</td>
                      <td className="num mono">{formatINR(c.billIllustrativeINR)}</td>
                      <td>
                        <span className={`status-text ${c.meterHealth === 'Normal' ? 'green' : c.meterHealth === 'Check meter' ? 'red' : 'yellow'}`}>
                          <IconCheckCircle size={13} />
                          {c.meterHealth}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
