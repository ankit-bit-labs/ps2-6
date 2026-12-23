import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Navbar from './Navbar.jsx';
import BottomNav from './BottomNav.jsx';
import Footer from './Footer.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import {
  getWorkspacePrefs,
  saveWorkspacePrefs,
  subscribeWorkspacePrefs,
} from '../../services/workspacePrefs.js';
import { findNavItemByPath, findWorkspaceByPath } from '../../utils/constants.js';

// 768px is the phone breakpoint: at or above it the sidebar is always visible
// (full or collapsed rail); below it phones use the floating bottom bar.
const DESKTOP_QUERY = '(min-width: 768px)';

const readIsDesktop = () => {
  if (typeof window === 'undefined' || !window.matchMedia) return true;
  return window.matchMedia(DESKTOP_QUERY).matches;
};

/**
 * Single shell for every authenticated role: dynamic sidebar, top navbar
 * (search, notifications, profile, logout), routed content and footer.
 */
export default function DashboardLayout() {
  const { logout } = useAuth();
  const { toast } = useNotifications();
  const navigate = useNavigate();
  const location = useLocation();

  const [prefs, setPrefs] = useState(() => getWorkspacePrefs());
  const [isDesktop, setIsDesktop] = useState(readIsDesktop);

  useEffect(() => subscribeWorkspacePrefs(setPrefs), []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia(DESKTOP_QUERY);
    const handleChange = () => setIsDesktop(mq.matches);
    if (mq.addEventListener) mq.addEventListener('change', handleChange);
    else mq.addListener(handleChange);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', handleChange);
      else mq.removeListener(handleChange);
    };
  }, []);

  const handleLogout = useCallback(() => {
    logout();
    toast('You have been signed out.', 'info');
    navigate('/login', { replace: true });
  }, [logout, navigate, toast]);

  const handleToggleSidebar = useCallback(() => {
    const current = getWorkspacePrefs();
    saveWorkspacePrefs({ ...current, compactSidebar: !current.compactSidebar });
  }, []);

  const compact = Boolean(prefs.compactSidebar && isDesktop);
  const activeWorkspace = findWorkspaceByPath(location.pathname);
  const navItem = findNavItemByPath(location.pathname);
  // Embedded legacy dashboards paint their own content padding; custom unified
  // pages use the shell's padded content area.
  const isModulePage = Boolean(activeWorkspace && navItem && !navItem.custom);

  return (
    <div className={`pm-shell${compact ? ' is-sidebar-compact' : ''}`}>
      <Sidebar compact={compact} onLogout={handleLogout} />
      <div className="pm-shell-main">
        <Navbar
          compact={compact}
          onToggleSidebar={handleToggleSidebar}
          onLogout={handleLogout}
          workspacePrefs={prefs}
        />
        <main
          id="pm-main-content"
          className={`pm-shell-content${isModulePage ? ' is-module' : ''}`}
        >
          <Outlet />
        </main>
        <Footer />
      </div>
      <BottomNav />
    </div>
  );
}
