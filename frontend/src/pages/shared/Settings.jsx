import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  ExternalLink,
  KeyRound,
  Laptop,
  LogOut,
  RotateCcw,
  Settings as SettingsIcon,
  ShieldCheck,
  UserCircle,
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import authService from '../../services/authService.js';
import {
  getWorkspacePrefs,
  resetWorkspacePrefs,
  saveWorkspacePrefs,
  subscribeWorkspacePrefs,
} from '../../services/workspacePrefs.js';
import { ROLES, getRoleMeta } from '../../utils/constants.js';
import { formatDateTime } from '../../utils/formatDate.js';

/**
 * Shared settings page for every role: shell appearance, navigation reset,
 * account shortcuts, remembered-login control and sign out.
 */
export default function Settings() {
  const { user, roleMeta, logout } = useAuth();
  const { toast } = useNotifications();
  const navigate = useNavigate();
  const [prefs, setPrefs] = useState(() => getWorkspacePrefs());

  useEffect(() => subscribeWorkspacePrefs(setPrefs), []);

  if (!user) return null;

  const isAuthority = user.role === ROLES.AUTHORITY;
  const remembered = authService.getRememberedIdentifier();

  const toggleCompact = () => {
    const saved = saveWorkspacePrefs({ ...prefs, compactSidebar: !prefs.compactSidebar });
    setPrefs(saved);
    toast(
      saved.compactSidebar
        ? 'Compact sidebar enabled on desktop.'
        : 'Sidebar restored to full width on desktop.',
      'info',
      { title: 'Appearance updated' }
    );
  };

  const handleResetNavigation = () => {
    const fresh = resetWorkspacePrefs();
    setPrefs(fresh);
    toast('Navigation order and visibility restored to defaults.', 'info', {
      title: 'Navigation reset',
    });
  };

  const handleClearRemembered = () => {
    authService.setRememberedIdentifier('');
    toast('Saved login identifier cleared from this browser.', 'info', {
      title: 'Remembered login forgotten',
    });
  };

  const handleSignOut = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <section className="pm-page">
      <div className="pm-page-head">
        <div className="pm-page-head-copy">
          <span className="pm-eyebrow">
            <SettingsIcon size={14} /> Preferences
          </span>
          <h2>Settings</h2>
          <p>
            Personal preferences for the unified Smart Utility Management System shell. Role and workspace access is
            controlled by the Authority administrator.
          </p>
        </div>
      </div>

      {isAuthority ? (
        <div className="pm-grid-2">
          <div className="pm-card">
            <div className="pm-card-head">
              <div>
                <h3 className="pm-card-title">Administration</h3>
                <p className="pm-card-subtitle">Authority-only management screens.</p>
              </div>
              <span className="pm-kpi-icon">
                <ShieldCheck size={17} />
              </span>
            </div>
            <div className="pm-quick-grid">
              <Link to="/authority/users" className="pm-quick-action">
                <span className="pm-quick-action-icon">
                  <UserCircle size={16} />
                </span>
                <span>User management</span>
              </Link>
              <Link to="/authority/roles" className="pm-quick-action">
                <span className="pm-quick-action-icon">
                  <KeyRound size={16} />
                </span>
                <span>Roles &amp; permissions</span>
              </Link>
              <Link to="/authority/dashboard-management" className="pm-quick-action">
                <span className="pm-quick-action-icon">
                  <Laptop size={16} />
                </span>
                <span>Dashboard management</span>
              </Link>
              <Link to="/authority/system-settings" className="pm-quick-action">
                <span className="pm-quick-action-icon">
                  <SettingsIcon size={16} />
                </span>
                <span>System settings</span>
              </Link>
            </div>
          </div>

          <div className="pm-card">
            <div className="pm-card-head">
              <div>
                <h3 className="pm-card-title">System-wide controls</h3>
                <p className="pm-card-subtitle">Reset demo datasets stored in this browser.</p>
              </div>
            </div>
            <p className="pm-alert">
              <ShieldCheck size={16} aria-hidden="true" />
              <span>
                Module demo data, unified accounts, role permissions and factory resets live in
                System Settings.
              </span>
            </p>
            <div style={{ marginTop: 14 }}>
              <Link to="/authority/system-settings" className="pm-btn pm-btn--secondary pm-btn--md">
                <span>Open System Settings</span>
                <ExternalLink size={15} />
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="pm-card">
          <div className="pm-card-head">
            <div>
              <h3 className="pm-card-title">Your workspace access</h3>
              <p className="pm-card-subtitle">
                Your role determines which dashboards and pages you can open.
              </p>
            </div>
            <span className="pm-kpi-icon" style={{ color: roleMeta?.color }}>
              <ShieldCheck size={17} />
            </span>
          </div>
          <dl className="pm-kv-list">
            <div className="pm-kv">
              <dt>Role</dt>
              <dd>{roleMeta?.label || getRoleMeta(user.role).label}</dd>
            </div>
            <div className="pm-kv">
              <dt>Home dashboard</dt>
              <dd className="pm-mono">{roleMeta?.dashboardPath || getRoleMeta(user.role).dashboardPath}</dd>
            </div>
            <div className="pm-kv">
              <dt>Workspace</dt>
              <dd>{getRoleMeta(user.role).description}</dd>
            </div>
          </dl>
          <p className="pm-alert" style={{ marginTop: 14 }}>
            <ShieldCheck size={16} aria-hidden="true" />
            <span>
              Need access to another dashboard? Ask an Authority / Super Admin to update your role
              from User Management.
            </span>
          </p>
        </div>
      )}

      <div className="pm-grid-2">
        <div className="pm-card">
          <div className="pm-card-head">
            <div>
              <h3 className="pm-card-title">Appearance &amp; navigation</h3>
              <p className="pm-card-subtitle">Applied to the unified shell in this browser.</p>
            </div>
            <span className="pm-kpi-icon" style={{ color: 'var(--pm-warning)' }}>
              <Laptop size={17} />
            </span>
          </div>

          <div className="pm-settings-row">
            <div className="pm-settings-row-copy">
              <strong>Compact sidebar (desktop)</strong>
              <p>Collapse navigation into an icon rail on screens wider than 1180px.</p>
            </div>
            <div className="pm-settings-row-actions">
              <button
                type="button"
                className={`pm-toggle${prefs.compactSidebar ? ' is-on' : ''}`}
                role="switch"
                aria-checked={prefs.compactSidebar}
                onClick={toggleCompact}
              >
                <span className="pm-toggle-track">
                  <span className="pm-toggle-thumb" />
                </span>
                <span>{prefs.compactSidebar ? 'Compact' : 'Expanded'}</span>
              </button>
            </div>
          </div>

          <div className="pm-settings-row">
            <div className="pm-settings-row-copy">
              <strong>Navigation defaults</strong>
              <p>Restore the default dashboard order and visibility.</p>
            </div>
            <div className="pm-settings-row-actions">
              <Button variant="secondary" size="sm" icon={RotateCcw} onClick={handleResetNavigation}>
                Reset navigation
              </Button>
            </div>
          </div>
        </div>

        <div className="pm-card">
          <div className="pm-card-head">
            <div>
              <h3 className="pm-card-title">Account &amp; security</h3>
              <p className="pm-card-subtitle">
                Signed in as {user.fullName} · {roleMeta?.label || user.role}
              </p>
            </div>
            <span className="pm-kpi-icon tone-info">
              <KeyRound size={17} />
            </span>
          </div>

          <dl className="pm-kv-list">
            <div className="pm-kv">
              <dt>Email</dt>
              <dd>{user.email}</dd>
            </div>
            <div className="pm-kv">
              <dt>Username</dt>
              <dd className="pm-mono">{user.username}</dd>
            </div>
            <div className="pm-kv">
              <dt>Password updated</dt>
              <dd>{formatDateTime(user.passwordUpdatedAt || user.updatedAt)}</dd>
            </div>
            <div className="pm-kv">
              <dt>Remembered login</dt>
              <dd>{remembered || 'Not saved'}</dd>
            </div>
          </dl>

          <div className="pm-settings-row" style={{ marginTop: 8 }}>
            <div className="pm-settings-row-copy">
              <strong>Profile &amp; password</strong>
              <p>Edit your details or change the password used at login.</p>
            </div>
            <div className="pm-settings-row-actions">
              <Link to="/profile" className="pm-btn pm-btn--ghost pm-btn--sm">
                <UserCircle size={15} />
                <span>Open profile</span>
              </Link>
            </div>
          </div>

          <div className="pm-settings-row">
            <div className="pm-settings-row-copy">
              <strong>Remembered login identifier</strong>
              <p>Remove the email or username pre-filled on the login screen.</p>
            </div>
            <div className="pm-settings-row-actions">
              <Button
                variant="secondary"
                size="sm"
                icon={Bell}
                onClick={handleClearRemembered}
                disabled={!remembered}
              >
                Forget
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="pm-card">
        <div className="pm-card-head">
          <div>
            <h3 className="pm-card-title">Session</h3>
            <p className="pm-card-subtitle">
              Signing out ends this browser session and returns to the unified login page.
            </p>
          </div>
        </div>
        <div className="pm-form-actions">
          <Button variant="danger" icon={LogOut} onClick={handleSignOut}>
            Sign out
          </Button>
          <Link to="/communication" className="pm-btn pm-btn--ghost pm-btn--md">
            <Bell size={17} />
            <span>Open communication</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
