import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { isRoleAllowed } from '../utils/constants.js';

/**
 * Blocks a signed-in user from opening a workspace that is not assigned to
 * their role, even when the URL is typed manually. Authority / Super Admin is
 * always allowed (isRoleAllowed). UX guard only — production needs server-side
 * authorization as well.
 */
export default function RoleRoute({ allowedRoles = [], children }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!isRoleAllowed(user, allowedRoles)) {
    return (
      <Navigate
        to="/unauthorized"
        replace
        state={{ from: location.pathname, requiredRoles: allowedRoles }}
      />
    );
  }

  return children ?? <Outlet />;
}
