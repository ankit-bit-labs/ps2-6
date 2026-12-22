import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import ConsumerModule from './ConsumerApp.jsx';
import ConsumptionHistory from './ConsumptionHistory.jsx';
import MyBills from './MyBills.jsx';
import { WORKSPACE_NAV, findNavItemByPath } from '../../utils/constants.js';
import { findNavByPage } from '../../utils/workspaceNav.js';

// Unified consumer pages added alongside the migrated portal views.
const CUSTOM_PAGES = {
  history: ConsumptionHistory,
  bills: MyBills,
};

/**
 * Route container for /consumer/*. Migrated views (home, consumption,
 * notifications, account, support, language) render the Consumer portal
 * embedded; history and bills render the unified extension pages.
 */
export default function ConsumerWorkspace() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const item = findNavItemByPath(pathname);

  if (pathname === '/consumer' || !item) {
    return <Navigate to="/consumer/dashboard" replace />;
  }

  if (item.custom) {
    const CustomPage = CUSTOM_PAGES[item.custom];
    if (!CustomPage) return <Navigate to="/consumer/dashboard" replace />;
    return <CustomPage />;
  }

  const handleNavigate = (pageId) => {
    const target = findNavByPage(WORKSPACE_NAV.consumer, pageId);
    if (target && target.path !== pathname) navigate(target.path);
  };

  return <ConsumerModule embedded page={item.page || 'home'} onNavigate={handleNavigate} />;
}
