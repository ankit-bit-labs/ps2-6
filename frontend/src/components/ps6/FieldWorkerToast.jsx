import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export default function ToastContainer({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="toast-container" role="status" aria-live="polite">
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'error'
            ? AlertTriangle
            : toast.type === 'warning'
            ? AlertTriangle
            : toast.type === 'info'
            ? Info
            : CheckCircle2;
        const iconColor =
          toast.type === 'error'
            ? 'var(--pm-danger)'
            : toast.type === 'warning'
            ? 'var(--pm-warning)'
            : toast.type === 'info'
            ? 'var(--pm-info)'
            : 'var(--pm-success)';

        return (
          <div key={toast.id} className={`toast ${toast.type || 'success'}`}>
            <Icon size={18} color={iconColor} style={{ flexShrink: 0 }} />
            <span style={{ flex: 1 }}>{toast.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              style={{ color: 'var(--pm-border)', display: 'inline-flex', padding: 4 }}
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
