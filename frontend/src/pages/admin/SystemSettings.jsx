import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Database,
  Laptop,
  RefreshCw,
  RotateCcw,
  Server,
  Settings as SettingsIcon,
  ShieldAlert,
  TriangleAlert,
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import { getApiBaseUrl, isApiConfigured } from '../../services/api.js';
import authService from '../../services/authService.js';
import { resetAllModuleDemoData } from '../../services/unifiedServices.js';
import {
  getWorkspacePrefs,
  resetWorkspacePrefs,
  saveWorkspacePrefs,
  subscribeWorkspacePrefs,
} from '../../services/workspacePrefs.js';
import { APP_NAME, APP_TAGLINE, ROLES, getRoleMeta } from '../../utils/constants.js';

export default function SystemSettings() {
  const { user } = useAuth();
  const { toast } = useNotifications();
  const navigate = useNavigate();
  const [prefs, setPrefs] = useState(() => getWorkspacePrefs());
  const [confirmAction, setConfirmAction] = useState(null); // 'modules' | 'auth'
  const [working, setWorking] = useState(false);

  useEffect(() => subscribeWorkspacePrefs(setPrefs), []);

  const accounts = authService.getAccounts();
  const apiConfigured = isApiConfigured();
  const apiBase = getApiBaseUrl();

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

  const handleResetWorkspace = () => {
    const fresh = resetWorkspacePrefs();
    setPrefs(fresh);
    toast('Workspace switcher order and visibility restored.', 'info', {
      title: 'Navigation reset',
    });
  };

  const handleConfirm = async () => {
    setWorking(true);
    try {
      if (confirmAction === 'modules') {
        resetAllModuleDemoData();
        toast('Module demo data cleared. Reloading dashboards…', 'success', {
          title: 'Demo data reset',
        });
        setConfirmAction(null);
        setTimeout(() => window.location.reload(), 700);
      } else if (confirmAction === 'auth') {
        setConfirmAction(null);
        authService.resetAuthDemoData();
        toast('Accounts, roles and passwords restored to demo defaults. Please sign in again.', 'info', {
          title: 'Auth demo data reset',
        });
        navigate('/login', { replace: true });
      }
    } finally {
      setWorking(false);
    }
  };

  const confirmCopy =
    confirmAction === 'modules'
      ? {
          title: 'Reset module demo data?',
          subtitle: 'This clears records saved by the five dashboards in this browser.',
          body: 'Analytics datasets, consumer meter readings, field-worker tasks, grievance complaints and Authority records return to their seeded demo values. Unified accounts, roles and workspace preferences are kept. The page reloads afterwards.',
          cta: 'Reset module data',
          variant: 'danger',
        }
      : {
          title: 'Reset all auth & demo data?',
          subtitle: 'You will be signed out immediately.',
          body: 'Every unified account, password change, role permission, custom registration and remembered login is removed and the five seeded demo accounts are restored with their default passwords.',
          cta: 'Reset everything',
          variant: 'danger',
        };

  return (
    <section className="pm-page">
      <div className="pm-page-head">
        <div className="pm-page-head-copy">
          <span className="pm-eyebrow">
            <SettingsIcon size={14} /> System administration
          </span>
          <h2>System Settings</h2>
          <p>
            Inspect runtime configuration, manage appearance and reset the frontend demo data used
            by all six migrated modules.
          </p>
        </div>
      </div>

      <div className="pm-grid-2">
        <div className="pm-card">
          <div className="pm-card-head">
            <div>
              <h3 className="pm-card-title">System information</h3>
              <p className="pm-card-subtitle">Frontend-only demo build · no backend connected.</p>
            </div>
            <span className="pm-kpi-icon" style={{ color: 'var(--pm-info)' }}>
              <Server size={17} />
            </span>
          </div>
          <dl className="pm-kv-list">
            <div className="pm-kv">
              <dt>Application</dt>
              <dd>
                {APP_NAME} · {APP_TAGLINE}
              </dd>
            </div>
            <div className="pm-kv">
              <dt>Frontend version</dt>
              <dd className="pm-mono">{import.meta.env.VITE_APP_VERSION || '1.0.0'}</dd>
            </div>
            <div className="pm-kv">
              <dt>Runtime mode</dt>
              <dd>{apiConfigured ? 'REST API configured (fallback enabled)' : 'Frontend demo (local adapters)'}</dd>
            </div>
            <div className="pm-kv">
              <dt>API base URL</dt>
              <dd className="pm-mono">{apiBase || 'Not configured'}</dd>
            </div>
            <div className="pm-kv">
              <dt>Authentication</dt>
              <dd>Local demo sessions · localStorage / sessionStorage</dd>
            </div>
            <div className="pm-kv">
              <dt>Unified accounts</dt>
              <dd>{accounts.length} stored in this browser</dd>
            </div>
            <div className="pm-kv">
              <dt>Active session</dt>
              <dd>
                {user?.fullName} · {getRoleMeta(user?.role).label}
              </dd>
            </div>
          </dl>
        </div>

        <div className="pm-card">
          <div className="pm-card-head">
            <div>
              <h3 className="pm-card-title">Appearance &amp; navigation</h3>
              <p className="pm-card-subtitle">Applies to the unified shell for this browser.</p>
            </div>
            <span className="pm-kpi-icon" style={{ color: 'var(--pm-warning)' }}>
              <Laptop size={17} />
            </span>
          </div>

          <div className="pm-settings-row">
            <div className="pm-settings-row-copy">
              <strong>Compact sidebar (desktop)</strong>
              <p>Collapse the sidebar into an icon rail on screens wider than 1180px.</p>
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
              <strong>Workspace switcher</strong>
              <p>
                Restore default module order and show all dashboards in the Authority switcher.
              </p>
            </div>
            <div className="pm-settings-row-actions">
              <Button variant="secondary" size="sm" icon={RotateCcw} onClick={handleResetWorkspace}>
                Reset navigation
              </Button>
            </div>
          </div>

          <div className="pm-settings-row">
            <div className="pm-settings-row-copy">
              <strong>Dashboard management</strong>
              <p>Fine-tune module order and visibility from the dedicated screen.</p>
            </div>
            <div className="pm-settings-row-actions">
              <Button
                variant="ghost"
                size="sm"
                icon={SettingsIcon}
                onClick={() => navigate('/authority/dashboard-management')}
              >
                Open
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="pm-grid-2">
        <div className="pm-card">
          <div className="pm-card-head">
            <div>
              <h3 className="pm-card-title">Demo data controls</h3>
              <p className="pm-card-subtitle">Every dashboard keeps its records in localStorage.</p>
            </div>
            <span className="pm-kpi-icon" style={{ color: 'var(--pm-violet)' }}>
              <Database size={17} />
            </span>
          </div>

          <div className="pm-settings-row">
            <div className="pm-settings-row-copy">
              <strong>Reset module demo data</strong>
              <p>
                Clears Analytics, Authority, Consumer, Field Worker and Grievance records and
                restores their seeded demo datasets. Unified accounts stay intact.
              </p>
            </div>
            <div className="pm-settings-row-actions">
              <Button
                variant="secondary"
                size="sm"
                icon={RefreshCw}
                onClick={() => setConfirmAction('modules')}
              >
                Reset modules
              </Button>
            </div>
          </div>

          <div className="pm-settings-row">
            <div className="pm-settings-row-copy">
              <strong>Reset accounts, roles &amp; passwords</strong>
              <p>
                Restores the five seeded demo logins (admin, analytics, consumer, worker, grievance)
                with their original passwords and default role permissions. Signs you out.
              </p>
            </div>
            <div className="pm-settings-row-actions">
              <Button
                variant="danger"
                size="sm"
                icon={TriangleAlert}
                onClick={() => setConfirmAction('auth')}
              >
                Factory reset
              </Button>
            </div>
          </div>
        </div>

        <div className="pm-card">
          <div className="pm-card-head">
            <div>
              <h3 className="pm-card-title">Security &amp; production notes</h3>
              <p className="pm-card-subtitle">Frontend guards are not a security boundary.</p>
            </div>
            <span className="pm-kpi-icon" style={{ color: 'var(--pm-danger)' }}>
              <ShieldAlert size={17} />
            </span>
          </div>
          <p className="pm-alert pm-alert--warning">
            <ShieldAlert size={16} aria-hidden="true" />
            <span>
              Demo authentication stores hashed-free passwords in this browser and performs role
              checks only in React. Before real deployment, replace the local adapter with
              server-issued sessions, hashed passwords, HTTPS and server-side authorization.
            </span>
          </p>
          <ul className="pm-list" style={{ marginTop: 12 }}>
            <li>
              Seeded logins: <span className="pm-mono">admin</span>,{' '}
              <span className="pm-mono">analytics</span>, <span className="pm-mono">consumer</span>,{' '}
              <span className="pm-mono">worker</span>, <span className="pm-mono">grievance</span>.
            </li>
            <li>
              User passwords can be changed from <strong>My Profile</strong> or from{' '}
              <strong>User Management</strong>; forgotten passwords are reset through the unified{' '}
              <strong>Forgot Password</strong> flow.
            </li>
            <li>
              Authority accounts cannot be fully removed — at least one active{' '}
              {getRoleMeta(ROLES.AUTHORITY).label} is always enforced.
            </li>
            <li>Set VITE_API_BASE_URL in .env to point the API-ready services at a real backend.</li>
          </ul>
        </div>
      </div>

      <Modal
        open={Boolean(confirmAction)}
        onClose={() => (working ? null : setConfirmAction(null))}
        title={confirmCopy.title}
        subtitle={confirmCopy.subtitle}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmAction(null)} disabled={working}>
              Cancel
            </Button>
            <Button variant={confirmCopy.variant} loading={working} onClick={handleConfirm}>
              {confirmCopy.cta}
            </Button>
          </>
        }
      >
        <p className="pm-modal-note">{confirmCopy.body}</p>
      </Modal>
    </section>
  );
}
