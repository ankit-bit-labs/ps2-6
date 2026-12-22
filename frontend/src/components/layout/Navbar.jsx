import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, LogOut, Menu, Settings, UserCircle } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import {
  ROLES,
  SHARED_NAV,
  WORKSPACES,
  WORKSPACE_NAV,
  findNavItemByPath,
  findWorkspaceByPath,
  isRoleAllowed,
} from '../../utils/constants.js';
import { getIcon } from '../../utils/iconMap.js';
import { getInitials } from '../../utils/formatDate.js';
import SearchBar from '../common/SearchBar.jsx';
import ThemeToggle from '../ui/ThemeToggle.jsx';

export default function Navbar({ onOpenSidebar, onLogout, workspacePrefs }) {
  const { user, roleMeta } = useAuth();
  const { unreadCount } = useNotifications();
  const location = useLocation();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    setMenuOpen(false);
    setQuery('');
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handlePointer = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  const searchable = useMemo(() => {
    if (!user) return [];
    const results = [];
    const order = workspacePrefs?.order || Object.keys(WORKSPACES);
    const hidden = workspacePrefs?.hidden || [];

    order.forEach((wsId) => {
      const ws = WORKSPACES[wsId];
      if (!ws) return;
      if (!isRoleAllowed(user, ws.allowedRoles)) return;
      if (user.role === ROLES.AUTHORITY && ws.id !== 'authority' && hidden.includes(ws.id)) return;
      (WORKSPACE_NAV[wsId] || []).forEach((group) => {
        group.items.forEach((item) => {
          results.push({
            id: `${wsId}:${item.path}`,
            label: item.label,
            subtitle: ws.title,
            group: ws.label,
            icon: item.icon,
            path: item.path,
          });
        });
      });
    });

    SHARED_NAV.forEach((item) => {
      results.push({
        id: `shared:${item.path}`,
        label: item.label,
        subtitle: 'Account & preferences',
        group: 'Account',
        icon: item.icon,
        path: item.path,
      });
    });

    return results;
  }, [user, workspacePrefs]);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    return searchable
      .filter((item) =>
        `${item.label} ${item.subtitle} ${item.group} ${item.path}`.toLowerCase().includes(needle)
      )
      .slice(0, 10);
  }, [query, searchable]);

  if (!user) return null;

  const activeWorkspace = findWorkspaceByPath(location.pathname);
  const navItem = findNavItemByPath(location.pathname);
  const eyebrow = activeWorkspace ? `${activeWorkspace.label} workspace` : 'Account';
  const title = navItem?.label || activeWorkspace?.title || 'Power Monitor';

  const handleSelectResult = (result) => {
    navigate(result.path);
    setQuery('');
  };

  return (
    <header className="pm-navbar">
      <div className="pm-navbar-left">
        <button
          type="button"
          className="pm-icon-btn pm-nav-toggle"
          onClick={onOpenSidebar}
          aria-label="Open navigation"
          aria-controls="pm-sidebar"
        >
          <Menu size={20} />
        </button>
        <div className="pm-navbar-titles">
          <span>{eyebrow}</span>
          <h1>{title}</h1>
        </div>
      </div>

      <SearchBar
        className="pm-navbar-search"
        value={query}
        onChange={setQuery}
        onClear={() => setQuery('')}
        onSelect={handleSelectResult}
        results={results}
        placeholder="Search dashboards, pages and actions…"
      />

      <div className="pm-navbar-actions">
        <ThemeToggle userId={user?.id} />
        <Link
          to="/notifications"
          className="pm-nav-bell"
          aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
          title="Notification center"
        >
          <Bell size={18} />
          {unreadCount > 0 ? (
            <span className="pm-nav-bell-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
          ) : null}
        </Link>

        <div className="pm-profile-menu" ref={menuRef}>
          <button
            type="button"
            className="pm-profile-trigger"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <span className={`pm-avatar pm-avatar--sm${user.role === ROLES.AUTHORITY ? '' : ' pm-avatar--role'}`}>
              {getInitials(user.fullName)}
            </span>
            <span className="pm-profile-trigger-copy">
              <strong>{user.fullName}</strong>
              <small>{roleMeta?.shortLabel || roleMeta?.label}</small>
            </span>
            <ChevronDown size={15} className="pm-profile-chevron" />
          </button>

          {menuOpen ? (
            <div className="pm-dropdown" role="menu">
              <div className="pm-dropdown-head">
                <span className={`pm-avatar pm-avatar--sm${user.role === ROLES.AUTHORITY ? '' : ' pm-avatar--role'}`}>
                  {getInitials(user.fullName)}
                </span>
                <div>
                  <strong>{user.fullName}</strong>
                  <span>{user.email}</span>
                </div>
              </div>

              <Link to="/profile" className="pm-dropdown-item" role="menuitem">
                <UserCircle size={16} />
                <span>My Profile</span>
              </Link>
              <Link to="/notifications" className="pm-dropdown-item" role="menuitem">
                <Bell size={16} />
                <span>Notifications {unreadCount ? `(${unreadCount})` : ''}</span>
              </Link>
              <Link to="/settings" className="pm-dropdown-item" role="menuitem">
                <Settings size={16} />
                <span>Settings</span>
              </Link>

              <div className="pm-dropdown-divider" />

              <button
                type="button"
                className="pm-dropdown-item is-danger"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onLogout?.();
                }}
              >
                <LogOut size={16} />
                <span>Sign out</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
