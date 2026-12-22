import { X, Bell, CheckCheck } from 'lucide-react';
import { formatDateTime } from '../../utils/fieldWorkerWorkUtils.js';

export default function NotificationsModal({
  open,
  notifications,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onOpenTarget,
}) {
  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notifications-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel" style={{ maxWidth: 540 }}>
        <div className="sheet-handle" />
        <div className="modal-header">
          <div>
            <h2 id="notifications-title" style={{ fontSize: 18 }}>
              Notifications
            </h2>
            <p className="section-subtitle">
              {unreadCount} unread {unreadCount === 1 ? 'alert' : 'alerts'}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {unreadCount > 0 && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={onMarkAllRead}>
                <CheckCheck size={15} />
                Mark all read
              </button>
            )}
            <button
              type="button"
              className="icon-btn icon-btn-bordered"
              onClick={onClose}
              aria-label="Close notifications"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          {notifications.length === 0 ? (
            <div className="empty-state">
              <Bell size={28} />
              <h3>All caught up</h3>
              <p>No notifications to display right now.</p>
            </div>
          ) : (
            <div className="divider-list">
              {notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    onMarkRead(n.id);
                    onOpenTarget(n);
                    onClose();
                  }}
                  className={`divider-item ${!n.read ? 'unread-row' : ''}`}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div className="meta-row" style={{ width: '100%', justifyContent: 'space-between' }}>
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: !n.read ? 'var(--pm-info)' : 'var(--pm-muted)',
                      }}
                    >
                      {n.type} {!n.read ? '· New' : ''}
                    </span>
                    <span className="tabular" style={{ fontSize: 12 }}>
                      {formatDateTime(n.timestamp)}
                    </span>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--pm-sidebar-text-active)' }}>{n.title}</div>
                  <div style={{ fontSize: 13, color: 'var(--pm-text-soft)' }}>{n.message}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
