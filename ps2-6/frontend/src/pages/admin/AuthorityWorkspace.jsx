import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import AuthorityModule from './AuthorityApp.jsx';
import AuthorityDashboard from './AuthorityDashboard.jsx';
import UserManagement from './UserManagement.jsx';
import RoleManagement from './RoleManagement.jsx';
import DashboardManagement from './DashboardManagement.jsx';
import SystemSettings from './SystemSettings.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import { WORKSPACE_NAV, findNavItemByPath } from '../../utils/constants.js';
import { findNavByPage } from '../../utils/workspaceNav.js';

// Unified pages that live alongside the migrated Authority operations views.
const CUSTOM_PAGES = {
  overview: AuthorityDashboard,
  users: UserManagement,
  roles: RoleManagement,
  'dashboard-management': DashboardManagement,
  'system-settings': SystemSettings,
};

/**
 * Route container for /authority/*.
 * - Unified Authority pages (overview, users, roles, dashboard management,
 *   system settings) render directly.
 * - Operations views (smart meters, complaints, divisions, reports, ...) render
 *   the migrated Authority dashboard embedded, keeping it mounted while the
 *   internal page follows the URL.
 */
export default function AuthorityWorkspace() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { toast } = useNotifications();

  const item = findNavItemByPath(pathname);

  if (pathname === '/authority' || !item) {
    return <Navigate to="/authority/dashboard" replace />;
  }

  if (item.custom) {
    const CustomPage = CUSTOM_PAGES[item.custom];
    if (!CustomPage) return <Navigate to="/authority/dashboard" replace />;
    return <CustomPage />;
  }

  const handleNavigate = (tabId) => {
    const target = findNavByPage(WORKSPACE_NAV.authority, tabId);
    if (target && target.path !== pathname) navigate(target.path);
  };

  const handleLogout = () => {
    logout();
    toast('You have been signed out.', 'info');
    navigate('/login', { replace: true });
  };

  return (
    <AuthorityModule
      embedded
      page={item.page || 'dashboard'}
      onNavigate={handleNavigate}
      ssoUser={user}
      onLogout={handleLogout}
    />
  );
}
