import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import GrievanceModule from './GrievanceApp.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import { WORKSPACE_NAV, findNavItemByPath } from '../../utils/constants.js';
import { findNavByPage } from '../../utils/workspaceNav.js';

/**
 * Route container for /grievance/*. Renders the migrated Grievance Command
 * Center embedded; its internal page id follows the URL.
 */
export default function GrievanceWorkspace() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { toast } = useNotifications();
  const item = findNavItemByPath(pathname);

  if (pathname === '/grievance' || !item || !item.page) {
    return <Navigate to="/grievance/dashboard" replace />;
  }

  const handleNavigate = (pageId) => {
    const target = findNavByPage(WORKSPACE_NAV.grievanceAgent, pageId);
    if (target && target.path !== pathname) navigate(target.path);
  };

  const handleLogout = () => {
    logout();
    toast('You have been signed out.', 'info');
    navigate('/login', { replace: true });
  };

  return (
    <GrievanceModule
      embedded
      page={item.page}
      onNavigate={handleNavigate}
      onLogout={handleLogout}
    />
  );
}
