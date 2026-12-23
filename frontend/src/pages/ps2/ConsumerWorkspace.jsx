import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import ConsumerModule from './ConsumerApp.jsx';
import ConsumptionHistory from './ConsumptionHistory.jsx';
import MyBills from './MyBills.jsx';
import AreaOutageMap from './AreaOutageMap.jsx';
import { WORKSPACE_NAV, findNavItemByPath } from '../../utils/constants.js';
import { findNavByPage } from '../../utils/workspaceNav.js';

// Unified consumer pages added alongside the migrated portal views.
const CUSTOM_PAGES = {
  history: ConsumptionHistory,
  bills: MyBills,
  outages: AreaOutageMap,
};

/**
 * Route container for /consumer/*. Migrated views (home, consumption,
 * account, support) render the Consumer portal embedded; history,
 * bills and outages render the unified extension pages. /consumer/notifications
 * is redirected to the unified /communication page by the router; language is
 * selected from the header switcher.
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
    if (pageId === 'notifications') {
      navigate('/communication');
      return;
    }
    const target = findNavByPage(WORKSPACE_NAV.consumer, pageId);
    if (target && target.path !== pathname) navigate(target.path);
  };

  return <ConsumerModule embedded page={item.page || 'home'} onNavigate={handleNavigate} />;
}
