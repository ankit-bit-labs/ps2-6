import { AlertTriangle, BellRing, CheckCircle2, Info, Pin, Reply, X, XCircle } from 'lucide-react';
import { formatDateTime, relativeTime } from '../../utils/formatDate.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import {
  NOTIFICATION_CATEGORY_LABELS,
  PRIORITIES,
  isPinnedEmergency,
} from '../../services/communicationService.js';

const toneIcon = {
  success: CheckCircle2,
  info: Info,
  warning: AlertTriangle,
  error: XCircle,
  danger: XCircle,
};

export function ToastViewport() {
  const { toasts, dismissToast } = useNotifications();
  if (!toasts.length) return null;
  return (
    <div className="pm-toast-viewport" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => {
        const Icon = toneIcon[toast.type] || Info;
        return (
          <div key={toast.id} className={`pm-toast pm-toast--${toast.type || 'info'}`} role="status">
            <Icon size={18} className="pm-toast-icon" />
            <div className="pm-toast-body">
              {toast.title && <div className="pm-toast-title">{toast.title}</div>}
              <div className="pm-toast-message">{toast.message}</div>
            </div>
            <button
              type="button"
              className="pm-toast-close"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function NotificationItem({ notification, onMarkRead, onDelete, onReply, compact = false }) {
  const priority = PRIORITIES[notification.priority] || PRIORITIES.information;
  const pinned = isPinnedEmergency(notification);
  const Icon = toneIcon[notification.priority ? priority.type : notification.type] || BellRing;
  const timeLabel = relativeTime(notification.createdAt);
  const categoryLabel = NOTIFICATION_CATEGORY_LABELS[notification.category] || '';
  return (
    <div
      className={`pm-notification-item ${notification.read ? 'is-read' : 'is-unread'} ${
        pinned ? 'is-pinned' : ''
      } ${compact ? 'is-compact' : ''}`}
    >
      <span className={`pm-notification-icon tone-${priority.tone}`}>
        <Icon size={16} />
      </span>
      <div className="pm-notification-copy">
        <div className="pm-notification-title-row">
          <strong>{notification.title}</strong>
          <span className={`pm-priority-badge is-${priority.id}`}>{priority.label}</span>
          {pinned ? (
            <span className="pm-priority-badge is-pinned">
              <Pin size={11} aria-hidden="true" /> Pinned
            </span>
          ) : null}
          {!notification.read && <span className="pm-unread-dot" aria-label="Unread" />}
        </div>
        <div className="pm-notification-meta">
          <span className="pm-notification-sender">{notification.senderName || 'Smart Utility Management System'}</span>
          <span className="pm-notification-dept">{notification.department}</span>
          {categoryLabel ? <span className="pm-notification-category">{categoryLabel}</span> : null}
          <span className="pm-notification-time" title={formatDateTime(notification.createdAt)}>
            {timeLabel}
          </span>
        </div>
        <p>{notification.message}</p>
      </div>
      <div className="pm-notification-actions">
        {onReply && (
          <button
            type="button"
            className="pm-icon-btn"
            title="Reply"
            aria-label={`Reply to ${notification.title}`}
            onClick={() => onReply(notification)}
          >
            <Reply size={15} />
          </button>
        )}
        {!notification.read && onMarkRead && (
          <button
            type="button"
            className="pm-icon-btn"
            title={pinned ? 'Acknowledge emergency' : 'Mark as read'}
            aria-label={pinned ? 'Acknowledge emergency' : 'Mark as read'}
            onClick={() => onMarkRead(notification.id)}
          >
            <CheckCircle2 size={15} />
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            className="pm-icon-btn"
            title={pinned ? 'Acknowledge this Emergency message before deleting it' : 'Delete notification'}
            aria-label="Delete notification"
            disabled={pinned}
            onClick={() => onDelete(notification.id)}
          >
            <X size={15} />
          </button>
        )}
      </div>
    </div>
  );
}

export default ToastViewport;
