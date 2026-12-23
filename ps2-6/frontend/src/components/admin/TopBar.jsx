import { useState, useMemo, useRef, useEffect } from 'react';
import { IconSearch, IconClose, IconRefresh } from './Icons.jsx';
import { evaluateDeadlineInfo } from '../../utils/authority/calculations.js';
import { OFFICER_ROSTER } from '../../services/authorityDemoData.js';
import ThemeToggle from '../ui/ThemeToggle.jsx';

const PAGE_LABELS = {
  dashboard: { title: 'Authority Dashboard', crumb: 'Home / Pilot Overview' },
  smartmeters: { title: 'Smart Meter Telemetry', crumb: 'Monitor / 15-min Load & Segments' },
  analytics: { title: 'Consumption Analytics', crumb: 'Monitor / Pilot Demand' },
  complaints: { title: 'Complaint Management', crumb: 'Operations / Triage & Dual Closure' },
  submit: { title: 'Consumer Complaint Form', crumb: 'Operations / Web/App Channel' },
  map: { title: 'Geographic Monitoring', crumb: 'Operations / Odisha Demo Map' },
  divisions: { title: 'Division Management', crumb: 'Operations / 5 Pilot Divisions' },
  consumers: { title: 'Consumer Management', crumb: 'Directory / Meter Aliases' },
  reports: { title: 'Reports & Excel Export', crumb: 'Admin / Alias-Only CSV & .xlsx' },
  roles: { title: 'Access & Roles', crumb: 'Admin / Permissions & Users' },
  account: { title: 'Account & Settings', crumb: 'System / API Mode & SLA Config' },
};

