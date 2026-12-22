import { useState, useEffect, useMemo, useCallback } from 'react';
import '../../styles/ps2/consumer-module.css';
import Sidebar from '../../components/ps2/ConsumerSidebar.jsx';
import TopBar from '../../components/ps2/ConsumerTopBar.jsx';
import BottomNav from '../../components/ps2/ConsumerBottomNav.jsx';
import MeterUpdateModal from '../../components/ps2/ConsumerMeterUpdateModal.jsx';
import LogoutModal from '../../components/ps2/ConsumerLogoutModal.jsx';
import ToastContainer from '../../components/ps2/ConsumerToastContainer.jsx';
import SkeletonLoader from '../../components/ps2/ConsumerSkeletonLoader.jsx';
import { BoltIcon } from '../../components/ps2/ConsumerIcons.jsx';

import HomePage from './ConsumerHome.jsx';
import ConsumptionPage from './ConsumerConsumption.jsx';
import NotificationsPage from './ConsumerNotifications.jsx';
import AccountPage from './ConsumerAccount.jsx';
import HelpSupportPage from './ConsumerHelpSupport.jsx';
import LanguagePage from './ConsumerLanguage.jsx';

import { TRANSLATIONS } from '../../services/consumerTranslations.js';
import { apiAdapter } from '../../services/consumerApiAdapter.js';
import { ps6Service } from '../../services/ps6Service.js';
import { formatNumber } from '../../utils/consumerBilling.js';

