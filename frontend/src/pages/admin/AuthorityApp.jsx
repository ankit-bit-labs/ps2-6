import { useState, useEffect, useMemo, useCallback } from 'react';
import '../../styles/admin/module.css';
import { apiAdapter } from '../../services/authorityApiAdapter.js';
import { ps6Service } from '../../services/ps6Service.js';
import { calculateSummaryStats } from '../../utils/authority/calculations.js';
import { ROLE_DEFINITIONS } from '../../services/authorityDemoData.js';

import { Sidebar, NAV_ITEMS } from '../../components/admin/Sidebar.jsx';
import { TopBar } from '../../components/admin/TopBar.jsx';
import { MobileBottomNav } from '../../components/admin/MobileBottomNav.jsx';
import { ToastContainer } from '../../components/admin/Toast.jsx';
import { LoadingSkeleton } from '../../components/admin/LoadingSkeleton.jsx';
import { LoginView } from './LoginView.jsx';
import { DashboardView } from './DashboardView.jsx';
import { SmartMeterView } from './SmartMeterView.jsx';
import { ConsumptionAnalyticsView } from './ConsumptionAnalyticsView.jsx';
import { ComplaintManagementView } from './ComplaintManagementView.jsx';
import { ComplaintSubmitView } from './ComplaintSubmitView.jsx';
import { GeographicMonitoringView } from './GeographicMonitoringView.jsx';
import { DivisionManagementView } from './DivisionManagementView.jsx';
import { ConsumerManagementView } from './ConsumerManagementView.jsx';
import { ReportsExportView } from './ReportsExportView.jsx';
import { AccessRolesView } from './AccessRolesView.jsx';
import { AccountSettingsView } from './AccountSettingsView.jsx';
import { ConsumerDetailModal } from '../../components/admin/ConsumerDetailModal.jsx';
import { ComplaintDetailModal } from '../../components/admin/ComplaintDetailModal.jsx';
import { IconInfo, IconLock } from '../../components/admin/Icons.jsx';

