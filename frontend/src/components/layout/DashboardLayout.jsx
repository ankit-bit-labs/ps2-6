import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import { getWorkspacePrefs, subscribeWorkspacePrefs } from '../../services/workspacePrefs.js';
import { findNavItemByPath, findWorkspaceByPath } from '../../utils/constants.js';

const DESKTOP_QUERY = '(min-width: 1181px)';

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

  const [sidebarOpen, setSidebarOpen] = useState(false);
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

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const handleKey = (event) => {
      if (event.key === 'Escape') setSidebarOpen(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [sidebarOpen]);

  const handleLogout = useCallback(() => {
    logout();
    toast('You have been signed out.', 'info');
    navigate('/login', { replace: true });
  }, [logout, navigate, toast]);

  const compact = Boolean(prefs.compactSidebar && isDesktop);
  const activeWorkspace = findWorkspaceByPath(location.pathname);
  const navItem = findNavItemByPath(location.pathname);
  // Embedded legacy dashboards paint their own content padding; custom unified
  // pages use the shell's padded content area.
  const isModulePage = Boolean(activeWorkspace && navItem && !navItem.custom);

  return (
    <div className={`pm-shell${compact ? ' is-sidebar-compact' : ''}`}>
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        compact={compact}
        workspacePrefs={prefs}
        onLogout={handleLogout}
      />
      <button
        type="button"
        className={`pm-sidebar-overlay${sidebarOpen ? ' is-visible' : ''}`}
        aria-label="Close navigation"
        tabIndex={-1}
        onClick={() => setSidebarOpen(false)}
      />
      <div className="pm-shell-main">
        <Navbar
          onOpenSidebar={() => setSidebarOpen(true)}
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
    </div>
  );
}
