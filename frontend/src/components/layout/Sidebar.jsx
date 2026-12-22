import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import {
  ROLES,
  SHARED_NAV,
  WORKSPACES,
  WORKSPACE_NAV,
  findWorkspaceByPath,
  getRoleMeta,
} from '../../utils/constants.js';
import { getIcon } from '../../utils/iconMap.js';
import { getInitials } from '../../utils/formatDate.js';

/**
 * Unified sidebar. The rendered navigation groups are generated from
 * WORKSPACE_NAV for the active workspace, so Authority sees every dashboard
 * through the workspace switcher while other roles only see their own module.
 */
export default function Sidebar({ open = false, onClose, compact = false, workspacePrefs, onLogout }) {
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const location = useLocation();
  const navigate = useNavigate();

  if (!user) return null;

  const activeWorkspace = findWorkspaceByPath(location.pathname);
  const activeWorkspaceId = activeWorkspace?.id || getRoleMeta(user.role).workspace;
  const currentWorkspace = WORKSPACES[activeWorkspaceId] || WORKSPACES.authority;
  const isAuthority = user.role === ROLES.AUTHORITY;

  const order = workspacePrefs?.order || Object.keys(WORKSPACES);
  const hidden = workspacePrefs?.hidden || [];
  const switcherWorkspaces = isAuthority
    ? order
        .map((id) => WORKSPACES[id])
        .filter((ws) => Boolean(ws))
        .filter((ws) => ws.id === 'authority' || !hidden.includes(ws.id))
    : [];

  const groups = WORKSPACE_NAV[activeWorkspaceId] || [];

  const go = (path) => {
    navigate(path);
    onClose?.();
  };

  const classes = ['pm-sidebar', open ? 'is-open' : '', compact ? 'is-compact' : '']
    .filter(Boolean)
    .join(' ');

  return (
    <aside id="pm-sidebar" className={classes} aria-label="Primary navigation">
      <div className="pm-sidebar-brand">
        <img src="/logo.svg" alt="" className="pm-brand-logo" />
        <div className="pm-brand-copy">
          <strong>Power Monitor</strong>
          <span>Unified Grid Suite</span>
        </div>
        <button
          type="button"
          className="pm-icon-btn pm-sidebar-close"
          onClick={onClose}
          aria-label="Close navigation"
        >
          <X size={18} />
        </button>
      </div>

      <div className="pm-sidebar-scroll">
        {isAuthority ? (
          <div className="pm-workspace-switcher">
            <p className="pm-side-section-label">Dashboards</p>
            <div className="pm-workspace-list">
              {switcherWorkspaces.map((ws) => {
                const Icon = getIcon(ws.icon);
                const active = ws.id === activeWorkspaceId;
                return (
                  <button
                    key={ws.id}
                    type="button"
                    className={`pm-workspace-btn${active ? ' is-active' : ''}`}
                    style={{ '--ws-accent': ws.accent }}
                    onClick={() => go(ws.homePath)}
                    aria-current={active ? 'page' : undefined}
                    title={ws.title}
                  >
                    <span className="pm-workspace-dot">
                      <Icon size={15} />
                    </span>
                    <span className="pm-workspace-copy">
                      <strong>{ws.label}</strong>
                      <small>{ws.subtitle}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <nav className="pm-side-nav-groups" aria-label={`${currentWorkspace.label} navigation`}>
          {groups.map((group) => (
            <div key={group.group} className="pm-side-group">
              <p className="pm-side-group-title">{group.group}</p>
              <div className="pm-side-nav">
                {group.items.map((item) => {
                  const Icon = getIcon(item.icon);
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end
                      title={item.label}
                      className={({ isActive }) => `pm-side-link${isActive ? ' is-active' : ''}`}
                      onClick={onClose}
                    >
                      <span className="pm-side-link-icon">
                        <Icon size={16} />
                      </span>
                      <span className="pm-side-link-label">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="pm-side-group">
          <p className="pm-side-group-title">Account</p>
          <div className="pm-side-nav">
            {SHARED_NAV.map((item) => {
              const Icon = getIcon(item.icon);
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end
                  title={item.label}
                  className={({ isActive }) => `pm-side-link${isActive ? ' is-active' : ''}`}
                  onClick={onClose}
                >
                  <span className="pm-side-link-icon">
                    <Icon size={16} />
                  </span>
                  <span className="pm-side-link-label">{item.label}</span>
                  {item.path === '/notifications' && unreadCount > 0 ? (
                    <span className="pm-side-count">{unreadCount > 9 ? '9+' : unreadCount}</span>
                  ) : null}
                </NavLink>
              );
            })}
          </div>
        </div>
      </div>

      <div className="pm-sidebar-footer">
        <div className="pm-side-user" title={`${user.fullName} · ${user.roleLabel || getRoleMeta(user.role).label}`}>
          <span className={`pm-avatar${isAuthority ? '' : ' pm-avatar--role'}`}>
            {getInitials(user.fullName)}
          </span>
          <span className="pm-side-user-copy">
            <strong>{user.fullName}</strong>
            <span>{getRoleMeta(user.role).shortLabel}</span>
          </span>
        </div>
        <button
          type="button"
          className="pm-icon-btn is-danger"
          onClick={onLogout}
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut size={17} />
        </button>
      </div>
    </aside>
  );
}
