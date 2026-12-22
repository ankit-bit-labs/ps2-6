import { useEffect, useState } from 'react';
import { isLiveMode, apiRequest } from '../../services/api.js';

/**
 * Startup health check: when live mode is configured but the FastAPI backend
 * is unreachable, show a clear banner so demo/live data is never silently
 * mixed on one screen.
 */
export default function ApiStatusBanner() {
  const [state, setState] = useState('checking'); // checking | ok | down

  useEffect(() => {
    if (!isLiveMode()) {
      setState('demo');
      return undefined;
    }
    let alive = true;
    apiRequest('/health')
      .then(() => { if (alive) setState('ok'); })
      .catch(() => { if (alive) setState('down'); });
    return () => { alive = false; };
  }, []);

  if (state === 'ok' || state === 'checking') return null;

  const demoMode = state === 'demo';
  return (
    <div
      role="status"
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 10000,
        background: 'var(--pm-surface-2, #1b2a4a)',
        color: 'var(--pm-text, #e8eefb)',
        borderBottom: '1px solid var(--pm-border, #33415e)',
        padding: '6px 14px', fontSize: 13, textAlign: 'center',
        fontFamily: 'inherit',
      }}
    >
      {demoMode
        ? 'Demo mode — backend API is not configured. All data is synthetic.'
        : 'Backend API unreachable — some screens may show demo data. Live features are disabled until it is back.'}
    </div>
  );
}
