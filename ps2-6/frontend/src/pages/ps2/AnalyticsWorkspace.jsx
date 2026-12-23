import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { PortalApp } from './AnalyticsApp.jsx';
import { WORKSPACE_NAV, findNavItemByPath } from '../../utils/constants.js';
import { findNavByPage } from '../../utils/workspaceNav.js';

/**
 * Route container for /analytics/*. Renders the migrated Analytics portal
 * embedded; its internal page id follows the URL via findNavItemByPath().
 */
export default function AnalyticsWorkspace() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const item = findNavItemByPath(pathname);

  if (!item || item.custom || !item.page) {
    return <Navigate to="/analytics/dashboard" replace />;
  }

  const handleNavigate = (pageId) => {
    const target = findNavByPage(WORKSPACE_NAV.analytics, pageId);
    if (target && target.path !== pathname) navigate(target.path);
  };

  return <PortalApp embedded page={item.page} onNavigate={handleNavigate} />;
}
