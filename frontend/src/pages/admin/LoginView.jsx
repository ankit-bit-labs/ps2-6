import { useState } from 'react';
import { IconShield } from '../../components/admin/Icons.jsx';
import { ROLE_DEFINITIONS } from '../../services/authorityDemoData.js';

export function LoginView({ users, apiStatus, onLogin, onTestConnection }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isBackendConnected = apiStatus?.connectionStatus === 'connected';
  const showQuickRoles = !isBackendConnected;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onLogin({ email: email.trim(), password });
    } catch (err) {
      setError(err?.message || 'Invalid credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickUsers = showQuickRoles
    ? ROLE_DEFINITIONS.map((role) => ({
        role,
        user: users.find((u) => u.role === role.id && u.status === 'Active'),
      })).filter((entry) => Boolean(entry.user))
    : [];

  return (
    <div className="login-page">
      <div className="login-shell">
        <div className="login-hero">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
              <div className="brand-mark" style={{ width: 44, height: 44 }}>
                <img src="/logo.png" alt="Smart Utility Management System logo" />
              </div>
              <div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 800, lineHeight: 1.25 }}>
                  Smart Utility Management System
                </div>
                <div style={{ fontSize: 12, color: 'var(--accent-blue)' }}>
                  Authority Management Portal
                </div>
              </div>
            </div>

            <h1 style={{ fontSize: 'clamp(1.6rem, 2.8vw, 2.2rem)', lineHeight: 1.2, marginBottom: 14 }}>
              Odisha Smart Meter Pilot — Operations Portal
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6 }}>
              Monitor 1,091 smart meters, review 15-minute load telemetry and October demand estimates,
              triage complaints with Safety-lane routing and dual-confirmation closure, and export
              alias-only reports.
            </p>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 12,
              background: 'color-mix(in srgb, var(--pm-info) 8%, transparent)',
              border: '1px solid color-mix(in srgb, var(--pm-info) 24%, transparent)',
              fontSize: 12,
              color: 'var(--pm-text)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <IconShield size={18} />
              <span>
                {isBackendConnected ? (
                  <><strong>BACKEND LIVE:</strong> Connected to FastAPI API.</>
                ) : (
                  <><strong>SAMPLE DATA FALLBACK:</strong> Backend offline — running local mock adapter.</>
                )}
              </span>
            </div>
            {onTestConnection && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={onTestConnection}>
                Test API
              </button>
            )}
          </div>
        </div>

        <div className="login-form-panel">
          <div>
            <h2 style={{ fontSize: 22 }}>Portal Sign In</h2>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              {isBackendConnected
                ? 'Enter your account email and password to continue.'
                : 'Sign in with your account credentials or choose a local preview role below.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-field">
              <label className="form-label" htmlFor="login-email">Email Address</label>
              <input
                id="login-email"
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.test"
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                required
              />
            </div>

            {error && (
              <div style={{ fontSize: 12.5, color: 'var(--pm-danger)' }} role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-primary" style={{ height: 42 }} disabled={submitting}>
              {submitting ? 'Signing In...' : 'Sign In to Portal'}
            </button>
          </form>

          {quickUsers.length > 0 && (
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 8, fontWeight: 600 }}>
                Local Preview Role Access (Offline Fallback)
              </div>
              <div className="demo-role-grid">
                {quickUsers.map(({ role, user }) => (
                  <button
                    key={role.id}
                    type="button"
                    className="demo-role-btn"
                    onClick={() => onLogin({ userId: user.id })}
                  >
                    <div className="demo-role-btn-title">{role.name}</div>
                    <div className="demo-role-btn-sub">{user.fullName}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
