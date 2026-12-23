import { useState } from 'react';
import { Zap, LogIn } from 'lucide-react';
import { HERO_SUBSTATION_URL } from '../../services/fieldWorkerSeedData.js';

export default function LoginPage({ profile, onLogin }) {
  const [employeeId, setEmployeeId] = useState(profile.employeeId);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (
      employeeId.trim().toUpperCase() === profile.employeeId.toUpperCase() &&
      password === profile.demoPassword
    ) {
      setError('');
      onLogin();
    } else {
      setError(
        `Invalid credentials. Use demo Employee ID "${profile.employeeId}" and password "${profile.demoPassword}".`
      );
    }
  };

  return (
    <div className="login-shell">
      <img
        src={HERO_SUBSTATION_URL}
        alt="Electrical substation background"
        className="login-bg"
        referrerPolicy="no-referrer"
      />
      <div className="login-scrim" aria-hidden="true" />

      <div className="login-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="brand-mark" style={{ width: 42, height: 42 }}>
            <img src="/logo.png" alt="Smart Utility Management System logo" />
          </span>
          <div>
            <h1 style={{ fontSize: 17, lineHeight: 1.25 }}>Smart Utility Management System</h1>
            <p style={{ fontSize: 13, color: 'var(--pm-muted)' }}>Field Worker Portal</p>
          </div>
        </div>

        <p style={{ fontSize: 13, color: 'var(--pm-text-soft)' }}>
          You have been signed out of the local demo session. Sign back in to continue managing your
          assigned work.
        </p>

        {error && (
          <div className="notice-banner red" role="alert">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-field">
            <label className="form-label" htmlFor="login-emp-id">
              Employee ID
            </label>
            <input
              id="login-emp-id"
              className="form-input mono"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="login-pass">
              Password
            </label>
            <input
              id="login-pass"
              type="password"
              className="form-input"
              placeholder="Enter demo password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
            <LogIn size={16} />
            Sign In to Portal
          </button>
        </form>

        <div
          style={{
            borderTop: '1px solid color-mix(in srgb, var(--pm-border) 14%, transparent)',
            paddingTop: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <p className="form-hint">
            Demo Credentials: <span className="mono">{profile.employeeId}</span> /{' '}
            <span className="mono">{profile.demoPassword}</span>
          </p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onLogin}>
            Quick Resume Demo Session
          </button>
        </div>
      </div>
    </div>
  );
}