export function TopBar({
  activeTab,
  consumers,
  complaints,
  divisions,
  slaConfig,
  roleName,
  apiStatus,
  onTestConnection,
  onSelectConsumer,
  onSelectComplaint,
  onSelectDivision,
  onResetDemo,
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [open, setOpen] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const onOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { consumers: [], complaints: [], divisions: [] };

    const divLookup = Object.fromEntries(divisions.map((d) => [d.id, d.name]));

    const matchedConsumers =
      filter === 'all' || filter === 'consumers'
        ? consumers
            .filter(
              (c) =>
                c.registrationNo.toLowerCase().includes(q) ||
                c.id.toLowerCase().includes(q) ||
                c.alias.toLowerCase().includes(q) ||
                c.connectionNo.toLowerCase().includes(q)
            )
            .slice(0, 5)
            .map((c) => ({ ...c, divisionName: divLookup[c.divisionId] || c.divisionId }))
        : [];

    const matchedComplaints =
      filter === 'all' || filter === 'complaints'
        ? complaints
            .filter(
              (cmp) =>
                cmp.id.toLowerCase().includes(q) ||
                cmp.registrationNo.toLowerCase().includes(q) ||
                cmp.consumerAlias.toLowerCase().includes(q) ||
                cmp.assignedOfficer.toLowerCase().includes(q) ||
                cmp.uiCategory.toLowerCase().includes(q) ||
                cmp.divisionName.toLowerCase().includes(q)
            )
            .slice(0, 6)
        : [];

    const matchedDivisions =
      filter === 'all' || filter === 'divisions'
        ? divisions.filter(
            (d) =>
              d.name.toLowerCase().includes(q) ||
              d.id.toLowerCase().includes(q) ||
              (d.officers || []).some((id) =>
                (OFFICER_ROSTER[id] || id).toLowerCase().includes(q)
              )
          )
        : [];

    return {
      consumers: matchedConsumers,
      complaints: matchedComplaints,
      divisions: matchedDivisions,
    };
  }, [query, filter, consumers, complaints, divisions]);

  const totalMatches =
    results.consumers.length + results.complaints.length + results.divisions.length;

  const pageMeta = PAGE_LABELS[activeTab] || PAGE_LABELS.dashboard;

  const connLabel =
    apiStatus?.connectionStatus === 'connected'
      ? 'Backend Live'
      : apiStatus?.connectionStatus === 'checking'
      ? 'Checking API...'
      : apiStatus?.connectionStatus === 'offline_fallback'
      ? 'Mock Fallback'
      : 'Mock Mode';

  const connTone =
    apiStatus?.connectionStatus === 'connected'
      ? 'green'
      : apiStatus?.connectionStatus === 'offline_fallback'
      ? 'yellow'
      : 'blue';

  const handleTest = async () => {
    if (!onTestConnection) return;
    setTestingConn(true);
    try {
      await onTestConnection();
    } finally {
      setTestingConn(false);
    }
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="mobile-brand-lockup">
          <div className="brand-mark">
            <img src="/logo.png" alt="Smart Utility Management System logo" />
          </div>
          <span className="brand-title" style={{ fontSize: 12 }}>Smart Utility Management System</span>
        </div>

        <div className="topbar-title-group">
          <div className="topbar-page-title">{pageMeta.title}</div>
          <div className="topbar-breadcrumb">{pageMeta.crumb}</div>
        </div>
      </div>

      {/* Global Search Bar (aliases only) */}
      <div className="global-search-wrapper" ref={wrapperRef}>
        <div className="global-search-bar">
          <IconSearch size={16} />
          <input
            type="text"
            className="global-search-input"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder="Search Meter 001, Reg No, Complaint ID, Division, Officer..."
            aria-label="Global search"
          />
          {query && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => {
                setQuery('');
                setOpen(false);
              }}
              aria-label="Clear search"
            >
              <IconClose size={12} />
            </button>
          )}
        </div>

        {open && query.trim() && (
          <div className="search-dropdown" role="listbox">
            <div className="search-filter-bar">
              {[
                { id: 'all', label: 'All' },
                { id: 'consumers', label: 'Meters' },
                { id: 'complaints', label: 'Complaints' },
                { id: 'divisions', label: 'Divisions' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`search-filter-tab ${filter === tab.id ? 'active' : ''}`}
                  onClick={() => setFilter(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="search-results-list">
              {totalMatches === 0 ? (
                <div className="empty-state" style={{ padding: '22px 12px' }}>
                  <p>No records match &ldquo;{query}&rdquo;</p>
                </div>
              ) : (
                <>
                  {results.consumers.length > 0 && (
                    <div>
                      <div className="search-group-title">Smart Meters (Aliases)</div>
                      {results.consumers.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          className="search-result-item"
                          onClick={() => {
                            onSelectConsumer(c);
                            setOpen(false);
                          }}
                        >
                          <div className="search-result-main">
                            <div className="search-result-title">{c.alias}</div>
                            <div className="search-result-sub mono">
                              {c.registrationNo} · {c.id} · {c.divisionName}
                            </div>
                          </div>
                          <span className="search-result-meta" style={{ color: 'var(--accent-blue)' }}>
                            View
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {results.complaints.length > 0 && (
                    <div>
                      <div className="search-group-title">Complaints &amp; Assigned Officers</div>
                      {results.complaints.map((cmp) => {
                        const dInfo = evaluateDeadlineInfo(cmp, slaConfig);
                        const color =
                          cmp.status === 'Resolved'
                            ? 'var(--pm-success)'
                            : dInfo.mayExceedTarget || cmp.prediction?.safetyLane
                            ? 'var(--pm-danger)'
                            : 'var(--pm-warning)';
                        return (
                          <button
                            key={cmp.id}
                            type="button"
                            className="search-result-item"
                            onClick={() => {
                              onSelectComplaint(cmp);
                              setOpen(false);
                            }}
                          >
                            <div className="search-result-main">
                              <div className="search-result-title">
                                <span className="mono">{cmp.id}</span> · {cmp.consumerAlias}
                              </div>
                              <div className="search-result-sub">
                                {cmp.uiCategory} · Officer: {cmp.assignedOfficer} · {cmp.divisionName}
                              </div>
                            </div>
                            <span className="search-result-meta" style={{ color }}>
                              {cmp.status}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {results.divisions.length > 0 && (
                    <div>
                      <div className="search-group-title">Divisions</div>
                      {results.divisions.map((div) => (
                        <button
                          key={div.id}
                          type="button"
                          className="search-result-item"
                          onClick={() => {
                            onSelectDivision(div.id);
                            setOpen(false);
                          }}
                        >
                          <div className="search-result-main">
                            <div className="search-result-title">
                              {div.name} ({div.id})
                            </div>
                            <div className="search-result-sub">
                              Officers: {(div.officers || []).map((id) => OFFICER_ROSTER[id] || id).join(', ')}
                            </div>
                          </div>
                          <span className="search-result-meta" style={{ color: 'var(--accent-blue)' }}>
                            Open
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="topbar-right">
        <ThemeToggle />
        <button
          type="button"
          className={`btn btn-secondary btn-sm`}
          onClick={handleTest}
          disabled={testingConn}
          title={`API Base: ${apiStatus?.baseUrl || 'http://localhost:8000/api'}${apiStatus?.lastError ? ` — ${apiStatus.lastError}` : ''}`}
        >
          <span className={`status-square ${connTone}`} />
          <span>{testingConn ? 'Testing...' : connLabel}</span>
        </button>

        <span className="role-label-text">
          Role: <strong>{roleName}</strong>
        </span>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onResetDemo}
          title="Restore default demo dataset"
        >
          <IconRefresh size={14} />
          <span className="btn-reset-text">Reset Demo</span>
        </button>
      </div>
    </header>
  );
}
