import { useMemo, useState } from 'react';
import { Bell, BellRing, CheckCheck, Eraser, PlusCircle } from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import { NotificationItem } from '../../components/common/Notification.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
];

/**
 * Shared notification center backed by NotificationContext. Notifications are
 * scoped per account and persisted in localStorage for the frontend demo.
 */
export default function Notifications() {
  const { user } = useAuth();
  const {
    notifications,
    unreadCount,
    markRead,
    markAllRead,
    deleteNotification,
    clearRead,
    addNotification,
    toast,
  } = useNotifications();
  const [tab, setTab] = useState('all');

  const readCount = notifications.length - unreadCount;

  const visible = useMemo(
    () => (tab === 'unread' ? notifications.filter((item) => !item.read) : notifications),
    [notifications, tab]
  );

  const handleMarkAll = () => {
    if (!unreadCount) {
      toast('Everything is already marked as read.', 'info');
      return;
    }
    markAllRead();
    toast('All notifications marked as read.', 'success', { title: 'Inbox updated' });
  };

  const handleClearRead = () => {
    if (!readCount) {
      toast('There are no read notifications to clear.', 'info');
      return;
    }
    clearRead();
    toast(`${readCount} read notification(s) cleared.`, 'info', { title: 'Inbox cleaned' });
  };

  const handleDelete = (id) => {
    deleteNotification(id);
    toast('Notification removed.', 'info');
  };

  const handleAddTest = () => {
    addNotification({
      userId: user?.id,
      title: 'Test alert from the notification center',
      message:
        'This demo notification confirms the unified notification store is working for your account.',
      type: 'info',
    });
    setTab('all');
    toast('Test notification added to your inbox.', 'success', { title: 'Notification created' });
  };

  return (
    <section className="pm-page">
      <div className="pm-page-head">
        <div className="pm-page-head-copy">
          <span className="pm-eyebrow">
            <Bell size={14} /> Notification center
          </span>
          <h2>Notifications</h2>
          <p>
            Alerts for {user?.fullName || 'your account'} across the unified workspace — billing
            updates, account changes and demo actions.
          </p>
        </div>
        <div className="pm-page-actions">
          <Button variant="secondary" icon={PlusCircle} onClick={handleAddTest}>
            Add test alert
          </Button>
          <Button variant="primary" icon={CheckCheck} onClick={handleMarkAll} disabled={!unreadCount}>
            Mark all read
          </Button>
        </div>
      </div>

      <div className="pm-card">
        <div className="pm-notif-summary">
          <div className="pm-filter-tabs" role="tablist" aria-label="Filter notifications">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                className={`pm-filter-tab${tab === item.id ? ' is-active' : ''}`}
                onClick={() => setTab(item.id)}
              >
                {item.label}
                <span className="pm-filter-tab-count">
                  {item.id === 'all' ? notifications.length : unreadCount}
                </span>
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="pm-toolbar-count">
              {unreadCount} unread · {notifications.length} total
            </span>
            <Button variant="ghost" size="sm" icon={Eraser} onClick={handleClearRead} disabled={!readCount}>
              Clear read
            </Button>
          </div>
        </div>

        <div className="pm-notif-list" style={{ marginTop: 14 }}>
          {visible.length ? (
            visible.map((item) => (
              <NotificationItem
                key={item.id}
                notification={item}
                onMarkRead={markRead}
                onDelete={handleDelete}
              />
            ))
          ) : (
            <div className="pm-empty">
              <span className="pm-empty-icon">
                <BellRing size={22} />
              </span>
              <strong>{tab === 'unread' ? 'No unread notifications' : 'Your inbox is empty'}</strong>
              <p>
                {tab === 'unread'
                  ? 'Switch to “All” to review earlier notifications.'
                  : 'New alerts will appear here as you work across the dashboards.'}
              </p>
            </div>
          )}
        </div>
      </div>

      <p className="pm-alert">
        <Bell size={16} aria-hidden="true" />
        <span>
          Each seeded account receives its own welcome alerts. Notifications are stored locally in
          this browser; a backend can replace NotificationContext with a push/API feed later.
        </span>
      </p>
    </section>
  );
}
