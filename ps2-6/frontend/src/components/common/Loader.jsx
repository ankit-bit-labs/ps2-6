import { Loader2 } from 'lucide-react';

export function Loader({ label = 'Loading…', size = 20, className = '' }) {
  return (
    <span className={`pm-loader-inline ${className}`.trim()} role="status" aria-live="polite">
      <Loader2 size={size} className="pm-spin" aria-hidden="true" />
      {label ? <span>{label}</span> : null}
    </span>
  );
}

export function PageLoader({ label = 'Loading workspace…' }) {
  return (
    <div className="pm-page-loader" role="status" aria-live="polite">
      <div className="pm-loader-ring" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

export default Loader;
