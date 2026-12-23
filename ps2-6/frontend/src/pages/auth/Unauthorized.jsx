import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Home, ShieldAlert, LogIn } from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { getDashboardPath, getRoleMeta } from '../../utils/constants.js';

export default function Unauthorized() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="pm-error-page">
      <div className="pm-error-card">
        <span className="pm-error-icon" aria-hidden="true">
          <ShieldAlert size={30} />
        </span>
        <span className="pm-error-code">403 · Access restricted</span>
        <h1>You don&apos;t have access to that dashboard</h1>
        <p>
          {user
            ? `Your account (${user.fullName}) is signed in as ${getRoleMeta(user.role).label}. That URL belongs to a different role's workspace.`
            : 'Sign in with an account that has permission to open that workspace.'}
        </p>
        <div className="pm-error-actions">
          {user ? (
            <>
              <Button icon={Home} onClick={() => navigate(getDashboardPath(user.role), { replace: true })}>
                Go to my dashboard
              </Button>
              <Button variant="secondary" icon={LogIn} onClick={handleSignOut}>
                Sign in with another account
              </Button>
            </>
          ) : (
            <Button icon={LogIn} onClick={() => navigate('/login', { replace: true })}>
              Go to login
            </Button>
          )}
        </div>
        <button type="button" className="pm-error-back" onClick={() => navigate(-1)}>
          <ArrowLeft size={14} /> Go back
        </button>
      </div>
    </div>
  );
}
