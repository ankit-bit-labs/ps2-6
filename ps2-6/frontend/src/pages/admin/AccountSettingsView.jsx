import { useState, useEffect } from 'react';
import { IconLogout, IconRefresh, IconShield } from '../../components/admin/Icons.jsx';
import { ROLE_DEFINITIONS } from '../../services/authorityDemoData.js';
import { getInitials } from '../../utils/authority/calculations.js';

export function AccountSettingsView({
  currentUser,
  divisions,
  slaConfig,
  apiStatus,
  onTestConnection,
  onToggleApiMode,
  onUpdateProfile,
  onUpdatePassword,
  onUpdateSlaConfig,
  onResetDemo,
  onLogout,
}) {
  const [profile, setProfile] = useState({
    fullName: currentUser.fullName,
    designation: currentUser.designation,
    department: currentUser.department,
    email: currentUser.email,
    mobile: currentUser.mobile,
  });

  const [pwd, setPwd] = useState({ current: '', next: '', confirm: '' });
  const [pwdError, setPwdError] = useState('');
  const [slaDraft, setSlaDraft] = useState(slaConfig);

  useEffect(() => {
    setProfile({
      fullName: currentUser.fullName,
      designation: currentUser.designation,
      department: currentUser.department,
      email: currentUser.email,
      mobile: currentUser.mobile,
    });
  }, [currentUser]);

  const roleName = ROLE_DEFINITIONS.find((r) => r.id === currentUser.role)?.name || currentUser.role;
  const divisionName =
    currentUser.divisionId === 'ALL'
      ? 'All Divisions'
      : divisions.find((d) => d.id === currentUser.divisionId)?.name || currentUser.divisionId;

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (!profile.fullName.trim() || !profile.email.trim()) return;
    onUpdateProfile(currentUser.id, profile);
  };

  const handleSavePassword = (e) => {
    e.preventDefault();
    if (pwd.current !== currentUser.accessKey) {
      setPwdError('Current access key does not match.');
      return;
    }
    if (pwd.next.length < 4) {
      setPwdError('New access key must be at least 4 characters.');
      return;
    }
    if (pwd.next !== pwd.confirm) {
      setPwdError('New access key and confirmation do not match.');
      return;
    }
    setPwdError('');
    onUpdatePassword(currentUser.id, pwd.next);
    setPwd({ current: '', next: '', confirm: '' });
  };

  const handleSaveSla = (e) => {
    e.preventDefault();
    onUpdateSlaConfig({
      approachingHours: Number(slaDraft.approachingHours) || 4,
      assumed: true,
      Critical: Number(slaDraft.Critical) || 2,
      High: Number(slaDraft.High) || 6,
      Medium: Number(slaDraft.Medium) || 16,
      Low: Number(slaDraft.Low) || 36,
    });
  };

  return (
    <div className="animate-view">
      <div className="page-header">
        <div>
          <h1>Account &amp; Settings</h1>
          <p>Manage your profile, API adapter mode (Backend / Mock fallback), and SLA warning threshold.</p>
        </div>
        <button type="button" className="btn btn-danger" onClick={onLogout}>
          <IconLogout size={15} />
          Logout
        </button>
      </div>

      {/* Profile Summary Header */}
      <section className="glass-card" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
          <div className="user-avatar-sm" style={{ width: 64, height: 64, borderRadius: 16, fontSize: 22 }}>
            {getInitials(currentUser.fullName)}
          </div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <h2 style={{ fontSize: 21 }}>{currentUser.fullName}</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, marginTop: 2 }}>
              {currentUser.designation} · {currentUser.department}
            </p>
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 8, fontSize: 12 }}>
              <span className="status-text blue">
                <IconShield size={14} />
                {roleName}
              </span>
              <span className="mono" style={{ color: 'var(--text-muted)' }}>ID: {currentUser.employeeId}</span>
              <span style={{ color: 'var(--text-muted)' }}>Division: {divisionName}</span>
            </div>
          </div>
        </div>
      </section>

      {/* API Adapter Mode & Connection Test Panel */}
      <section className="glass-card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">API Adapter &amp; Backend Connection</h2>
            <p className="card-subtitle">
              Single shared adapter (<span className="mono">src/services/apiAdapter.js</span>) — defaults to Backend with automatic Mock fallback.
            </p>
          </div>
          <span
            className={`status-text ${
              apiStatus?.connectionStatus === 'connected'
                ? 'green'
                : apiStatus?.connectionStatus === 'offline_fallback'
                ? 'yellow'
                : 'blue'
            }`}
          >
            <span
              className={`status-square ${
                apiStatus?.connectionStatus === 'connected'
                  ? 'green'
                  : apiStatus?.connectionStatus === 'offline_fallback'
                  ? 'yellow'
                  : 'blue'
              }`}
            />
            {apiStatus?.connectionStatus || 'mock'}
          </span>
        </div>

        <div className="kv-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginBottom: 14 }}>
          <div>
            <div className="kv-label">Base URL (env)</div>
            <div className="kv-value mono" style={{ fontSize: 12 }}>{apiStatus?.baseUrl}</div>
          </div>
          <div>
            <div className="kv-label">Active Mode</div>
            <div className="kv-value mono">{apiStatus?.activeMode}</div>
          </div>
          <div>
            <div className="kv-label">Last Status / Error</div>
            <div className="kv-value" style={{ fontSize: 12 }}>
              {apiStatus?.lastError || 'Ready'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={onTestConnection}>
            Test Connection (/health)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${apiStatus?.activeMode === 'backend' ? 'btn-secondary' : 'btn-ghost'}`}
            onClick={() => onToggleApiMode('backend')}
          >
            Use Backend Mode
          </button>
          <button
            type="button"
            className={`btn btn-sm ${apiStatus?.activeMode === 'mock' ? 'btn-secondary' : 'btn-ghost'}`}
            onClick={() => onToggleApiMode('mock')}
          >
            Use Mock Mode
          </button>
        </div>
      </section>

      <section className="grid-2">
        {/* Editable Personal Details */}
        <form className="glass-card" onSubmit={handleSaveProfile}>
          <div className="card-header">
            <div>
              <h2 className="card-title">Personal &amp; Department Details</h2>
              <p className="card-subtitle">Fictional demo account details persisted locally</p>
            </div>
          </div>
          <div className="form-grid">
            <div className="form-field full">
              <label className="form-label" htmlFor="acc-name">Full Name</label>
              <input id="acc-name" className="input" value={profile.fullName} onChange={(e) => setProfile((s) => ({ ...s, fullName: e.target.value }))} required />
            </div>
            <div className="form-field">
              <label className="form-label">Employee ID</label>
              <input className="input mono" value={currentUser.employeeId} disabled />
            </div>
            <div className="form-field">
              <label className="form-label">Assigned Division</label>
              <input className="input" value={divisionName} disabled />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="acc-des">Designation</label>
              <input id="acc-des" className="input" value={profile.designation} onChange={(e) => setProfile((s) => ({ ...s, designation: e.target.value }))} />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="acc-dept">Department</label>
              <input id="acc-dept" className="input" value={profile.department} onChange={(e) => setProfile((s) => ({ ...s, department: e.target.value }))} />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="acc-email">Email Address</label>
              <input id="acc-email" type="email" className="input" value={profile.email} onChange={(e) => setProfile((s) => ({ ...s, email: e.target.value }))} required />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="acc-mob">Demo Phone</label>
              <input id="acc-mob" className="input mono" value={profile.mobile} onChange={(e) => setProfile((s) => ({ ...s, mobile: e.target.value }))} />
            </div>
          </div>
          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary">Save Profile Changes</button>
          </div>
        </form>

        {/* Change Access Key & SLA Preferences */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <form className="glass-card" onSubmit={handleSavePassword}>
            <div className="card-header">
              <div>
                <h2 className="card-title">Change Access Key</h2>
                <p className="card-subtitle">Update your local credential</p>
              </div>
            </div>
            <div className="form-grid">
              <div className="form-field full">
                <label className="form-label" htmlFor="pwd-cur">Current Access Key</label>
                <input id="pwd-cur" type="password" className="input" value={pwd.current} onChange={(e) => setPwd((s) => ({ ...s, current: e.target.value }))} required />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="pwd-new">New Access Key</label>
                <input id="pwd-new" type="password" className="input" value={pwd.next} onChange={(e) => setPwd((s) => ({ ...s, next: e.target.value }))} required />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="pwd-con">Confirm Access Key</label>
                <input id="pwd-con" type="password" className="input" value={pwd.confirm} onChange={(e) => setPwd((s) => ({ ...s, confirm: e.target.value }))} required />
              </div>
            </div>
            {pwdError && (
              <p style={{ color: 'var(--pm-danger)', fontSize: 12.5, marginTop: 8 }} role="alert">
                {pwdError}
              </p>
            )}
            <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-secondary">Update Access Key</button>
            </div>
          </form>

          <form className="glass-card" onSubmit={handleSaveSla}>
            <div className="card-header">
              <div>
                <h2 className="card-title">SLA Warning Threshold (assumed)</h2>
                <p className="card-subtitle">Defaults to 4 hours (assumed)</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div className="form-field" style={{ flex: 1, minWidth: 160 }}>
                <label className="form-label" htmlFor="acc-sla-warn">Approaching Warning (hours — assumed)</label>
                <input
                  id="acc-sla-warn"
                  type="number"
                  min="1"
                  max="168"
                  className="input mono"
                  value={slaDraft.approachingHours}
                  onChange={(e) => setSlaDraft((s) => ({ ...s, approachingHours: e.target.value }))}
                />
              </div>
              <button type="submit" className="btn btn-primary">Save</button>
              <button type="button" className="btn btn-secondary" onClick={onResetDemo}>
                <IconRefresh size={14} />
                Reset Demo Data
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