export default function App({ embedded = false, page, onNavigate, ssoUser, onLogout } = {}) {
  const [state, setState] = useState(null);
  const [activeUserId, setActiveUserId] = useState(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [apiStatus, setApiStatus] = useState(() => apiAdapter.getStatus());
  const [activeTab, setActiveTab] = useState(page || 'dashboard');
  const [isLoadingView, setIsLoadingView] = useState(false);
  const [selectedDivisionId, setSelectedDivisionId] = useState(null);

  const [selectedConsumerId, setSelectedConsumerId] = useState(null);
  const [selectedComplaintId, setSelectedComplaintId] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const addToast = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Shared PS6 ticket store: authority complaint counts read the same store.
  // subscribe() keeps counts in sync across tabs without refresh.
  useEffect(() => {
    const STATUS_MAP = {
      open: 'Pending',
      assigned: 'Assigned',
      awaiting_worker: 'In Progress',
      awaiting_consumer: 'Awaiting Confirmation',
      solved: 'Resolved',
    };
    const mapTicket = (t) => ({
      id: t.id,
      consumerId: t.consumer,
      meterId: t.consumer,
      subject: t.subject || t.category || 'Complaint',
      description: t.description || '',
      category: t.category || 'general',
      status: STATUS_MAP[t.status] || 'Pending',
      apiStatus: t.status,
      priority: 'P2 - Medium',
      priorityTier: 'P2',
      divisionId: 'DIV-01',
      assignedEmployeeId: t.assigned_worker || null,
      createdAt: t.created_at || new Date().toISOString(),
      submittedAt: t.created_at || new Date().toISOString(),
      targetHours: 16,
      fieldDone: Boolean(t.worker_confirmed),
      consumerConfirmed: Boolean(t.consumer_confirmed),
      updates: [],
      source: 'ps6',
    });
    const merge = (tickets) => {
      const live = tickets.map(mapTicket);
      setState((prev) => {
        if (!prev) return prev;
        const demo = (prev.complaints || []).filter((c) => c.source !== 'ps6');
        return { ...prev, complaints: [...live, ...demo] };
      });
    };
    merge(ps6Service.listTickets());
    return ps6Service.subscribe(merge);
  }, []);

  // Subscribe to shared API adapter status & bootstrap (backend default, automatic mock fallback)
  useEffect(() => {
    const unsubscribe = apiAdapter.subscribe(setApiStatus);
    let cancelled = false;

    (async () => {
      const health = await apiAdapter.testConnection();
      const res = await apiAdapter.bootstrap();
      if (cancelled) return;
      const bootedState = res.state || res;
      // Merge shared PS6 tickets into complaints (single source of truth).
      const STATUS_MAP = {
        open: 'Pending', assigned: 'Assigned', awaiting_worker: 'In Progress',
        awaiting_consumer: 'Awaiting Confirmation', solved: 'Resolved',
      };
      const liveComplaints = ps6Service.listTickets().map((t) => ({
        id: t.id, consumerId: t.consumer, meterId: t.consumer,
        subject: t.subject || t.category || 'Complaint',
        description: t.description || '', category: t.category || 'general',
        status: STATUS_MAP[t.status] || 'Pending', apiStatus: t.status,
        priority: 'P2 - Medium', priorityTier: 'P2', divisionId: 'DIV-01',
        assignedEmployeeId: t.assigned_worker || null,
        createdAt: t.created_at || new Date().toISOString(),
        submittedAt: t.created_at || new Date().toISOString(),
        targetHours: 16, fieldDone: Boolean(t.worker_confirmed),
        consumerConfirmed: Boolean(t.consumer_confirmed), updates: [], source: 'ps6',
      }));
      bootedState.complaints = [
        ...liveComplaints,
        ...(bootedState.complaints || []).filter((c) => c.source !== 'ps6'),
      ];
      setState(bootedState);
      const bootedUsers = bootedState?.users || [];
      const mappedId = embedded
        ? (bootedUsers.find((u) => u.id === ssoUser?.moduleUserId)?.id ||
          bootedUsers.find((u) => u.role === 'super_admin' && u.status !== 'Inactive')?.id ||
          'EMP-001')
        : res.activeUserId || 'EMP-001';
      setActiveUserId(mappedId);
      if (!health.ok && apiAdapter.getStatus().connectionStatus === 'offline_fallback') {
        addToast('Backend API offline — using local Sample data fallback.', 'info');
      }
      setIsBootstrapping(false);
    })();

    return () => {
      cancelled = true;
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addToast]);

  // Keep the embedded view in sync with the unified router page prop.
  useEffect(() => {
    if (embedded && page && page !== activeTab) {
      setActiveTab(page);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, embedded]);

  const currentUser = useMemo(
    () => state?.users.find((u) => u.id === activeUserId) || null,
    [state, activeUserId]
  );

  const currentRoleDef = useMemo(
    () => ROLE_DEFINITIONS.find((r) => r.id === currentUser?.role) || ROLE_DEFINITIONS[0],
    [currentUser]
  );

  const permissions = useMemo(() => {
    if (!currentUser || !state) return {};
    return state.rolePermissions[currentUser.role] || {};
  }, [state, currentUser]);

  const scopedDivisions = useMemo(() => {
    if (!state) return [];
    if (!currentUser || permissions.viewAllDivisions || currentUser.divisionId === 'ALL') {
      return state.divisions;
    }
    const assigned = state.divisions.filter((d) => d.id === currentUser.divisionId);
    return assigned.length ? assigned : state.divisions;
  }, [state, currentUser, permissions.viewAllDivisions]);

  const scopedConsumers = useMemo(() => {
    if (!state) return [];
    if (!currentUser || permissions.viewAllDivisions || currentUser.divisionId === 'ALL') {
      return state.consumers;
    }
    if (currentUser.role === 'consumer' && currentUser.consumerId) {
      const mine = state.consumers.filter((c) => c.id === currentUser.consumerId);
      return mine.length ? mine : state.consumers.filter((c) => c.divisionId === currentUser.divisionId);
    }
    return state.consumers.filter((c) => c.divisionId === currentUser.divisionId);
  }, [state, currentUser, permissions.viewAllDivisions]);

  const scopedComplaints = useMemo(() => {
    if (!state) return [];
    if (!currentUser || permissions.viewAllDivisions || currentUser.divisionId === 'ALL') {
      return state.complaints;
    }
    if (currentUser.role === 'consumer' && currentUser.consumerId) {
      return state.complaints.filter((c) => c.consumerId === currentUser.consumerId);
    }
    return state.complaints.filter((c) => c.divisionId === currentUser.divisionId);
  }, [state, currentUser, permissions.viewAllDivisions]);

  const profile24h = state?.smartMeterTelemetry?.profile24h || [];

  const summaryStats = useMemo(
    () =>
      state
        ? calculateSummaryStats(
            scopedConsumers,
            scopedComplaints,
            scopedDivisions,
            state.slaConfig,
            profile24h
          )
        : { mayExceedCount: 0 },
    [state, scopedConsumers, scopedComplaints, scopedDivisions, profile24h]
  );

  const navigateTo = useCallback((tabId) => {
    setActiveTab(tabId);
    setIsLoadingView(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => setIsLoadingView(false), 100);
    if (onNavigate) onNavigate(tabId);
  }, [onNavigate]);

  const handleSelectDivision = (divId) => {
    setSelectedDivisionId(divId);
    navigateTo('divisions');
  };

  const handleTestConnection = async () => {
    const res = await apiAdapter.testConnection();
    if (res.ok) {
      addToast('Connected to FastAPI backend successfully.', 'success');
      const boot = await apiAdapter.bootstrap();
      setState(boot.state || boot);
    } else {
      addToast(`Backend unreachable (${res.error}) — running Mock fallback.`, 'warning');
    }
  };

  const handleToggleApiMode = (nextMode) => {
    apiAdapter.setMode(nextMode);
    if (nextMode === 'backend') {
      handleTestConnection();
    } else {
      addToast('Switched to Mock (offline sample data) mode.', 'info');
    }
  };

  const handleResetDemo = async () => {
    try {
      const fresh = await apiAdapter.resetDemoData();
      ps6Service.resetDemo();
      setState(fresh);
      setSelectedConsumerId(null);
      setSelectedComplaintId(null);
      addToast('Demo data restored to Odisha pilot defaults.', 'info');
    } catch (err) {
      addToast(err.message || 'Unable to reset data.', 'error');
    }
  };

  const handleLogin = async (credentials) => {
    const res = await apiAdapter.login(
      typeof credentials === 'string' ? { userId: credentials } : credentials
    );
    setActiveUserId(res.user.id);
    setActiveTab(res.user.role === 'consumer' ? 'submit' : 'dashboard');
    addToast(`Signed in as ${res.user.fullName}.`, 'success');
  };

  const handleLogout = async () => {
    if (embedded) {
      if (onLogout) onLogout();
      return;
    }
    try {
      await apiAdapter.logout();
    } finally {
      setActiveUserId(null);
      setSelectedConsumerId(null);
      setSelectedComplaintId(null);
      addToast('You have been logged out.', 'info');
    }
  };

  const replaceComplaintInState = (updated) => {
    if (!updated) return;
    setState((prev) => ({
      ...prev,
      complaints: prev.complaints.map((cmp) => (cmp.id === updated.id ? updated : cmp)),
    }));
  };

  const handleCreateComplaint = async (payload) => {
    try {
      const newRecord = await apiAdapter.createComplaint(
        payload,
        currentUser?.fullName || 'Meter 001'
      );
      setState((prev) => ({
        ...prev,
        complaints: [newRecord, ...prev.complaints],
      }));
      addToast(
        payload.isEmergency
          ? `EMERGENCY ${newRecord.id} routed to Safety-lane.`
          : `Complaint ${newRecord.id} submitted (${newRecord.prediction?.source || 'mock'}).`,
        payload.isEmergency ? 'warning' : 'success'
      );
      return newRecord;
    } catch (err) {
      addToast(err.message || 'Failed to submit complaint.', 'error');
      return null;
    }
  };

  const handleOverrideComplaint = async (complaintId, overridePayload) => {
    const updated = await apiAdapter.overrideComplaint(
      complaintId,
      overridePayload,
      currentUser?.fullName || 'Agent (Demo)'
    );
    replaceComplaintInState(updated);
    addToast(`Override recorded for ${complaintId}.`, 'info');
    return updated;
  };

  const handleFieldWorkDone = async (complaintId) => {
    try {
      const updated = await apiAdapter.confirmWorkDone(
        complaintId,
        currentUser?.fullName || 'Field Worker (Demo)'
      );
      replaceComplaintInState(updated);
      addToast(
        updated.status === 'Resolved'
          ? `${complaintId} Resolved (both parties confirmed).`
          : `${complaintId} marked Work done — awaiting consumer confirmation.`,
        'success'
      );
    } catch (err) {
      addToast(err.message || 'Could not update field confirmation.', 'error');
    }
  };

  const handleConsumerFeedback = async (complaintId, outcome, actorAlias) => {
    try {
      const updated = await apiAdapter.submitConsumerFeedback(
        complaintId,
        outcome,
        actorAlias || currentUser?.fullName || 'Meter 001'
      );
      replaceComplaintInState(updated);
      addToast(
        outcome === 'not_fixed'
          ? `${complaintId} moved to Under Review for officer decision.`
          : updated.status === 'Resolved'
          ? `${complaintId} Resolved (both parties confirmed).`
          : `${complaintId} marked Solved — awaiting field worker confirmation.`,
        outcome === 'not_fixed' ? 'warning' : 'success'
      );
    } catch (err) {
      addToast(err.message || 'Could not record feedback.', 'error');
    }
  };

  const handleOfficerReview = async (complaintId, payload) => {
    try {
      const updated = await apiAdapter.submitOfficerReview(
        complaintId,
        payload,
        currentUser?.fullName || 'Division Officer (Demo)'
      );
      replaceComplaintInState(updated);
      addToast(`Officer review (${payload.action}) applied to ${complaintId}.`, 'info');
    } catch (err) {
      addToast(err.message || 'Could not apply officer review.', 'error');
    }
  };

  const handleAddConsumer = async (form) => {
    try {
      const newConsumer = await apiAdapter.createConsumer(form);
      setState((prev) => ({
        ...prev,
        consumers: [newConsumer, ...prev.consumers],
      }));
      addToast(`Meter alias ${newConsumer.alias} registered.`, 'success');
    } catch (err) {
      addToast(err.message || 'Failed to add meter alias.', 'error');
    }
  };

  const handleUpdateMeterReading = async (consumerId, reading) => {
    try {
      const updated = await apiAdapter.updateMeterReading(consumerId, reading);
      if (updated) {
        setState((prev) => ({
          ...prev,
          consumers: prev.consumers.map((c) => (c.id === consumerId ? updated : c)),
        }));
      }
      addToast('Meter reading updated.', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to update meter reading.', 'error');
    }
  };

  const handleAddUser = async (draft) => {
    try {
      const newUser = await apiAdapter.createUser(draft);
      setState((prev) => ({ ...prev, users: [...prev.users, newUser] }));
      addToast(`Account created for ${newUser.fullName}.`, 'success');
    } catch (err) {
      addToast(err.message || 'Failed to create account.', 'error');
    }
  };

  const handleUpdateUser = async (userId, patch) => {
    try {
      const updated = await apiAdapter.updateUser(userId, patch);
      if (updated) {
        setState((prev) => ({
          ...prev,
          users: prev.users.map((u) => (u.id === userId ? updated : u)),
        }));
      }
      addToast('Account details saved.', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to save account changes.', 'error');
    }
  };

  const handleTogglePermission = async (roleId, permKey) => {
    try {
      const nextValue = !state.rolePermissions[roleId]?.[permKey];
      const nextRolePermissions = await apiAdapter.updateRolePermission(roleId, permKey, nextValue);
      setState((prev) => ({
        ...prev,
        rolePermissions: nextRolePermissions || {
          ...prev.rolePermissions,
          [roleId]: {
            ...prev.rolePermissions[roleId],
            [permKey]: nextValue,
          },
        },
      }));
      addToast('Role permissions updated.', 'info');
    } catch (err) {
      addToast(err.message || 'Failed to update permissions.', 'error');
    }
  };

  const handleUpdateSlaConfig = async (nextSla) => {
    try {
      const saved = await apiAdapter.updateSlaConfig(nextSla);
      setState((prev) => ({ ...prev, slaConfig: saved || nextSla }));
      addToast('SLA thresholds updated (assumed).', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to update SLA settings.', 'error');
    }
  };

  const handleRecordExport = async (entry) => {
    try {
      const saved = await apiAdapter.recordExport(entry);
      setState((prev) => ({
        ...prev,
        exportHistory: [saved || entry, ...(prev.exportHistory || [])].slice(0, 20),
      }));
      addToast(`Downloaded ${entry.fileName} (${entry.rowCount} rows, aliases only).`, 'success');
    } catch (err) {
      addToast(err.message || 'Export downloaded; history log failed.', 'warning');
    }
  };

  if (isBootstrapping || !state) {
    return (
      <div className="module-authority">
        <div className="content-area" style={{ maxWidth: 960, paddingTop: 48 }}>
          <LoadingSkeleton rows={8} />
        </div>
      </div>
    );
  }

  const modalConsumer = selectedConsumerId
    ? state.consumers.find((c) => c.id === selectedConsumerId)
    : null;
  const modalComplaint = selectedComplaintId
    ? state.complaints.find((c) => c.id === selectedComplaintId)
    : null;

  if (!embedded && !currentUser) {
    return (
      <div className="module-authority">
        <LoginView
          users={state.users}
          apiStatus={apiStatus}
          onLogin={handleLogin}
          onTestConnection={handleTestConnection}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  const activeNavDef = NAV_ITEMS.find((i) => i.id === activeTab);
  const isTabPermitted = !activeNavDef?.perm || permissions[activeNavDef.perm] || embedded;

  return (
    <div className={`module-authority${embedded ? ' pm-embedded' : ''}`}>
      <div className="app-shell">
        {!embedded && (
          <Sidebar
            activeTab={activeTab}
            onNavigate={navigateTo}
            onLogout={handleLogout}
            currentUser={currentUser}
            roleName={currentRoleDef.name}
            permissions={permissions}
            riskCount={summaryStats.mayExceedCount}
          />
        )}

        <div className="app-main">
        {mapsQuotaExceeded && (
          <div className="gmp-quota-banner" role="alert">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}
        {!embedded && (
          <TopBar
            activeTab={activeTab}
            consumers={scopedConsumers}
            complaints={scopedComplaints}
            divisions={scopedDivisions}
            slaConfig={state.slaConfig}
            roleName={currentRoleDef.name}
            apiStatus={apiStatus}
            onTestConnection={handleTestConnection}
            onSelectConsumer={(c) => setSelectedConsumerId(c.id)}
            onSelectComplaint={(cmp) => setSelectedComplaintId(cmp.id)}
            onSelectDivision={handleSelectDivision}
            onResetDemo={handleResetDemo}
          />
        )}

        <main className="content-area">
          {apiStatus.connectionStatus !== 'connected' && (
            <div className="demo-notice">
              <div className="demo-notice-text">
                <IconInfo size={15} />
                <span>
                  <strong className="demo-notice-tag">SAMPLE DATA</strong> ·{' '}
                  {apiStatus.connectionStatus === 'offline_fallback'
                    ? 'Backend unreachable — using local mock fallback.'
                    : 'Mock mode active.'}{' '}
                  All consumers shown as aliases (&ldquo;Meter 001&rdquo;). ML estimates are advisory; a human decides.
                </span>
              </div>
              <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>
                {state.pilotScale?.totalSmartMeters || 1091} meters · {scopedDivisions.length} divisions
              </span>
            </div>
          )}

          {isLoadingView ? (
            <LoadingSkeleton rows={6} />
          ) : !isTabPermitted ? (
            <div className="glass-card empty-state" style={{ padding: '48px 24px' }}>
              <IconLock size={34} />
              <h3>Access Restricted for {currentRoleDef.name}</h3>
              <p>This section requires additional role permissions. Update the matrix or switch roles.</p>
              <button type="button" className="btn btn-primary" onClick={() => navigateTo('dashboard')}>
                Return to Dashboard
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  consumers={scopedConsumers}
                  complaints={scopedComplaints}
                  divisions={scopedDivisions}
                  slaConfig={state.slaConfig}
                  profile24h={profile24h}
                  permissions={permissions}
                  currentUser={currentUser}
                  onSelectConsumer={(c) => setSelectedConsumerId(c.id)}
                  onSelectComplaint={(cmp) => setSelectedComplaintId(cmp.id)}
                  onNavigate={navigateTo}
                  onSelectDivision={handleSelectDivision}
                  onRecordExport={handleRecordExport}
                />
              )}

              {activeTab === 'smartmeters' && (
                <SmartMeterView
                  consumers={scopedConsumers}
                  divisions={scopedDivisions}
                  transformers={state.transformers}
                  smartMeterTelemetry={state.smartMeterTelemetry}
                  permissions={permissions}
                  currentUser={currentUser}
                  onSelectConsumer={(c) => setSelectedConsumerId(c.id)}
                  onRecordExport={handleRecordExport}
                />
              )}

              {activeTab === 'analytics' && (
                <ConsumptionAnalyticsView
                  consumers={scopedConsumers}
                  complaints={scopedComplaints}
                  divisions={scopedDivisions}
                  transformers={state.transformers}
                  slaConfig={state.slaConfig}
                  profile24h={profile24h}
                  permissions={permissions}
                  currentUser={currentUser}
                  onRecordExport={handleRecordExport}
                />
              )}

              {activeTab === 'complaints' && (
                <ComplaintManagementView
                  complaints={scopedComplaints}
                  consumers={scopedConsumers}
                  divisions={scopedDivisions}
                  slaConfig={state.slaConfig}
                  permissions={permissions}
                  currentUser={currentUser}
                  onSelectComplaint={(cmp) => setSelectedComplaintId(cmp.id)}
                  onSelectConsumerById={(id) => setSelectedConsumerId(id)}
                  onNavigateSubmit={() => navigateTo('submit')}
                  onFieldWorkDone={handleFieldWorkDone}
                  onUpdateSlaConfig={handleUpdateSlaConfig}
                  onRecordExport={handleRecordExport}
                />
              )}

              {activeTab === 'submit' && (
                <ComplaintSubmitView
                  consumers={scopedConsumers}
                  complaints={scopedComplaints}
                  currentUser={currentUser}
                  onCreateComplaint={handleCreateComplaint}
                  onConsumerFeedback={handleConsumerFeedback}
                  onOpenComplaint={(cmp) => setSelectedComplaintId(cmp.id)}
                />
              )}

              {activeTab === 'map' && (
                <GeographicMonitoringView
                  divisions={scopedDivisions}
                  transformers={state.transformers}
                  complaints={scopedComplaints}
                  slaConfig={state.slaConfig}
                  permissions={permissions}
                  currentUser={currentUser}
                  mapsQuotaExceeded={mapsQuotaExceeded}
                  onSelectComplaint={(cmp) => setSelectedComplaintId(cmp.id)}
                  onRecordExport={handleRecordExport}
                />
              )}

              {activeTab === 'divisions' && (
                <DivisionManagementView
                  divisions={scopedDivisions}
                  consumers={scopedConsumers}
                  complaints={scopedComplaints}
                  slaConfig={state.slaConfig}
                  permissions={permissions}
                  currentUser={currentUser}
                  initialSelectedDivisionId={selectedDivisionId}
                  onSelectComplaint={(cmp) => setSelectedComplaintId(cmp.id)}
                  onSelectConsumer={(c) => setSelectedConsumerId(c.id)}
                  onRecordExport={handleRecordExport}
                />
              )}

              {activeTab === 'consumers' && (
                <ConsumerManagementView
                  consumers={scopedConsumers}
                  divisions={scopedDivisions}
                  complaints={scopedComplaints}
                  permissions={permissions}
                  currentUser={currentUser}
                  onSelectConsumer={(c) => setSelectedConsumerId(c.id)}
                  onAddConsumer={handleAddConsumer}
                  onUpdateMeterReading={handleUpdateMeterReading}
                  onRecordExport={handleRecordExport}
                />
              )}

              {activeTab === 'reports' && (
                <ReportsExportView
                  complaints={scopedComplaints}
                  divisions={scopedDivisions}
                  slaConfig={state.slaConfig}
                  currentUser={currentUser}
                  exportHistory={state.exportHistory || []}
                  onRecordExport={handleRecordExport}
                />
              )}

              {activeTab === 'roles' && (
                <AccessRolesView
                  users={state.users}
                  divisions={state.divisions}
                  rolePermissions={state.rolePermissions}
                  currentUser={currentUser}
                  onAddUser={handleAddUser}
                  onUpdateUser={handleUpdateUser}
                  onTogglePermission={handleTogglePermission}
                />
              )}

              {activeTab === 'account' && (
                <AccountSettingsView
                  currentUser={currentUser}
                  divisions={state.divisions}
                  slaConfig={state.slaConfig}
                  apiStatus={apiStatus}
                  onTestConnection={handleTestConnection}
                  onToggleApiMode={handleToggleApiMode}
                  onUpdateProfile={handleUpdateUser}
                  onUpdatePassword={(id, accessKey) => handleUpdateUser(id, { accessKey })}
                  onUpdateSlaConfig={handleUpdateSlaConfig}
                  onResetDemo={handleResetDemo}
                  onLogout={handleLogout}
                />
              )}
            </>
          )}
        </main>
        </div>

      {!embedded && (
        <MobileBottomNav
          activeTab={activeTab}
          onNavigate={navigateTo}
          onLogout={handleLogout}
          permissions={permissions}
          riskCount={summaryStats.mayExceedCount}
          currentUser={currentUser}
          roleName={currentRoleDef.name}
        />
      )}

      {modalConsumer && (
        <ConsumerDetailModal
          consumer={modalConsumer}
          divisions={state.divisions}
          complaints={state.complaints}
          slaConfig={state.slaConfig}
          canEditMeter={Boolean(permissions.manageConsumers)}
          onClose={() => setSelectedConsumerId(null)}
          onOpenComplaint={(cmp) => {
            setSelectedConsumerId(null);
            setSelectedComplaintId(cmp.id);
          }}
        />
      )}

      {modalComplaint && (
        <ComplaintDetailModal
          complaint={modalComplaint}
          divisions={state.divisions}
          slaConfig={state.slaConfig}
          permissions={permissions}
          onClose={() => setSelectedComplaintId(null)}
          onOverrideComplaint={handleOverrideComplaint}
          onFieldWorkDone={handleFieldWorkDone}
          onConsumerFeedback={handleConsumerFeedback}
          onOfficerReview={handleOfficerReview}
          onViewConsumer={(consumerId) => {
            setSelectedComplaintId(null);
            setSelectedConsumerId(consumerId);
          }}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    </div>
  );
}
