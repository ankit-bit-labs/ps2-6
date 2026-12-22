import { CheckCircle2, Info, AlertTriangle, XCircle, X, BellRing } from 'lucide-react';
import { relativeTime } from '../../utils/formatDate.js';
import { useNotifications } from '../../hooks/useNotifications.js';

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

export function NotificationItem({ notification, onMarkRead, onDelete, compact = false }) {
  const Icon = toneIcon[notification.type] || BellRing;
  return (
    <div
      className={`pm-notification-item ${notification.read ? 'is-read' : 'is-unread'} ${
        compact ? 'is-compact' : ''
      }`}
    >
      <span className={`pm-notification-icon tone-${notification.type || 'info'}`}>
        <Icon size={16} />
      </span>
      <div className="pm-notification-copy">
        <div className="pm-notification-title-row">
          <strong>{notification.title}</strong>
          {!notification.read && <span className="pm-unread-dot" aria-label="Unread" />}
        </div>
        <p>{notification.message}</p>
        <span className="pm-notification-time">{relativeTime(notification.createdAt)}</span>
      </div>
      <div className="pm-notification-actions">
        {!notification.read && onMarkRead && (
          <button
            type="button"
            className="pm-icon-btn"
            title="Mark as read"
            aria-label="Mark as read"
            onClick={() => onMarkRead(notification.id)}
          >
            <CheckCircle2 size={15} />
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            className="pm-icon-btn"
            title="Delete notification"
            aria-label="Delete notification"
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
