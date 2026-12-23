import { CloseIcon, LogoutIcon } from './ConsumerIcons.jsx';

export default function LogoutModal({ isOpen, onCancel, onConfirm, t }) {
  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-modal-title"
      onClick={onCancel}
    >
      <div className="modal-panel" style={{ maxWidth: '440px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="kpi-icon red">
              <LogoutIcon size={18} />
            </div>
            <h2 id="logout-modal-title" className="modal-title">
              {t.logout.dialogTitle}
            </h2>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onCancel}
            aria-label={t.logout.cancel}
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <p style={{ fontSize: '0.92rem', lineHeight: 1.6, marginBottom: '22px' }}>
          {t.logout.dialogMessage}
        </p>

        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            {t.logout.cancel}
          </button>
          <button type="button" className="btn btn-danger" onClick={onConfirm}>
            <LogoutIcon size={16} />
            {t.logout.confirm}
          </button>
        </div>
      </div>
    </div>
  );
}
