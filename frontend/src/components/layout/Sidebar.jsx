import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import { useLanguage } from '../../hooks/useLanguage.js';
import {
  ROLES,
  SHARED_NAV,
  WORKSPACES,
  WORKSPACE_NAV,
  findWorkspaceByPath,
  getRoleMeta,
} from '../../utils/constants.js';
import { getIcon } from '../../utils/iconMap.js';
import { translateNavLabel } from '../../utils/navLabels.js';
import { getInitials } from '../../utils/formatDate.js';

/**
 * Unified sidebar. The rendered navigation groups are generated from
 * WORKSPACE_NAV for the active workspace. On desktop/laptop the shell toggles
 * between this full sidebar and the compact icon rail (72px); in rail mode the
 * module name appears in a tooltip on hover or keyboard focus.
 */
export default function Sidebar({ compact = false, onLogout }) {
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const { language } = useLanguage();
  const location = useLocation();
  const [tip, setTip] = useState(null);

  useEffect(() => {
    setTip(null);
  }, [compact, location.pathname]);

  if (!user) return null;

  const activeWorkspace = findWorkspaceByPath(location.pathname);
  const activeWorkspaceId = activeWorkspace?.id || getRoleMeta(user.role).workspace;
  const currentWorkspace = WORKSPACES[activeWorkspaceId] || WORKSPACES.authority;
  const isAuthority = user.role === ROLES.AUTHORITY;

  const groups = WORKSPACE_NAV[activeWorkspaceId] || [];

  const classes = ['pm-sidebar', compact ? 'is-compact' : ''].filter(Boolean).join(' ');

  const showTip = (label) => (event) => {
    if (!compact) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setTip({
      label,
      top: Math.max(56, Math.min(window.innerHeight - 56, rect.top + rect.height / 2)),
    });
  };
  const hideTip = () => setTip(null);

  const railTipProps = (label) => ({
    title: compact ? undefined : label,
    'aria-label': label,
    onMouseEnter: showTip(label),
    onMouseLeave: hideTip,
    onFocus: showTip(label),
    onBlur: hideTip,
    onClick: hideTip,
  });

  return (
    <aside id="pm-sidebar" className={classes} aria-label="Primary navigation">
      <div className="pm-sidebar-brand">
        <img src="/logo.png" alt="Smart Utility Management System logo" className="pm-brand-logo" />
        <div className="pm-brand-copy">
          <strong>Smart Utility Management System</strong>
          <span>Unified Grid Suite</span>
        </div>
      </div>

      <div className="pm-sidebar-scroll" onScroll={hideTip}>
        <nav className="pm-side-nav-groups" aria-label={`${currentWorkspace.label} navigation`}>
          {groups.map((group) => (
            <div key={group.group} className="pm-side-group">
              <p className="pm-side-group-title">{translateNavLabel(group.group, language)}</p>
              <div className="pm-side-nav">
                {group.items.map((item) => {
                  const Icon = getIcon(item.icon);
                  const label = translateNavLabel(item.label, language);
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end
                      className={({ isActive }) => `pm-side-link${isActive ? ' is-active' : ''}`}
                      {...railTipProps(label)}
                    >
                      <span className="pm-side-link-icon">
                        <Icon size={16} />
                      </span>
                      <span className="pm-side-link-label">{label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="pm-side-group">
          <p className="pm-side-group-title">{translateNavLabel('Account', language)}</p>
          <div className="pm-side-nav">
            {SHARED_NAV.map((item) => {
              const Icon = getIcon(item.icon);
              const label = translateNavLabel(item.label, language);
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end
                  className={({ isActive }) => `pm-side-link${isActive ? ' is-active' : ''}`}
                  {...railTipProps(label)}
                >
                  <span className="pm-side-link-icon">
                    <Icon size={16} />
                  </span>
                  <span className="pm-side-link-label">{label}</span>
                  {item.path === '/communication' && unreadCount > 0 ? (
                    <span className="pm-side-count">{unreadCount > 99 ? '99+' : unreadCount}</span>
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
          title={translateNavLabel('Sign out', language)}
        >
          <LogOut size={17} />
        </button>
      </div>

      {compact && tip ? (
        <div className="pm-rail-tooltip" role="tooltip" style={{ top: `${tip.top}px` }}>
          {tip.label}
        </div>
      ) : null}
    </aside>
  );
}
