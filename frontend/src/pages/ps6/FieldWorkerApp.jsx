import { useState, useMemo, useCallback, useEffect } from 'react';
import '../../styles/ps6/fieldworker-module.css';
import {
  Bell,
  ClipboardList,
  Home,
  LifeBuoy,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  MessageSquareText,
  RotateCcw,
  ShieldCheck,
  User,
  X,
  Zap,
} from 'lucide-react';
import { DEFAULT_AVATAR_URL } from '../../services/fieldWorkerSeedData.js';
import { storageService } from '../../services/fieldWorkerStorageService.js';
import { apiAdapter } from '../../services/fieldWorkerApiAdapter.js';
import { ps6Service } from '../../services/ps6Service.js';
import ThemeToggle from '../../components/ui/ThemeToggle.jsx';
import { calculateWorkSummary, generateId } from '../../utils/fieldWorkerWorkUtils.js';
import ToastContainer from '../../components/ps6/FieldWorkerToast.jsx';
import WorkDetailModal from '../../components/ps6/FieldWorkerWorkDetailModal.jsx';
import NotificationsModal from '../../components/ps6/FieldWorkerNotificationsModal.jsx';
import HomePage from './FieldWorkerHome.jsx';
import ProfilePage from './FieldWorkerProfile.jsx';
import MessagesPage from './FieldWorkerMessages.jsx';
import AssignedWorkPage from './FieldWorkerAssignedWork.jsx';
import LocationPage from './FieldWorkerLocation.jsx';
import WorkConfirmationPage from './FieldWorkerWorkConfirmation.jsx';
import HelpSupportPage from './FieldWorkerHelpSupport.jsx';
import InformDepartmentPage from './FieldWorkerInformDepartment.jsx';
import LoginPage from './FieldWorkerLogin.jsx';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'profile', label: 'Personal Profile', icon: User },
  { id: 'messages', label: 'Important Messages', icon: MessageSquareText },
  { id: 'work', label: 'My Assigned Work', icon: ClipboardList },
  { id: 'location', label: 'Work Location', icon: MapPin },
  { id: 'confirm', label: 'Work Confirmation', icon: ShieldCheck },
  { id: 'support', label: 'Help & Support', icon: LifeBuoy },
  { id: 'report', label: 'Inform Department', icon: Megaphone },
];

const PAGE_TITLES = {
  home: 'Dashboard Overview',
  profile: 'Personal Profile',
  messages: 'Important Messages',
  work: 'My Assigned Work',
  location: 'Work Location',
  confirm: 'Work Confirmation',
  support: 'Help & Support',
  report: 'Inform Department',
};

