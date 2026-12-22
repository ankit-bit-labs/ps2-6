import { useState, useMemo } from 'react';
import {
  IconUsers,
  IconBolt,
  IconClipboard,
  IconCheckCircle,
  IconClock,
  IconAlertTriangle,
  IconSearch,
  IconArrowUpRight,
  IconDownload,
} from '../../components/admin/Icons.jsx';
import { DonutChart, AreaLineChart } from '../../components/admin/Charts.jsx';
import { SourceBadge } from '../../components/admin/SourceBadge.jsx';
import {
  calculateSummaryStats,
  calculateDivisionStats,
  getScaledSeries,
  evaluateDeadlineInfo,
  formatEnergy,
  formatINR,
  formatNumber,
} from '../../utils/authority/calculations.js';
import { exportComplaintsToCSV } from '../../utils/authority/excelExport.js';

export function DashboardView({
  consumers,
  complaints,
  divisions,
  slaConfig,
  profile24h,
  permissions,
  currentUser,
  onSelectConsumer,
  onSelectComplaint,
  onNavigate,
  onSelectDivision,
  onRecordExport,
}) {
  const [period, setPeriod] = useState('month');
  const [showPrev, setShowPrev] = useState(true);
  const [regQuery, setRegQuery] = useState('');
  const [quickConsumerId, setQuickConsumerId] = useState(null);

  const stats = useMemo(
    () => calculateSummaryStats(consumers, complaints, divisions, slaConfig, profile24h),
    [consumers, complaints, divisions, slaConfig, profile24h]
  );

  const divStats = useMemo(
    () => calculateDivisionStats(divisions, consumers, complaints, slaConfig),
    [divisions, consumers, complaints, slaConfig]
  );

  const areaSeries = useMemo(
    () => getScaledSeries(period, divisions, profile24h),
    [period, divisions, profile24h]
  );

  const regMatches = useMemo(() => {
    const q = regQuery.trim().toLowerCase();
    if (!q) return [];
    return consumers
      .filter(
        (c) =>
          c.registrationNo.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q) ||
          c.alias.toLowerCase().includes(q) ||
          c.connectionNo.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [regQuery, consumers]);

  const urgentComplaints = useMemo(() => {
    return complaints
      .filter((c) => c.status !== 'Resolved')
      .map((c) => ({ cmp: c, info: evaluateDeadlineInfo(c, slaConfig) }))
      .filter(({ info, cmp }) => info.isRisk || cmp.prediction?.safetyLane || cmp.priority === 'Critical')
      .sort((a, b) => (b.cmp.priorityScore || 0) - (a.cmp.priorityScore || 0))
      .slice(0, 5);
  }, [complaints, slaConfig]);

  const activePreviewConsumer = quickConsumerId
    ? consumers.find((c) => c.id === quickConsumerId)
    : null;

  const handleQuickExportCsv = () => {
    const res = exportComplaintsToCSV({
      complaints,
      slaConfig,
      filePrefix: 'power_monitor_dashboard_aliases',
    });
    onRecordExport({
      id: `EXP-${Math.floor(100 + Math.random() * 900)}`,
      timestamp: res.timestamp,
      fileName: res.fileName,
      filterLabel: 'Dashboard Snapshot CSV (Aliases Only)',
      rowCount: res.rowCount,
      exportedBy: currentUser?.fullName || 'Authority User (Demo)',
    });
  };

  const summaryCards = [
    {
      label: 'Total Smart Meters',
      value: formatNumber(stats.totalSmartMeters),
      trend: `${stats.divisionCount} divisions`,
      trendClass: 'trend-neutral',
      compare: 'pilot scale',
      tone: 'tone-blue',
      icon: IconUsers,
      onClick: () => onNavigate('smartmeters'),
    },
    {
      label: 'Daily Pilot Energy',
      value: formatEnergy(stats.dailyEnergyKWh),
      trend: `Peak ${stats.peakDemandMW.toFixed(2)} MW`,
      trendClass: 'trend-up',
      compare: `${formatINR(stats.illustrativeDailyBillINR)} illustrative`,
      tone: 'tone-blue',
      icon: IconBolt,
      onClick: () => onNavigate('analytics'),
    },
    {
      label: 'Total Complaints',
      value: formatNumber(stats.totalComplaints),
      trend: `${stats.resolutionRate}% resolved`,
      trendClass: 'trend-neutral',
      compare: 'dual closure',
      tone: 'tone-blue',
      icon: IconClipboard,
      onClick: () => onNavigate('complaints'),
    },
    {
      label: 'Resolved (Both Confirmed)',
      value: formatNumber(stats.resolved),
      trend: `${stats.slaComplianceRate}% within target`,
      trendClass: 'trend-up',
      compare: 'green status',
      tone: 'tone-green',
      icon: IconCheckCircle,
      onClick: () => onNavigate('complaints'),
    },
    {
      label: 'Active / Under Review',
      value: formatNumber(stats.activePendingTotal),
      trend: `${stats.underReview} under review`,
      trendClass: 'trend-warn',
      compare: `${stats.awaitingConfirmation} awaiting`,
      tone: 'tone-yellow',
      icon: IconClock,
      onClick: () => onNavigate('complaints'),
    },
    {
      label: 'May Exceed Target (rule)',
      value: formatNumber(stats.mayExceedCount),
      trend: `${stats.safetyLaneCount} Safety-lane`,
      trendClass: 'trend-down',
      compare: `warn ${slaConfig.approachingHours}h assumed`,
      tone: 'tone-red',
      icon: IconAlertTriangle,
      onClick: () => onNavigate('complaints'),
    },
  ];

  const donutSegments = [
    { label: 'Resolved', value: stats.resolved, color: 'var(--pm-success)' },
    { label: 'Pending / Review', value: stats.yellowBucket, color: 'var(--pm-warning)' },
    { label: 'Urgent', value: stats.urgentBucket, color: 'var(--pm-danger)' },
  ];

  return (
    <div className="animate-view">
      {/* Top Action Strip */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            Odisha Smart Meter Pilot · {stats.totalSmartMeters.toLocaleString('en-IN')} meters · {formatEnergy(stats.dailyEnergyKWh)}/day · {stats.peakDemandMW.toFixed(2)} MW evening peak
          </span>
          <SourceBadge source="mock" compact />
        </div>
        {permissions?.exportReports && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleQuickExportCsv}>
            <IconDownload size={14} />
            Export CSV (Aliases)
          </button>
        )}
      </div>

      {/* Top Summary Cards */}
      <section className="kpi-grid-6" aria-label="Department summary metrics">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              className={`kpi-card ${card.tone}`}
              onClick={card.onClick}
              style={{ textAlign: 'left', width: '100%' }}
            >
              <div className="kpi-top">
                <span className="kpi-label">{card.label}</span>
                <span className="kpi-icon-box">
                  <Icon size={17} />
                </span>
              </div>
              <div className="kpi-value">{card.value}</div>
              <div className="kpi-meta">
                <span className={card.trendClass}>
                  <IconArrowUpRight size={12} />
                  {card.trend}
                </span>
                <span>{card.compare}</span>
              </div>
            </button>
          );
        })}
      </section>

      {/* Prominent Registration Number / Alias Lookup */}
      <section className="glass-card consumer-search-card" aria-label="Meter alias lookup">
        <div className="card-header" style={{ marginBottom: 10 }}>
          <div>
            <h2 className="card-title">Meter Alias &amp; Registration Lookup</h2>
            <p className="card-subtitle">
              Search by Registration Number, Meter ID, Alias (&ldquo;Meter 001&rdquo;), or Connection Number (privacy-safe)
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('consumers')}>
            Open Directory
          </button>
        </div>

        <div className="consumer-search-row">
          <div className="consumer-search-box">
            <div className="consumer-search-input-wrap">
              <IconSearch size={18} />
              <input
                type="text"
                value={regQuery}
                onChange={(e) => {
                  setRegQuery(e.target.value);
                  setQuickConsumerId(null);
                }}
                placeholder="e.g. REG-OD-0001, MTR-001, Meter 001, or CN-BBSR-N-0001..."
                aria-label="Search meter alias by registration number"
              />
              {regQuery && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setRegQuery('');
                    setQuickConsumerId(null);
                  }}
                >
                  Clear
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              if (regMatches.length > 0) {
                onSelectConsumer(regMatches[0]);
              }
            }}
            disabled={regMatches.length === 0}
          >
            Inspect Meter
          </button>
        </div>

        <div className="consumer-quick-samples">
          <span>Try sample:</span>
          {consumers.slice(0, 4).map((c) => (
            <button
              key={c.id}
              type="button"
              className="sample-link-btn"
              onClick={() => {
                setRegQuery(c.alias);
                setQuickConsumerId(c.id);
              }}
            >
              {c.alias}
            </button>
          ))}
        </div>

        {regQuery.trim() && (
          <div style={{ marginTop: 14 }}>
            {regMatches.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                No matching meter alias found for &ldquo;{regQuery}&rdquo;.
              </div>
            ) : (
              <div className="alert-list">
                {regMatches.map((c) => {
                  const div = divisions.find((d) => d.id === c.divisionId);
                  const cComplaints = complaints.filter((cmp) => cmp.consumerId === c.id);
                  return (
                    <div key={c.id} className="alert-row">
                      <div className="alert-row-main">
                        <div className="alert-row-title">
                          {c.alias} <span className="mono" style={{ color: 'var(--accent-blue)', fontSize: 12 }}>({c.registrationNo})</span>
                        </div>
                        <div className="alert-row-sub">
                          {c.id} · {c.connectionNo} · {div?.name} · Health: {c.meterHealth} · Est. Bill: {formatINR(c.billIllustrativeINR)} (illustrative) · Complaints: {cComplaints.length}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => onSelectConsumer(c)}
                      >
                        Full Details
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activePreviewConsumer && regMatches.length === 1 && (
          <div style={{ marginTop: 12, fontSize: 12, color: 'var(--accent-blue)' }}>
            Selected meter alias ready — click Full Details for usage history and complaint log.
          </div>
        )}
      </section>

      {/* Complaint Status Overview + Total Area Consumption Graph */}
      <section className="grid-asymmetric-rev">
        <div className="glass-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Complaint Status Overview</h2>
              <p className="card-subtitle">Live distribution (Green / Yellow / Red)</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('complaints')}>
              Manage
            </button>
          </div>

          <DonutChart
            segments={donutSegments}
            centerValue={stats.totalComplaints}
            centerLabel="Total Cases"
          />

          <hr className="divider" />

          <div className="kpi-grid-3" style={{ marginBottom: 0 }}>
            <div>
              <div className="kv-label">Resolved</div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 700, color: 'var(--pm-success)' }}>
                {stats.resolved}
              </div>
            </div>
            <div>
              <div className="kv-label">Pending</div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 700, color: 'var(--pm-warning)' }}>
                {stats.pending}
              </div>
            </div>
            <div>
              <div className="kv-label">Under Review</div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 700, color: 'var(--pm-accent-2)' }}>
                {stats.underReview}
              </div>
            </div>
            <div>
              <div className="kv-label">In Progress</div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 700, color: 'var(--accent-blue)' }}>
                {stats.inProgress}
              </div>
            </div>
            <div>
              <div className="kv-label">Awaiting</div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 700, color: 'var(--pm-warning)' }}>
                {stats.awaitingConfirmation}
              </div>
            </div>
            <div>
              <div className="kv-label">May Exceed (rule)</div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 700, color: 'var(--pm-danger)' }}>
                {stats.mayExceedCount}
              </div>
            </div>
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Total Service-Area Consumption</h2>
              <p className="card-subtitle">{areaSeries.label} · Auto-scaled from pilot meters</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-sm ${showPrev ? 'btn-secondary' : 'btn-ghost'}`}
                onClick={() => setShowPrev((v) => !v)}
              >
                {showPrev ? 'Hide Prev.' : 'Compare Prev.'}
              </button>
              <div className="segmented" role="tablist" aria-label="Timeframe filter">
                {['day', 'week', 'month', 'year'].map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={period === p ? 'active' : ''}
                    onClick={() => setPeriod(p)}
                  >
                    {p[0].toUpperCase() + p.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <AreaLineChart
            points={areaSeries.points}
            mode="area"
            showComparison={showPrev}
            unitLabel=""
            valueFormatter={formatEnergy}
            height={275}
          />
        </div>
      </section>

      {/* Bottom Split: Urgent Alerts + Division Health Snapshot */}
      <section className="grid-2">
        <div className="glass-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Urgent &amp; Safety-Lane Alerts</h2>
              <p className="card-subtitle">Complaints flagged Urgent, Safety-lane, or may exceed target time (rule)</p>
            </div>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => onNavigate('complaints')}>
              View All ({stats.mayExceedCount})
            </button>
          </div>

          {urgentComplaints.length === 0 ? (
            <div className="empty-state" style={{ padding: 24 }}>
              <h3>All complaints within target time</h3>
              <p>No active overdue or escalated complaints.</p>
            </div>
          ) : (
            <div className="alert-list">
              {urgentComplaints.map(({ cmp, info }) => (
                <button
                  key={cmp.id}
                  type="button"
                  className={`alert-row ${info.mayExceedTarget || cmp.prediction?.safetyLane ? 'overdue' : 'warning'}`}
                  onClick={() => onSelectComplaint(cmp)}
                >
                  <div className="alert-row-main">
                    <div className="alert-row-title">
                      <span className="mono">{cmp.id}</span> · {cmp.prediction?.predictedType || cmp.uiCategory}
                    </div>
                    <div className="alert-row-sub">
                      {cmp.consumerAlias} · {cmp.divisionName} · {cmp.assignedOfficer}
                    </div>
                  </div>
                  <span className={`status-text ${info.mayExceedTarget || cmp.prediction?.safetyLane ? 'red' : 'yellow'}`}>
                    <span className={`status-square ${info.mayExceedTarget || cmp.prediction?.safetyLane ? 'red' : 'yellow'}`} />
                    {cmp.prediction?.safetyLane ? 'Safety-lane' : info.mayExceedTarget ? 'may exceed target time' : info.label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Division Performance Snapshot</h2>
              <p className="card-subtitle">5 Odisha pilot divisions (Demo) · click to inspect</p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('divisions')}>
              Compare All
            </button>
          </div>

          <div className="table-wrap">
            <table className="data-table" style={{ minWidth: 460 }}>
              <thead>
                <tr>
                  <th>Division</th>
                  <th className="num">Meters</th>
                  <th className="num">Daily Energy</th>
                  <th className="num">Resolved / Open</th>
                  <th className="num">Share</th>
                </tr>
              </thead>
              <tbody>
                {divStats.map((d) => (
                  <tr
                    key={d.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => onSelectDivision(d.id)}
                  >
                    <td>
                      <div style={{ fontWeight: 600 }}>{d.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{d.id}</div>
                    </td>
                    <td className="num mono">{d.meterCount}</td>
                    <td className="num mono">{formatEnergy(d.dailyEnergyKWh)}</td>
                    <td className="num mono">
                      <span style={{ color: 'var(--pm-success)' }}>{d.solvedComplaints}</span>
                      <span style={{ color: 'var(--text-muted)' }}> / </span>
                      <span style={{ color: d.deadlineRiskComplaints ? 'var(--pm-danger)' : 'var(--pm-warning)' }}>
                        {d.pendingComplaints}
                      </span>
                    </td>
                    <td className="num mono" style={{ color: 'var(--accent-blue)' }}>
                      {d.contributionPct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
