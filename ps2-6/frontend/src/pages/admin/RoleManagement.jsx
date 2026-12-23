import { useMemo, useState } from 'react';
import {
  BarChart3,
  Home,
  KeyRound,
  MessagesSquare,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { useNotifications } from '../../hooks/useNotifications.js';
import authService from '../../services/authService.js';
import {
  ROLE_META,
  ROLE_ORDER,
  ROLE_PERMISSION_DEFINITIONS,
  ROLES,
  WORKSPACES,
  getRoleMeta,
} from '../../utils/constants.js';

const ROLE_ICON = {
  [ROLES.AUTHORITY]: ShieldCheck,
  [ROLES.ANALYTICS]: BarChart3,
  [ROLES.CONSUMER]: Home,
  [ROLES.FIELD_WORKER]: Wrench,
  [ROLES.GRIEVANCE_AGENT]: MessagesSquare,
};

const LOCKED_AUTHORITY_KEYS = ['manageUsers', 'manageRoles', 'manageSystem'];

export default function RoleManagement() {
  const { toast } = useNotifications();
  const [permissions, setPermissions] = useState(() => authService.getRolePermissions());
  const [accounts] = useState(() => authService.getAccounts());

  const roleCounts = useMemo(() => {
    const counts = {};
    ROLE_ORDER.forEach((role) => {
      counts[role] = accounts.filter((a) => a.role === role).length;
    });
    return counts;
  }, [accounts]);

  const allowedWorkspacesFor = (role) =>
    Object.values(WORKSPACES).filter(
      (ws) => role === ROLES.AUTHORITY || ws.allowedRoles.includes(role)
    );

  const handleToggle = (role, key) => {
    const nextValue = !permissions?.[role]?.[key];
    try {
      const next = authService.updateRolePermission(role, key, nextValue);
      setPermissions(next);
      toast(
        `${getRoleMeta(role).shortLabel}: “${
          ROLE_PERMISSION_DEFINITIONS.find((d) => d.key === key)?.label || key
        }” ${nextValue ? 'enabled' : 'disabled'}.`,
        'success',
        { title: 'Permission updated' }
      );
    } catch (error) {
      toast(error.message || 'Could not update permission.', 'error', {
        title: 'Permission locked',
      });
    }
  };

  return (
    <section className="pm-page">
      <div className="pm-page-head">
        <div className="pm-page-head-copy">
          <span className="pm-eyebrow">
            <KeyRound size={14} /> Access control
          </span>
          <h2>Role &amp; Permission Management</h2>
          <p>
            Review what every role can reach and fine-tune feature permissions. Workspace access is
            enforced by protected routes; Authority always keeps every dashboard.
          </p>
        </div>
      </div>

      <p className="pm-alert pm-alert--warning">
        <ShieldCheck size={16} aria-hidden="true" />
        <span>
          These toggles are stored in this browser for the demo. Core Authority permissions (user,
          role and system management) stay locked so the administrator cannot lock themselves out.
        </span>
      </p>

      <div className="pm-card">
        <div className="pm-card-head">
          <div>
            <h3 className="pm-card-title">Roles at a glance</h3>
            <p className="pm-card-subtitle">
              Five unified roles share one login page and are redirected to their own dashboard.
            </p>
          </div>
        </div>

        <div className="pm-role-grid">
          {ROLE_ORDER.map((role) => {
            const meta = getRoleMeta(role);
            const Icon = ROLE_ICON[role] || ShieldCheck;
            const workspaces = allowedWorkspacesFor(role);
            return (
              <div className="pm-role-card" key={role} style={{ '--role-color': meta.color }}>
                <div className="pm-role-card-head">
                  <span className="pm-role-card-icon">
                    <Icon size={18} />
                  </span>
                  <div>
                    <strong>{meta.label}</strong>
                    <small>{meta.dashboardPath}</small>
                  </div>
                </div>
                <p className="pm-role-card-desc">{meta.description}</p>
                <div className="pm-chip-list">
                  {workspaces.map((ws) => (
                    <span className="pm-chip" key={ws.id}>
                      {ws.label}
                    </span>
                  ))}
                </div>
                <div className="pm-role-card-foot">
                  <span>{roleCounts[role] || 0} account(s)</span>
                  <span>{role === ROLES.AUTHORITY ? 'All dashboards' : 'Assigned workspace'}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="pm-card">
        <div className="pm-card-head">
          <div>
            <h3 className="pm-card-title">Permission matrix</h3>
            <p className="pm-card-subtitle">
              Tick a cell to grant or revoke a capability for that role. Cells marked “–” do not
              apply to the role.
            </p>
          </div>
        </div>

        <div className="pm-table-wrap">
          <table className="pm-table pm-perm-table">
            <thead>
              <tr>
                <th>Permission</th>
                {ROLE_ORDER.map((role) => (
                  <th key={role}>{ROLE_META[role].shortLabel}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROLE_PERMISSION_DEFINITIONS.map((def) => (
                <tr key={def.key}>
                  <td>
                    <strong>{def.label}</strong>
                    <small>
                      {def.roles.map((r) => getRoleMeta(r).shortLabel).join(' · ')}
                    </small>
                  </td>
                  {ROLE_ORDER.map((role) => {
                    const applicable = def.roles.includes(role);
                    const locked = role === ROLES.AUTHORITY && LOCKED_AUTHORITY_KEYS.includes(def.key);
                    return (
                      <td key={role}>
                        {applicable ? (
                          <label className="pm-perm-cell" title={locked ? 'Locked for Authority' : `${def.label} · ${ROLE_META[role].shortLabel}`}>
                            <input
                              type="checkbox"
                              className="pm-checkbox"
                              checked={Boolean(permissions?.[role]?.[def.key])}
                              disabled={locked}
                              onChange={() => handleToggle(role, def.key)}
                              aria-label={`${def.label} for ${ROLE_META[role].label}`}
                            />
                          </label>
                        ) : (
                          <span className="pm-perm-na" aria-hidden="true">
                            –
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