export default function PortalApp({ embedded = false, page, onNavigate, filter } = {}) {
  const initialSnapshot = useMemo(() => storageService.loadAll(), []);

  const [isAuthenticated, setIsAuthenticated] = useState(
    embedded ? true : initialSnapshot.isAuthenticated
  );
  const [profile, setProfile] = useState(initialSnapshot.profile);
  const [workOrders, setWorkOrders] = useState(initialSnapshot.workOrders);
  const [messages, setMessages] = useState(initialSnapshot.messages);
  const [notifications, setNotifications] = useState(initialSnapshot.notifications);
  const [supportRequests, setSupportRequests] = useState(initialSnapshot.supportRequests);
  const [departmentReports, setDepartmentReports] = useState(initialSnapshot.departmentReports);

  const [activeTab, setActiveTab] = useState(page || 'home');
  const [workFilter, setWorkFilter] = useState(filter || 'All Work');
  const [workViewMode, setWorkViewMode] = useState('list');
  const [selectedWorkId, setSelectedWorkId] = useState(initialSnapshot.workOrders[0]?.id || null);
  const [detailWorkId, setDetailWorkId] = useState(null);
  const [reportTargetWorkId, setReportTargetWorkId] = useState(initialSnapshot.workOrders[0]?.id || '');

  const [notifOpen, setNotifOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  const notify = useCallback((message, type = 'success') => {
    const id = generateId('TST');
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist slices safely via backend-ready apiAdapter (backed by localStorage)
  useEffect(() => {
    apiAdapter.saveAuth(isAuthenticated);
  }, [isAuthenticated]);

  useEffect(() => {
    apiAdapter.saveProfile(profile);
  }, [profile]);

  useEffect(() => {
    const res = apiAdapter.saveWorkOrders(workOrders);
    if (!res.ok) notify(res.error, 'error');
  }, [workOrders, notify]);

  useEffect(() => {
    apiAdapter.saveMessages(messages);
  }, [messages]);

  useEffect(() => {
    apiAdapter.saveNotifications(notifications);
  }, [notifications]);

  useEffect(() => {
    const res = apiAdapter.saveSupportRequests(supportRequests);
    if (!res.ok) notify(res.error, 'error');
  }, [supportRequests, notify]);

  useEffect(() => {
    const res = apiAdapter.saveDepartmentReports(departmentReports);
    if (!res.ok) notify(res.error, 'error');
  }, [departmentReports, notify]);

  const summary = useMemo(() => calculateWorkSummary(workOrders), [workOrders]);

  // Shared PS6 ticket store is the single source of truth. Work orders =
  // tickets assigned to this worker; subscribe() syncs across tabs.
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const workerId = profile?.employeeId || '';
    const mapTicket = (t) => ({
      id: t.id,
      complaintId: t.id,
      title: t.subject || t.category || 'Complaint',
      description: t.description || '',
      category: t.category || 'general',
      consumerId: t.consumer,
      status: t.status === 'solved' || t.worker_confirmed ? 'Completed'
        : t.status === 'assigned' ? 'Assigned' : 'In Progress',
      apiStatus: t.status,
      assignedTo: t.assigned_worker || workerId,
      priority: 'Medium',
      location: 'Demo site',
      createdAt: t.created_at || '',
      remarks: [],
    });
    const apply = (tickets) => {
      const mine = tickets
        .filter((t) => t.assigned_worker === workerId)
        .map(mapTicket);
      setWorkOrders(mine);
    };
    apply(ps6Service.listTickets());
    return ps6Service.subscribe(apply);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, profile?.employeeId]);
  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );
  const unreadMsgCount = useMemo(
    () => messages.filter((m) => !m.read).length,
    [messages]
  );

  // Keep the embedded view in sync with the unified router page / filter props.
  useEffect(() => {
    if (embedded && page && page !== activeTab) {
      setActiveTab(page);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, embedded]);

  useEffect(() => {
    if (embedded) {
      setWorkFilter(filter || 'All Work');
    }
  }, [filter, embedded]);

  const pushNotification = useCallback((type, title, message, targetTab, targetWorkId = null) => {
    const newItem = {
      id: generateId('NTF'),
      type,
      title,
      message,
      timestamp: new Date().toISOString(),
      read: false,
      targetTab,
      targetWorkId,
    };
    setNotifications((prev) => [newItem, ...prev].slice(0, 30));
  }, []);

  const navigate = useCallback((tab, options = {}) => {
    setActiveTab(tab);
    setMoreOpen(false);
    if (tab === 'work') {
      if (options.filter) setWorkFilter(options.filter);
      if (options.viewMode) setWorkViewMode(options.viewMode);
      else if (options.filter) setWorkViewMode('list');
      else if (!options.preserveFilter) setWorkFilter('All Work');
    }
    if (options.workId) {
      setSelectedWorkId(options.workId);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (onNavigate) onNavigate(tab, options);
  }, [onNavigate]);

  const handleAcceptWork = useCallback(
    (workId) => {
      setWorkOrders((prev) =>
        prev.map((w) => {
          if (w.id !== workId || w.status !== 'Assigned') return w;
          return {
            ...w,
            status: 'Accepted',
            remarks: [
              ...w.remarks,
              {
                id: generateId('RMK'),
                author: profile.fullName,
                time: new Date().toISOString(),
                text: 'Job assignment accepted by field worker.',
              },
            ],
          };
        })
      );
      pushNotification(
        'Work Update',
        `Job accepted: ${workId}`,
        'Status updated to ACCEPTED. Proceed to site and start work.',
        'work',
        workId
      );
      notify(`${workId} accepted. Status updated to ACCEPTED.`, 'success');
    },
    [profile.fullName, pushNotification, notify]
  );

  const handleStartWork = useCallback(
    (workId) => {
      setWorkOrders((prev) =>
        prev.map((w) => {
          if (w.id !== workId) return w;
          return {
            ...w,
            status: 'In Progress',
            remarks: [
              ...w.remarks,
              {
                id: generateId('RMK'),
                author: profile.fullName,
                time: new Date().toISOString(),
                text: 'Field work started at complaint site.',
              },
            ],
          };
        })
      );
      pushNotification(
        'Work Update',
        `Work started: ${workId}`,
        'Status updated to IN PROGRESS.',
        'work',
        workId
      );
      notify(`${workId} started. Status updated to IN PROGRESS.`, 'success');
    },
    [profile.fullName, pushNotification, notify]
  );

  const handleAddRemark = useCallback(
    (workId, text) => {
      setWorkOrders((prev) =>
        prev.map((w) => {
          if (w.id !== workId) return w;
          return {
            ...w,
            remarks: [
              ...w.remarks,
              {
                id: generateId('RMK'),
                author: profile.fullName,
                time: new Date().toISOString(),
                text,
              },
            ],
          };
        })
      );
      notify('Work remark saved.', 'success');
    },
    [profile.fullName, notify]
  );

  const handleConfirmComplete = useCallback(
    (workId, completion) => {
      // Shared PS6 store: worker confirmation through ps6Service; subscribe() refreshes.
      // Live mode returns a Promise — fire and forget, subscribe() repaints.
      void Promise.resolve(ps6Service.confirm(workId, 'worker'))
        .catch(() => notify('Could not send confirmation. Please try again.', 'error'));
      setWorkOrders((prev) =>
        prev.map((w) => {
          if (w.id !== workId) return w;
          return {
            ...w,
            status: 'Completed',
            completion,
            remarks: [
              ...w.remarks,
              {
                id: generateId('RMK'),
                author: profile.fullName,
                time: completion.completedAt,
                text: `Work confirmed completed: ${completion.workPerformed}`,
              },
            ],
          };
        })
      );
      pushNotification(
        'Work Completion',
        `Completed: ${workId}`,
        'Completion confirmation and report saved for department review.',
        'confirm',
        workId
      );
      notify(`${workId} confirmed COMPLETED. Report saved.`, 'success');
    },
    [profile.fullName, pushNotification, notify]
  );

  const handleMarkUnable = useCallback(
    (workId, completion) => {
      setWorkOrders((prev) =>
        prev.map((w) => {
          if (w.id !== workId) return w;
          return {
            ...w,
            status: 'Unable to Complete',
            completion,
            remarks: [
              ...w.remarks,
              {
                id: generateId('RMK'),
                author: profile.fullName,
                time: completion.completedAt,
                text: `Unable to complete (${completion.unableReason}): ${completion.remarks}`,
              },
            ],
          };
        })
      );
      pushNotification(
        'Unable to Complete',
        `Issue reported: ${workId}`,
        completion.unableReason,
        'confirm',
        workId
      );
      notify(`${workId} marked Unable to Complete. Issue logged.`, 'warning');
    },
    [profile.fullName, pushNotification, notify]
  );

  const handleMarkMessageRead = useCallback((msgId) => {
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, read: true } : m)));
  }, []);

  const handleMarkAllMessagesRead = useCallback(() => {
    setMessages((prev) => prev.map((m) => ({ ...m, read: true })));
    notify('All department messages marked as read.', 'info');
  }, [notify]);

  const handleMarkNotifRead = useCallback((notifId) => {
    setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, read: true } : n)));
  }, []);

  const handleMarkAllNotifRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    notify('All notifications marked as read.', 'info');
  }, [notify]);

  const handleSubmitSupport = useCallback(
    (req) => {
      setSupportRequests((prev) => [req, ...prev]);
      pushNotification(
        'Support Request',
        `Ticket ${req.id} submitted`,
        `${req.category}: ${req.subject}`,
        'support'
      );
      notify(`Support request ${req.id} submitted successfully.`, 'success');
    },
    [pushNotification, notify]
  );

  const handleSubmitReport = useCallback(
    (report) => {
      setDepartmentReports((prev) => [report, ...prev]);
      pushNotification(
        'Department Report',
        `Report ${report.id} sent`,
        `${report.category} for ${report.workId}`,
        'report'
      );
      notify(`Report ${report.id} submitted to department.`, 'success');
    },
    [pushNotification, notify]
  );

  const handleLogout = () => {
    setMoreOpen(false);
    setIsAuthenticated(false);
    notify('Signed out of local demo session.', 'info');
  };

  const handleResetDemo = async () => {
    const fresh = await apiAdapter.resetDemoData();
    ps6Service.resetDemo();
    setProfile(fresh.profile);
    setWorkOrders(fresh.workOrders);
    setMessages(fresh.messages);
    setNotifications(fresh.notifications);
    setSupportRequests(fresh.supportRequests);
    setDepartmentReports(fresh.departmentReports);
    setSelectedWorkId(fresh.workOrders[0]?.id || null);
    setActiveTab('home');
    setMoreOpen(false);
    notify('Sample demo data reset to defaults.', 'info');
    if (embedded && onNavigate) onNavigate('home');
  };

  const handleOpenNotifTarget = (notif) => {
    if (notif.targetTab === 'urgency') {
      navigate('work', { viewMode: 'urgency' });
      return;
    }
    if (notif.targetWorkId && notif.targetTab === 'work') {
      navigate('work', { filter: 'All Work', viewMode: 'list' });
      setDetailWorkId(notif.targetWorkId);
      return;
    }
    if (notif.targetTab) {
      navigate(notif.targetTab, { workId: notif.targetWorkId || undefined });
    }
  };

  const detailWork = workOrders.find((w) => w.id === detailWorkId) || null;

  if (!embedded && !isAuthenticated) {
    return (
      <div className="module-field-worker">
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        <LoginPage
          profile={profile}
          onLogin={() => {
            setIsAuthenticated(true);
            setActiveTab('home');
            notify(`Welcome back, ${profile.fullName}.`, 'success');
          }}
        />
      </div>
    );
  }

  const isMoreActive = ['profile', 'messages', 'support', 'report'].includes(activeTab);

  return (
    <div className={`module-field-worker${embedded ? ' pm-embedded' : ''}`}>
      <div className="app-shell">
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />

        {/* Desktop Left Sidebar (All 9 required navigation sections) */}
        {!embedded && (
          <aside className="sidebar" aria-label="Primary sidebar navigation">
            <div className="sidebar-brand">
              <span className="brand-mark">
                <img src="/logo.png" alt="Smart Utility Management System logo" />
              </span>
              <div>
                <div className="sidebar-brand-title">Smart Utility Management System</div>
                <div className="sidebar-brand-sub">Field Worker Portal</div>
              </div>
            </div>

            <nav className="sidebar-nav">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                const badge =
                  item.id === 'messages' && unreadMsgCount > 0
                    ? { count: unreadMsgCount, urgent: false }
                    : item.id === 'work' && summary.urgent > 0
                    ? { count: summary.urgent, urgent: true }
                    : null;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`sidebar-link ${isActive ? 'active' : ''}`}
                    onClick={() => navigate(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                    {badge && (
                      <span className={`sidebar-link-count ${badge.urgent ? 'urgent' : ''}`}>
                        {badge.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="sidebar-footer">
              <div className="sidebar-worker">
                <img
                  src={profile.profilePhoto || DEFAULT_AVATAR_URL}
                  alt={profile.fullName}
                  className="sidebar-worker-avatar"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.src = DEFAULT_AVATAR_URL;
                  }}
                />
                <div className="sidebar-worker-meta">
                  <div className="sidebar-worker-name">{profile.fullName}</div>
                  <div className="sidebar-worker-id">{profile.employeeId}</div>
                </div>
              </div>
              <button type="button" className="sidebar-link logout" onClick={handleLogout}>
                <LogOut size={18} />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        )}

        {/* Main Column */}
        <div className="main-wrapper">
          {/* Compact Mobile Top Header */}
          {!embedded && (
            <header className="mobile-topbar">
              <button
                type="button"
                className="mobile-brand"
                onClick={() => navigate('home')}
                aria-label="Go to Home dashboard"
              >
                <span className="brand-mark">
                  <img src="/logo.png" alt="" />
                </span>
                <span>Smart Utility Management System</span>
              </button>

              <div className="mobile-topbar-actions">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setNotifOpen(true)}
                  aria-label={`Notifications, ${unreadNotifCount} unread`}
                >
                  <Bell size={20} />
                  {unreadNotifCount > 0 && <span className="notif-count">{unreadNotifCount}</span>}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => navigate('profile')}
                  aria-label="Open personal profile"
                >
                  <img
                    src={profile.profilePhoto || DEFAULT_AVATAR_URL}
                    alt={profile.fullName}
                    style={{ width: 28, height: 28, borderRadius: 8, objectFit: 'cover' }}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.src = DEFAULT_AVATAR_URL;
                    }}
                  />
                </button>
              </div>
            </header>
          )}

          {/* Desktop Header */}
          {!embedded && (
            <header className="desktop-topbar">
              <div className="desktop-topbar-title">{PAGE_TITLES[activeTab]}</div>
              <div className="desktop-topbar-right">
                <ThemeToggle userId={profile?.id} />
                <button
                  type="button"
                  className="icon-btn icon-btn-bordered"
                  onClick={() => setNotifOpen(true)}
                  aria-label={`Notifications, ${unreadNotifCount} unread`}
                  title="Notifications"
                >
                  <Bell size={18} />
                  {unreadNotifCount > 0 && <span className="notif-count">{unreadNotifCount}</span>}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => navigate('report')}
                >
                  Inform Department
                </button>
              </div>
            </header>
          )}

          {/* Active Page Viewport */}
          <main className="main-content">
          {activeTab === 'home' && (
            <HomePage
              profile={profile}
              workOrders={workOrders}
              messages={messages}
              onNavigate={navigate}
              onViewWorkDetails={(id) => setDetailWorkId(id)}
              onViewLocation={(id) => navigate('location', { workId: id })}
              onAcceptWork={handleAcceptWork}
              onStartWork={handleStartWork}
              onOpenConfirm={(id) => navigate('confirm', { workId: id })}
            />
          )}

          {activeTab === 'profile' && (
            <ProfilePage
              profile={profile}
              onSaveProfile={setProfile}
              onNotify={notify}
            />
          )}

          {activeTab === 'messages' && (
            <MessagesPage
              messages={messages}
              onMarkRead={handleMarkMessageRead}
              onMarkAllRead={handleMarkAllMessagesRead}
            />
          )}

          {activeTab === 'work' && (
            <AssignedWorkPage
              workOrders={workOrders}
              initialFilter={workFilter}
              initialViewMode={workViewMode}
              onViewDetails={(id) => setDetailWorkId(id)}
              onAccept={handleAcceptWork}
              onStart={handleStartWork}
              onConfirm={(id) => navigate('confirm', { workId: id })}
              onViewLocation={(id) => navigate('location', { workId: id })}
            />
          )}

          {activeTab === 'location' && (
            <LocationPage
              workerId={profile?.employeeId}
              workOrders={workOrders}
              selectedWorkId={selectedWorkId}
              onSelectWork={setSelectedWorkId}
              onOpenDetails={(id) => setDetailWorkId(id)}
              onOpenConfirm={(id) => navigate('confirm', { workId: id })}
              onNotify={notify}
            />
          )}

          {activeTab === 'confirm' && (
            <WorkConfirmationPage
              workOrders={workOrders}
              selectedWorkId={selectedWorkId}
              onSelectWork={setSelectedWorkId}
              onConfirmComplete={handleConfirmComplete}
              onMarkUnable={handleMarkUnable}
              onNotify={notify}
            />
          )}

          {activeTab === 'support' && (
            <HelpSupportPage
              profile={profile}
              requests={supportRequests}
              onSubmitRequest={handleSubmitSupport}
              onNotify={notify}
            />
          )}

          {activeTab === 'report' && (
            <InformDepartmentPage
              profile={profile}
              workOrders={workOrders}
              initialWorkId={reportTargetWorkId}
              reports={departmentReports}
              onSubmitReport={handleSubmitReport}
              onNotify={notify}
            />
          )}

          <footer className="portal-footer">
            <span>
              Sample Demo Data · Stored locally in browser · Not connected to a live electricity
              department server
            </span>
            <button type="button" className="btn-text" onClick={handleResetDemo}>
              <RotateCcw size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              Reset Demo Data
            </button>
          </footer>
        </main>
        </div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      {!embedded && (
        <nav className="bottom-nav" aria-label="Mobile bottom navigation">
        <button
          type="button"
          className={`bottom-nav-btn ${activeTab === 'home' ? 'active' : ''}`}
          onClick={() => navigate('home')}
        >
          <Home size={20} />
          <span>Home</span>
        </button>

        <button
          type="button"
          className={`bottom-nav-btn ${activeTab === 'work' ? 'active' : ''}`}
          onClick={() => navigate('work')}
        >
          <ClipboardList size={20} />
          <span>Work</span>
          {summary.urgent > 0 && <span className="bottom-nav-badge">{summary.urgent}</span>}
        </button>

        <button
          type="button"
          className={`bottom-nav-btn ${activeTab === 'location' ? 'active' : ''}`}
          onClick={() => navigate('location')}
        >
          <MapPin size={20} />
          <span>Map</span>
        </button>

        <button
          type="button"
          className={`bottom-nav-btn ${activeTab === 'confirm' ? 'active' : ''}`}
          onClick={() => navigate('confirm')}
        >
          <ShieldCheck size={20} />
          <span>Confirm</span>
        </button>

        <button
          type="button"
          className={`bottom-nav-btn ${isMoreActive || moreOpen ? 'active' : ''}`}
          onClick={() => setMoreOpen(true)}
        >
          <Menu size={20} />
          <span>More</span>
          {unreadMsgCount > 0 && <span className="bottom-nav-badge">{unreadMsgCount}</span>}
        </button>
        </nav>
      )}

      {/* Mobile "More" Bottom Sheet Menu */}
      {!embedded && moreOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="More navigation sections"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="modal-panel">
            <div className="sheet-handle" />
            <div className="modal-header">
              <div>
                <h2 style={{ fontSize: 17 }}>All Portal Sections</h2>
                <p className="section-subtitle">
                  {profile.fullName} · {profile.employeeId}
                </p>
              </div>
              <button
                type="button"
                className="icon-btn icon-btn-bordered"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div className="more-menu-grid">
                <button
                  type="button"
                  className={`more-menu-btn ${activeTab === 'profile' ? 'active' : ''}`}
                  onClick={() => navigate('profile')}
                >
                  <User size={19} />
                  <span>Personal Profile</span>
                </button>
                <button
                  type="button"
                  className={`more-menu-btn ${activeTab === 'messages' ? 'active' : ''}`}
                  onClick={() => navigate('messages')}
                >
                  <MessageSquareText size={19} />
                  <span>Messages {unreadMsgCount > 0 ? `(${unreadMsgCount})` : ''}</span>
                </button>
                <button
                  type="button"
                  className={`more-menu-btn ${activeTab === 'report' ? 'active' : ''}`}
                  onClick={() => navigate('report')}
                >
                  <Megaphone size={19} />
                  <span>Inform Department</span>
                </button>
                <button
                  type="button"
                  className={`more-menu-btn ${activeTab === 'support' ? 'active' : ''}`}
                  onClick={() => navigate('support')}
                >
                  <LifeBuoy size={19} />
                  <span>Help & Support</span>
                </button>
                <button
                  type="button"
                  className="more-menu-btn"
                  onClick={() => navigate('work', { viewMode: 'urgency' })}
                >
                  <Bell size={19} />
                  <span>Urgency & Deadlines</span>
                </button>
                <button type="button" className="more-menu-btn logout" onClick={handleLogout}>
                  <LogOut size={19} />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Work Detail Modal */}
      <WorkDetailModal
        work={detailWork}
        onClose={() => setDetailWorkId(null)}
        onAccept={handleAcceptWork}
        onStart={handleStartWork}
        onAddRemark={handleAddRemark}
        onConfirm={(id) => navigate('confirm', { workId: id })}
        onViewLocation={(id) => navigate('location', { workId: id })}
        onInformDepartment={(id) => {
          setReportTargetWorkId(id);
          navigate('report');
        }}
      />

      {/* Notifications Drawer / Modal */}
      <NotificationsModal
        open={notifOpen}
        notifications={notifications}
        onClose={() => setNotifOpen(false)}
        onMarkRead={handleMarkNotifRead}
        onMarkAllRead={handleMarkAllNotifRead}
        onOpenTarget={handleOpenNotifTarget}
      />
      </div>
    </div>
  );
}
