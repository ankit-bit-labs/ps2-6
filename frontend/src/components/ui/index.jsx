import { useEffect } from 'react';
import './ui.css';

/** PageHeader: title, optional description + breadcrumb, actions slot right. */
export default function PageHeader({ title, description, breadcrumb, actions }) {
  return (
    <header className="ui-page-header">
      <div className="ui-page-header-text">
        {breadcrumb ? <nav className="ui-breadcrumb">{breadcrumb}</nav> : null}
        <h1 className="ui-page-title">{title}</h1>
        {description ? <p className="ui-page-desc">{description}</p> : null}
      </div>
      {actions ? <div className="ui-page-actions">{actions}</div> : null}
    </header>
  );
}

/** Card: flat surface, 1px border, 8px radius, one soft shadow. */
export function Card({ children, className = '', padded = true }) {
  return <section className={`ui-card ${padded ? 'ui-card-pad' : ''} ${className}`.trim()}>{children}</section>;
}

/** StatCard: label, big tabular number, helper line, optional tone. */
export function StatCard({ label, value, helper, tone = 'default', icon }) {
  return (
    <div className={`ui-stat ${tone !== 'default' ? `ui-stat-${tone}` : ''}`}>
      <div className="ui-stat-top">
        <span className="ui-stat-label">{label}</span>
        {icon}
      </div>
      <div className="ui-stat-value tnum">{value}</div>
      {helper ? <div className="ui-stat-helper">{helper}</div> : null}
    </div>
  );
}

const BADGE_TONES = ['default', 'info', 'success', 'warning', 'danger', 'violet', 'accent'];
/** Badge: small status pill. tone: default|info|success|warning|danger|violet|accent */
export function Badge({ children, tone = 'default', dot = false }) {
  const t = BADGE_TONES.includes(tone) ? tone : 'default';
  return <span className={`ui-badge ui-badge-${t}`}>{dot ? <i className="ui-badge-dot" /> : null}{children}</span>;
}

/** Button: primary|secondary|ghost|danger, sizes sm|md. */
export function Button({ children, variant = 'primary', size = 'md', className = '', ...rest }) {
  return (
    <button type="button" className={`ui-btn ui-btn-${variant} ui-btn-${size} ${className}`.trim()} {...rest}>
      {children}
    </button>
  );
}

/** Input with label. */
export function Input({ label, id, className = '', ...rest }) {
  const input = <input id={id} className={`ui-input ${className}`.trim()} {...rest} />;
  if (!label) return input;
  return (
    <label className="ui-field" htmlFor={id}>
      <span className="ui-field-label">{label}</span>
      {input}
    </label>
  );
}

/** Select with label. */
export function Select({ label, id, className = '', children, ...rest }) {
  const sel = <select id={id} className={`ui-select ${className}`.trim()} {...rest}>{children}</select>;
  if (!label) return sel;
  return (
    <label className="ui-field" htmlFor={id}>
      <span className="ui-field-label">{label}</span>
      {sel}
    </label>
  );
}

/** Textarea with label. */
export function Textarea({ label, id, className = '', ...rest }) {
  const ta = <textarea id={id} className={`ui-textarea ${className}`.trim()} {...rest} />;
  if (!label) return ta;
  return (
    <label className="ui-field" htmlFor={id}>
      <span className="ui-field-label">{label}</span>
      {ta}
    </label>
  );
}

/** Tabs: [{key,label}] + activeKey + onChange. */
export function Tabs({ tabs, activeKey, onChange }) {
  return (
    <div className="ui-tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={t.key === activeKey}
          className={`ui-tab ${t.key === activeKey ? 'is-active' : ''}`}
          onClick={() => onChange?.(t.key)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** EmptyState: icon, one line, optional action. */
export function EmptyState({ icon, title, description, action }) {
  return (
    <div className="ui-empty">
      {icon ? <div className="ui-empty-icon">{icon}</div> : null}
      <p className="ui-empty-title">{title}</p>
      {description ? <p className="ui-empty-desc">{description}</p> : null}
      {action ? <div className="ui-empty-action">{action}</div> : null}
    </div>
  );
}

/** DataTable: dense table, sticky header, row hover. columns: [{key,label,align,render}] */
export function DataTable({ columns, rows, rowKey = 'id', onRowClick, empty }) {
  if (!rows?.length) {
    return empty || <EmptyState title="No records" description="Nothing to show yet." />;
  }
  return (
    <div className="ui-table-wrap">
      <table className="ui-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={c.align === 'right' ? 'is-right' : c.align === 'center' ? 'is-center' : ''}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[rowKey]} className={onRowClick ? 'is-clickable' : ''} onClick={onRowClick ? () => onRowClick(row) : undefined}>
              {columns.map((c) => (
                <td key={c.key} className={c.align === 'right' ? 'is-right tnum' : c.align === 'center' ? 'is-center' : ''}>
                  {c.render ? c.render(row[c.key], row) : row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Modal: overlay + panel, esc/backdrop close. */
export function Modal({ open, onClose, title, children, footer, wide = false }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="ui-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className={`ui-modal ${wide ? 'ui-modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        {title ? <div className="ui-modal-head"><h2 className="ui-modal-title">{title}</h2></div> : null}
        <div className="ui-modal-body">{children}</div>
        {footer ? <div className="ui-modal-foot">{footer}</div> : null}
      </div>
    </div>
  );
}
