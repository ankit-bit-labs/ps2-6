import {
  CheckCircleIcon,
  AlertTriangleIcon,
  InfoIcon,
  CloseIcon,
} from './ConsumerIcons.jsx';

export default function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div className="toast-container" aria-live="polite" aria-atomic="true">
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success'
            ? CheckCircleIcon
            : toast.type === 'warning' || toast.type === 'error'
              ? AlertTriangleIcon
              : InfoIcon;
        return (
          <div key={toast.id} className={`toast ${toast.type || 'info'}`}>
            <span className="toast-icon" style={{ marginTop: '1px', flexShrink: 0 }}>
              <Icon size={17} />
            </span>
            <span className="toast-message">{toast.message}</span>
            <button
              type="button"
              className="toast-dismiss"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
            >
              <CloseIcon size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
