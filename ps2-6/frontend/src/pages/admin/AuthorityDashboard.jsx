import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  KeyRound,
  PanelsTopLeft,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import MiniBarChart from '../../components/charts/MiniBarChart.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import authService from '../../services/authService.js';
import {
  ACCOUNT_STATUS,
  ROLE_META,
  ROLE_ORDER,
  ROLES,
  WORKSPACES,
  getRoleMeta,
} from '../../utils/constants.js';
import { getIcon } from '../../utils/iconMap.js';
import { formatDate, getInitials } from '../../utils/formatDate.js';

const MODULE_ORDER = ['authority', 'analytics', 'consumer', 'fieldWorker', 'grievanceAgent'];

/**
 * Unified Authority overview (`/authority/overview`).
 * Cross-module command center that complements the legacy Authority dashboard
 * (`/authority/dashboard`) without replacing it.
 */
export default function AuthorityDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState(() => authService.getAccounts());

  useEffect(() => {
    const refresh = () => setAccounts(authService.getAccounts());
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);

  const stats = useMemo(() => {
    const active = accounts.filter((a) => a.status === ACCOUNT_STATUS.ACTIVE).length;
    const inactive = accounts.length - active;
    const admins = accounts.filter((a) => a.role === ROLES.AUTHORITY).length;
    return { total: accounts.length, active, inactive, admins };
  }, [accounts]);

  const roleChart = useMemo(
    () =>
      ROLE_ORDER.map((role) => ({
        label: ROLE_META[role].shortLabel,
        value: accounts.filter((a) => a.role === role).length,
        color: ROLE_META[role].color,
      })),
    [accounts]
  );

  const recentAccounts = useMemo(
    () =>
      [...accounts]
        .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0))
        .slice(0, 5),
    [accounts]
  );

  const modules = useMemo(
    () =>
      MODULE_ORDER.map((id) => WORKSPACES[id]).filter(Boolean),
    []
  );

  return (
    <section className="pm-page">
      <div className="pm-page-head">
        <div className="pm-page-head-copy">
          <span className="pm-eyebrow">
            <Activity size={14} /> Unified overview
          </span>
          <h2>Welcome back, {user?.fullName?.split(' ')[0] || 'Authority'}</h2>
          <p>
            One command center for every Smart Utility Management System workspace. Jump into any dashboard, manage
            accounts and tune role permissions without signing in again.
          </p>
        </div>
        <div className="pm-page-actions">
          <Button icon={UserPlus} onClick={() => navigate('/authority/users')}>
            Manage users
          </Button>
          <Button variant="secondary" icon={ShieldCheck} onClick={() => navigate('/authority/roles')}>
            Roles &amp; permissions
          </Button>
        </div>
      </div>

      <div className="pm-kpi-grid">
        <div className="pm-kpi">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">Total accounts</span>
            <span className="pm-kpi-icon" style={{ color: 'var(--pm-info)' }}>
              <Users size={17} />
            </span>
          </div>
          <div className="pm-kpi-value">{stats.total}</div>
          <div className="pm-kpi-meta">Across all five roles</div>
        </div>
        <div className="pm-kpi">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">Active accounts</span>
            <span className="pm-kpi-icon" style={{ color: 'var(--pm-success)' }}>
              <ShieldCheck size={17} />
            </span>
          </div>
          <div className="pm-kpi-value">{stats.active}</div>
          <div className="pm-kpi-meta">{stats.inactive} deactivated</div>
        </div>
        <div className="pm-kpi">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">Dashboard modules</span>
            <span className="pm-kpi-icon" style={{ color: 'var(--pm-warning)' }}>
              <PanelsTopLeft size={17} />
            </span>
          </div>
          <div className="pm-kpi-value">{modules.length}</div>
          <div className="pm-kpi-meta">Switched from one sidebar</div>
        </div>
        <div className="pm-kpi">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">Authority admins</span>
            <span className="pm-kpi-icon" style={{ color: 'var(--pm-violet)' }}>
              <KeyRound size={17} />
            </span>
          </div>
          <div className="pm-kpi-value">{stats.admins}</div>
          <div className="pm-kpi-meta">At least one stays active</div>
        </div>
      </div>

      <div className="pm-grid-main-side">
        <div className="pm-card">
          <div className="pm-card-head">
            <div>
              <h3 className="pm-card-title">All dashboard modules</h3>
              <p className="pm-card-subtitle">
                Open any migrated dashboard in place — your session carries across modules.
              </p>
            </div>
            <Link to="/authority/dashboard-management" className="pm-btn pm-btn--ghost pm-btn--sm">
              <PanelsTopLeft size={15} />
              <span>Customise</span>
            </Link>
          </div>

          <div className="pm-module-grid">
            {modules.map((ws) => {
              const Icon = getIcon(ws.icon);
              const roleLabels = ws.allowedRoles.map((r) => getRoleMeta(r).shortLabel).join(' · ');
              return (
                <Link
                  key={ws.id}
                  to={ws.homePath}
                  className="pm-module-card"
                  style={{ '--ws-accent': ws.accent }}
                >
                  <div className="pm-module-card-top">
                    <span className="pm-module-card-icon">
                      <Icon size={18} />
                    </span>
                    <span className="pm-module-card-copy">
                      <strong>{ws.label}</strong>
                      <small>{ws.subtitle}</small>
                    </span>
                  </div>
                  <p className="pm-module-card-desc">{ws.description}</p>
                  <div className="pm-module-card-meta">
                    <span>{ws.homePath}</span>
                    <span>
                      {roleLabels} <ArrowRight size={13} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="pm-profile-stack">
          <div className="pm-card">
            <div className="pm-card-head">
              <div>
                <h3 className="pm-card-title">Recent accounts</h3>
                <p className="pm-card-subtitle">Latest profile or password updates.</p>
              </div>
              <Link to="/authority/users" className="pm-btn pm-btn--ghost pm-btn--sm">
                <span>View all</span>
              </Link>
            </div>
            <div className="pm-mini-list">
              {recentAccounts.map((account) => (
                <div className="pm-mini-row" key={account.id}>
                  <span
                    className={`pm-avatar pm-avatar--sm${
                      account.role === ROLES.AUTHORITY ? '' : ' pm-avatar--role'
                    }`}
                  >
                    {getInitials(account.fullName)}
                  </span>
                  <span className="pm-mini-row-copy">
                    <strong>{account.fullName}</strong>
                    <small>{account.email}</small>
                  </span>
                  <span className="pm-chip">{getRoleMeta(account.role).shortLabel}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pm-card">
            <div className="pm-card-head">
              <div>
                <h3 className="pm-card-title">Accounts by role</h3>
                <p className="pm-card-subtitle">Distribution of unified logins.</p>
              </div>
            </div>
            <MiniBarChart data={roleChart} height={150} valueFormatter={(v) => String(v)} />
          </div>
        </div>
      </div>

      <div className="pm-grid-2">
        <div className="pm-card">
          <div className="pm-card-head">
            <div>
              <h3 className="pm-card-title">Administration shortcuts</h3>
              <p className="pm-card-subtitle">Everything a Super Admin needs, one click away.</p>
            </div>
          </div>
          <div className="pm-quick-grid">
            <Link to="/authority/users" className="pm-quick-action">
              <span className="pm-quick-action-icon">
                <Users size={16} />
              </span>
              <span>User accounts</span>
            </Link>
            <Link to="/authority/roles" className="pm-quick-action">
              <span className="pm-quick-action-icon">
                <KeyRound size={16} />
              </span>
              <span>Role permissions</span>
            </Link>
            <Link to="/authority/dashboard-management" className="pm-quick-action">
              <span className="pm-quick-action-icon">
                <PanelsTopLeft size={16} />
              </span>
              <span>Dashboard navigation</span>
            </Link>
            <Link to="/authority/system-settings" className="pm-quick-action">
              <span className="pm-quick-action-icon">
                <Settings size={16} />
              </span>
              <span>System settings</span>
            </Link>
            <Link to="/analytics/dashboard" className="pm-quick-action">
              <span className="pm-quick-action-icon">
                <BarChart3 size={16} />
              </span>
              <span>Open Analytics</span>
            </Link>
            <Link to="/grievance/dashboard" className="pm-quick-action">
              <span className="pm-quick-action-icon">
                <Activity size={16} />
              </span>
              <span>Open Grievance</span>
            </Link>
          </div>
        </div>

        <div className="pm-card">
          <div className="pm-card-head">
            <div>
              <h3 className="pm-card-title">Demo workspace notice</h3>
              <p className="pm-card-subtitle">What is stored in this browser.</p>
            </div>
          </div>
          <p className="pm-alert">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>
              Accounts, passwords, roles and module records are kept in <strong>localStorage</strong>{' '}
              for this frontend demo. Role checks are UX guards only; a production build must verify
              sessions and permissions on the server.
            </span>
          </p>
          <ul className="pm-list" style={{ marginTop: 12 }}>
            <li>Signed in as {user?.fullName} · {getRoleMeta(user?.role).label}</li>
            <li>Seeded accounts were last refreshed on {formatDate('2026-12-01')} (demo data).</li>
            <li>Reset module demo data anytime from System Settings.</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
