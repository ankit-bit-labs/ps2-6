import { useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import { useLanguage } from '../../hooks/useLanguage.js';
import {
  findWorkspaceByPath,
  getRoleMeta,
  getWorkspaceNavItems,
} from '../../utils/constants.js';
import { getIcon } from '../../utils/iconMap.js';
import { translateNavLabel } from '../../utils/navLabels.js';

/**
 * Floating phone bottom bar (shown below 768px). Items come from the same
 * WORKSPACE_NAV + SHARED_NAV configuration that feeds the sidebar, rendered as
 * a horizontally scrollable strip of short-labelled modules.
 */
export default function BottomNav() {
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const { language } = useLanguage();
  const location = useLocation();
  const navRef = useRef(null);

  const activeWorkspace = findWorkspaceByPath(location.pathname);
  const activeWorkspaceId =
    activeWorkspace?.id || (user ? getRoleMeta(user.role).workspace : 'authority');
  const items = getWorkspaceNavItems(activeWorkspaceId);

  // Keep the active module visible inside the horizontal strip.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || nav.clientWidth === 0) return;
    const active = nav.querySelector('.pm-bottom-link.is-active');
    if (!active) return;
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const target = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
    const max = Math.max(0, nav.scrollWidth - nav.clientWidth);
    const left = Math.min(max, Math.max(0, target));
    if (typeof nav.scrollTo === 'function') {
      nav.scrollTo({ left, behavior: reduceMotion ? 'auto' : 'smooth' });
    } else {
      nav.scrollLeft = left;
    }
  }, [location.pathname, activeWorkspaceId, language]);

  if (!user) return null;

  return (
    <nav ref={navRef} className="pm-bottom-nav" aria-label="Primary navigation">
      {items.map((item) => {
        const Icon = getIcon(item.icon);
        const label = translateNavLabel(item.label, language);
        const shortLabel = translateNavLabel(item.label, language, { short: true });
        const badge =
          item.path === '/communication' && unreadCount > 0
            ? unreadCount > 99
              ? '99+'
              : unreadCount
            : null;
        return (
          <NavLink
            key={item.path}
            to={item.path}
            end
            title={label}
            aria-label={badge ? `${label}, ${unreadCount} unread` : label}
            className={({ isActive }) => `pm-bottom-link${isActive ? ' is-active' : ''}`}
          >
            <span className="pm-bottom-icon">
              <Icon size={20} />
              {badge !== null ? <span className="pm-bottom-badge">{badge}</span> : null}
            </span>
            <span className="pm-bottom-label">{shortLabel}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
