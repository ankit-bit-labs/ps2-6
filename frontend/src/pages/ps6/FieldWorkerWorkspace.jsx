import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import FieldWorkerPortal from './FieldWorkerApp.jsx';
import { WORKSPACE_NAV, findNavItemByPath } from '../../utils/constants.js';
import { findNavByPath } from '../../utils/workspaceNav.js';

const TASKS_PATH = '/field-worker/tasks';
const HISTORY_PATH = '/field-worker/history';

/**
 * Route container for /field-worker/*. The migrated Field Worker portal is
 * rendered embedded. "Task History" shares the portal's `work` page with a
 * filter prop, so both URLs map onto the same embedded view.
 */
export default function FieldWorkerWorkspace() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const item = findNavItemByPath(pathname);

  if (pathname === '/field-worker' || !item || !item.page) {
    return <Navigate to="/field-worker/dashboard" replace />;
  }

  const handleNavigate = (pageId, options = {}) => {
    let target = null;
    if (pageId === 'work') {
      const wantsHistory = options.filter === 'Completed';
      target = findNavByPath(
        WORKSPACE_NAV.fieldWorker,
        wantsHistory ? HISTORY_PATH : TASKS_PATH
      );
    } else {
      target = WORKSPACE_NAV.fieldWorker
        .flatMap((section) => section.items)
        .find((navItem) => navItem.page === pageId) || null;
    }
    if (target && target.path !== pathname) navigate(target.path);
  };

  return (
    <FieldWorkerPortal
      embedded
      page={item.page}
      filter={item.filter}
      onNavigate={handleNavigate}
    />
  );
}
