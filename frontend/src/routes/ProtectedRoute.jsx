import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { PageLoader } from '../components/common/Loader.jsx';
import { useAuth } from '../hooks/useAuth.js';

/**
 * Requires an authenticated unified session. Unauthenticated visitors are sent
 * to the single shared login page and returned to the requested URL afterwards.
 */
export default function ProtectedRoute({ children }) {
  const { isAuthenticated, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return <PageLoader label="Checking your session…" />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children ?? <Outlet />;
}