export default function App({ embedded = false, page, onNavigate } = {}) {
  const [activePage, setActivePage] = useState(page || 'home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isHydrating, setIsHydrating] = useState(true);
  const [isLoadingPage, setIsLoadingPage] = useState(false);
  const [isMeterModalOpen, setIsMeterModalOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isLoggedOut, setIsLoggedOut] = useState(false);
  const [toasts, setToasts] = useState([]);

  // Single unified state hydrated exclusively through apiAdapter.js
  const [profile, setProfile] = useState(null);
  const [divisions, setDivisions] = useState([]);
  const [transformers, setTransformers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [channels, setChannels] = useState([]);
  const [tariffCategories, setTariffCategories] = useState([]);
  const [meter, setMeter] = useState(null);
  const [smartMeter, setSmartMeter] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [language, setLanguage] = useState('en');

  const pushToast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Hydrate ALL data via the single shared apiAdapter.js
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await apiAdapter.fetchPortalState();
        const smart = await apiAdapter.fetchSmartMeterAnalytics(data.profile.id);
        if (!active) return;
        setProfile(data.profile);
        setDivisions(data.divisions);
        setTransformers(data.transformers);
        setEmployees(data.employees);
        setChannels(data.channels);
        setTariffCategories(data.tariffCategories);
        setMeter(data.meter);
        setSmartMeter(smart);
        setNotifications(data.notifications);
        setComplaints(data.complaints);
        setLanguage(data.language);
      } catch (err) {
        if (!active) return;
        pushToast(err.message || 'Could not load portal data.', 'error');
      } finally {
        if (active) setIsHydrating(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [pushToast]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  // Keep the embedded view in sync with the unified router page prop.
  useEffect(() => {
    if (embedded && page && page !== activePage) {
      setActivePage(page);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, embedded]);

  const t = useMemo(() => TRANSLATIONS[language] || TRANSLATIONS.en, [language]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const handleNavigate = (pageId) => {
    if (pageId === activePage) return;
    setIsLoadingPage(true);
    setActivePage(pageId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (onNavigate) onNavigate(pageId);
    window.setTimeout(() => {
      setIsLoadingPage(false);
    }, 160);
  };

  // All writes routed through apiAdapter.js
  const handleSaveMeterReading = async (newReading, newDate) => {
    try {
      const result = await apiAdapter.submitMeterReading(profile.id, {
        reading: newReading,
        date: newDate,
      });
      if (result.meter) setMeter(result.meter);
      if (result.notifications) setNotifications(result.notifications);
      pushToast(
        `Meter reading updated to ${formatNumber(newReading, newReading % 1 === 0 ? 0 : 1)} kWh.`,
        'success'
      );
    } catch (err) {
      pushToast(err.message || 'Failed to save meter reading.', 'error');
    }
  };

  const handleToggleConnectionStatus = async () => {
    const nextStatus = profile.status === 'Active' ? 'Inactive' : 'Active';
    try {
      const updated = await apiAdapter.updateConnectionStatus(profile.id, nextStatus);
      setProfile(updated);
      pushToast(`Demo connection status set to ${nextStatus}.`, 'info');
    } catch (err) {
      pushToast(err.message || 'Failed to update connection status.', 'error');
    }
  };

  const handleMarkReadToggle = async (id) => {
    try {
      const updated = await apiAdapter.toggleNotificationRead(id);
      setNotifications(updated);
    } catch (err) {
      pushToast(err.message || 'Failed to update notification.', 'error');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const updated = await apiAdapter.markAllNotificationsRead();
      setNotifications(updated);
      pushToast('All notifications marked as read.', 'success');
    } catch (err) {
      pushToast(err.message || 'Failed to update notifications.', 'error');
    }
  };

  const handleDeleteNotification = async (id) => {
    try {
      const updated = await apiAdapter.deleteNotification(id);
      setNotifications(updated);
      pushToast('Notification deleted.', 'info');
    } catch (err) {
      pushToast(err.message || 'Failed to delete notification.', 'error');
    }
  };

  const handleSaveProfile = async (updates) => {
    try {
      const updated = await apiAdapter.updateProfile(profile.id, updates);
      setProfile(updated);
      pushToast(t.account.profileSavedToast, 'success');
    } catch (err) {
      pushToast(err.message || 'Failed to update profile.', 'error');
    }
  };

  const handlePasswordUpdated = async (payload) => {
    try {
      const updated = await apiAdapter.changePassword(profile.id, payload);
      setProfile(updated);
      pushToast(t.account.passwordSavedToast, 'success');
    } catch (err) {
      pushToast(err.message || 'Failed to update password.', 'error');
    }
  };

  const handleSubmitComplaint = async (payload) => {
    try {
      const result = await apiAdapter.createComplaint(payload);
      setComplaints(result.complaints);
      setNotifications(result.notifications);
      pushToast(
        result.record.isFallenWire
          ? `URGENT Fallen wire ticket ${result.record.id} dispatched (P1 Critical).`
          : `Complaint ${result.record.id} submitted.`,
        result.record.isFallenWire ? 'warning' : 'success'
      );
      return result.record.id;
    } catch (err) {
      pushToast(err.message || 'Failed to submit complaint.', 'error');
      return null;
    }
  };

  const handleOverrideTriage = async (complaintId, overrideDraft) => {
    try {
      const updated = await apiAdapter.overrideComplaintTriage(
        complaintId,
        overrideDraft,
        'EMP-201'
      );
      setComplaints(updated);
      pushToast(`Agent override saved for ${complaintId}.`, 'info');
    } catch (err) {
      pushToast(err.message || 'Failed to save override.', 'error');
    }
  };

  const handleWorkerMarkDone = async (complaintId, employeeId, note) => {
    try {
      const updated = await apiAdapter.workerMarkWorkDone(complaintId, employeeId, note);
      setComplaints(updated);
      const target = updated.find((c) => c.id === complaintId);
      pushToast(
        target?.status === 'resolved'
          ? `${complaintId} marked Resolved (both confirmed).`
          : `Work done marked by ${employeeId}. Awaiting consumer confirmation.`,
        'success'
      );
    } catch (err) {
      pushToast(err.message || 'Failed to update work status.', 'error');
    }
  };

  const handleConsumerSolved = async (complaintId, consumerId) => {
    try {
      const updated = await apiAdapter.consumerConfirmSolved(complaintId, consumerId);
      setComplaints(updated);
      const target = updated.find((c) => c.id === complaintId);
      pushToast(
        target?.status === 'resolved'
          ? `${complaintId} confirmed Resolved.`
          : `Marked Solved. Waiting for field worker "Work done" confirmation.`,
        'success'
      );
    } catch (err) {
      pushToast(err.message || 'Failed to confirm closure.', 'error');
    }
  };

  const handleConsumerNotFixed = async (complaintId, reason) => {
    try {
      const result = await apiAdapter.consumerMarkNotFixed(complaintId, profile.id, reason);
      setComplaints(result.complaints);
      setNotifications(result.notifications);
      pushToast(`${complaintId} reopened and escalated.`, 'warning');
    } catch (err) {
      pushToast(err.message || 'Failed to reopen complaint.', 'error');
    }
  };

  const handleSaveLanguage = async (langCode) => {
    try {
      const saved = await apiAdapter.saveLanguagePreference(langCode);
      setLanguage(saved);
      const nextT = TRANSLATIONS[saved] || TRANSLATIONS.en;
      pushToast(nextT.language.savedToast, 'success');
    } catch (err) {
      pushToast(err.message || 'Failed to save language preference.', 'error');
    }
  };

  const handleResetDemo = async () => {
    const defaults = await apiAdapter.resetDemoData();
    ps6Service.resetDemo();
    const smart = await apiAdapter.fetchSmartMeterAnalytics(defaults.profile.id);
    setProfile(defaults.profile);
    setDivisions(defaults.divisions);
    setTransformers(defaults.transformers);
    setEmployees(defaults.employees);
    setChannels(defaults.channels);
    setTariffCategories(defaults.tariffCategories);
    setMeter(defaults.meter);
    setSmartMeter(smart);
    setNotifications(defaults.notifications);
    setComplaints(defaults.complaints);
    setLanguage(defaults.language);
    pushToast('Demo data restored to initial canonical defaults.', 'info');
  };

  const handleConfirmLogout = async () => {
    try {
      await apiAdapter.logoutSession();
    } catch {
      // still end local session view
    }
    setIsLogoutModalOpen(false);
    setIsLoggedOut(true);
  };

  if (isHydrating || !profile || !meter) {
    return (
      <div className="module-consumer">
        <div className="content-container" style={{ paddingTop: '48px' }}>
          <SkeletonLoader />
        </div>
      </div>
    );
  }

  if (isLoggedOut && !embedded) {
    return (
      <div className="module-consumer">
        <div className="signed-out-screen animate-fade">
          <div className="glass-card signed-out-card">
            <div className="brand-mark" style={{ width: '52px', height: '52px' }}>
              <BoltIcon size={26} />
            </div>
            <h1 style={{ fontSize: '1.45rem' }}>{t.logout.signedOutTitle}</h1>
            <p style={{ fontSize: '0.92rem', lineHeight: 1.6 }}>{t.logout.signedOutDesc}</p>
            <button
              type="button"
              className="btn btn-primary"
              style={{ marginTop: '8px', width: '100%' }}
              onClick={() => {
                setIsLoggedOut(false);
                setActivePage('home');
              }}
            >
              {t.logout.signInAgain}
            </button>
          </div>
          <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        </div>
      </div>
    );
  }

  return (
    <div className={`module-consumer${embedded ? ' pm-embedded' : ''}`}>
      <div className="app-shell">
        {!embedded && (
          <Sidebar
            activePage={activePage}
            onNavigate={handleNavigate}
            onRequestLogout={() => setIsLogoutModalOpen(true)}
            unreadCount={unreadCount}
            profile={profile}
            t={t}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
          />
        )}

        <div className="main-wrapper">
          {!embedded && (
            <TopBar
              activePage={activePage}
              onNavigate={handleNavigate}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              unreadCount={unreadCount}
              language={language}
              profile={profile}
              t={t}
            />
          )}

          <main className="content-container">
          {isLoadingPage ? (
            <SkeletonLoader />
          ) : activePage === 'home' ? (
            <HomePage
              profile={profile}
              meter={meter}
              notifications={notifications}
              language={language}
              onNavigate={handleNavigate}
              onOpenMeterModal={() => setIsMeterModalOpen(true)}
              onToggleConnectionStatus={handleToggleConnectionStatus}
              t={t}
            />
          ) : activePage === 'consumption' ? (
            <ConsumptionPage
              profile={profile}
              meter={meter}
              smartMeter={smartMeter}
              language={language}
              t={t}
            />
          ) : activePage === 'notifications' ? (
            <NotificationsPage
              notifications={notifications}
              language={language}
              onMarkReadToggle={handleMarkReadToggle}
              onMarkAllRead={handleMarkAllRead}
              onDeleteNotification={handleDeleteNotification}
              t={t}
            />
          ) : activePage === 'account' ? (
            <AccountPage
              profile={profile}
              language={language}
              onSaveProfile={handleSaveProfile}
              onPasswordUpdated={handlePasswordUpdated}
              t={t}
            />
          ) : activePage === 'support' ? (
            <HelpSupportPage
              profile={profile}
              divisions={divisions}
              transformers={transformers}
              employees={employees}
              channels={channels}
              tariffCategories={tariffCategories}
              complaints={complaints}
              language={language}
              onSubmitComplaint={handleSubmitComplaint}
              onOverrideTriage={handleOverrideTriage}
              onWorkerMarkDone={handleWorkerMarkDone}
              onConsumerSolved={handleConsumerSolved}
              onConsumerNotFixed={handleConsumerNotFixed}
              t={t}
            />
          ) : (
            <LanguagePage
              language={language}
              onSaveLanguage={handleSaveLanguage}
              t={t}
            />
          )}
        </main>

        <footer className="portal-footer">
          <span>{t.footerDisclaimer}</span>
          <button type="button" className="btn-link" onClick={handleResetDemo}>
            {t.resetDemo}
          </button>
        </footer>
        </div>

        {!embedded && (
          <BottomNav
            activePage={activePage}
            onNavigate={handleNavigate}
            onOpenMoreMenu={() => setMobileMenuOpen(true)}
            unreadCount={unreadCount}
            t={t}
          />
        )}

        <MeterUpdateModal
          isOpen={isMeterModalOpen}
          onClose={() => setIsMeterModalOpen(false)}
          meter={meter}
          onSave={handleSaveMeterReading}
          language={language}
          t={t}
        />

        {!embedded && (
          <LogoutModal
            isOpen={isLogoutModalOpen}
            onCancel={() => setIsLogoutModalOpen(false)}
            onConfirm={handleConfirmLogout}
            t={t}
          />
        )}

        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    </div>
  );
}
