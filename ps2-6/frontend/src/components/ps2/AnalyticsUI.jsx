import React, { useState } from "react";
import { X, Info, AlertTriangle } from "lucide-react";

export function KpiCard({ label, value, unit, note, noteTone, icon: Icon, iconTone = "blue" }) {
  return (
    <div className="glass-card kpi-card">
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        {Icon && (
          <div className={`kpi-icon-box ${iconTone}`}>
            <Icon size={18} />
          </div>
        )}
      </div>
      <div className="kpi-value">
        {value}
        {unit && <span className="kpi-unit">{unit}</span>}
      </div>
      {note && <div className={`kpi-note ${noteTone || ""}`}>{note}</div>}
    </div>
  );
}

export function DataNotice({ children, variant = "info" }) {
  const Icon = variant === "warn" ? AlertTriangle : Info;
  return (
    <div className={`data-notice ${variant === "warn" ? "warn" : ""}`} role="note">
      <Icon size={15} style={{ flexShrink: 0 }} />
      <span>{children}</span>
    </div>
  );
}

export function Modal({ title, subtitle, onClose, footer, children }) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 style={{ fontSize: 18, fontWeight: 700 }}>{title}</h3>
            {subtitle && (
              <p className="card-subtitle" style={{ marginTop: 4 }}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>
        <div>{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function SafeAvatar({ src, name = "User", size = 44 }) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join("");

  return (
    <div className="avatar-frame" style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}>
      {!failed && src ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <span>{initials || "PM"}</span>
      )}
    </div>
  );
}

export function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.tone || "info"}`}>
          <span>{t.message}</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ padding: "2px 6px", minHeight: 26 }}
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss notification"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
