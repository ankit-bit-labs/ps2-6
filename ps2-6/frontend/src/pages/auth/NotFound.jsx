import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass, Home } from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { getDashboardPath } from '../../utils/constants.js';

export default function NotFound() {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="pm-error-page">
      <div className="pm-error-card">
        <span className="pm-error-icon" aria-hidden="true">
          <Compass size={30} />
        </span>
        <span className="pm-error-code">404 · Page not found</span>
        <h1>This page isn&apos;t part of the unified portal</h1>
        <p>
          The link may be outdated or mistyped. Use the sidebar or search inside your workspace to
          continue.
        </p>
        <div className="pm-error-actions">
          {user ? (
            <Button icon={Home} onClick={() => navigate(getDashboardPath(user.role), { replace: true })}>
              Go to my dashboard
            </Button>
          ) : (
            <Button icon={Home} onClick={() => navigate('/login', { replace: true })}>
              Go to login
            </Button>
          )}
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(-1)}>
            Go back
          </Button>
        </div>
      </div>
    </div>
  );
}
