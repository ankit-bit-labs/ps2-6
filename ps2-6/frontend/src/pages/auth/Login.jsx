import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from './AuthLayout.jsx';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import {
  AlertCircleIcon,
  CheckCircleIcon,
  CheckIcon,
  EyeOffIcon,
  EyeOpenIcon,
  LockIcon,
  MailIcon,
  UserIcon,
} from '../../components/auth/Icons.tsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import authService, { DEMO_LOGIN_HINTS } from '../../services/authService.js';
import {
  ROLES,
  findWorkspaceByPath,
  getDashboardPath,
  isRoleAllowed,
} from '../../utils/constants.js';
import { validateLogin, validateRegistration } from '../../utils/validators.js';

/**
 * Single unified login for every role. Demo-only authentication (localStorage)
 * is isolated in authService; replace with a real backend session in production.
 */
export default function Login() {
  const { login, register } = useAuth();
  const { toast } = useNotifications();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [fullName, setFullName] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  useEffect(() => {
    const saved = authService.getRememberedIdentifier();
    if (saved) {
      setIdentifier(saved);
      setRememberMe(true);
    }
    const stateIdentifier = location.state?.identifier;
    if (stateIdentifier) setIdentifier(stateIdentifier);
    const notice = location.state?.notice;
    if (notice) setSuccessMessage(notice);
  }, [location.state]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrorMessage('');
    setSuccessMessage('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const resolveLanding = (user) => {
    const fromPath = location.state?.from?.pathname;
    if (fromPath && fromPath !== '/login' && fromPath !== '/forgot-password') {
      const ws = findWorkspaceByPath(fromPath);
      if (ws && isRoleAllowed(user, ws.allowedRoles)) return fromPath;
    }
    return getDashboardPath(user.role);
  };

  const handleLoginSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    const validationError = validateLogin({ identifier, password });
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }
    setIsSubmitting(true);
    try {
      const user = await login({
        identifier: identifier.trim(),
        password,
        remember: rememberMe,
      });
      toast(`Welcome back, ${user.fullName.split(' ')[0]}!`, 'success', {
        title: 'Signed in',
      });
      setPassword('');
      navigate(resolveLanding(user), { replace: true });
    } catch (error) {
      setErrorMessage(error.message || 'Unable to sign in. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    const validationError = validateRegistration({
      fullName,
      email: identifier,
      username: identifier,
      password,
      confirmPassword,
    });
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }
    const email = identifier.trim();
    const usernameFromEmail = email.includes('@')
      ? email.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '').toLowerCase()
      : email.toLowerCase();
    if (usernameFromEmail.length < 3) {
      setErrorMessage('Use an email like name@example.com so a username can be generated.');
      return;
    }
    setIsSubmitting(true);
    try {
      const account = await register({
        fullName: fullName.trim(),
        email,
        username: usernameFromEmail,
        password,
        confirmPassword,
        role: ROLES.CONSUMER,
      });
      await login({ identifier: account.username, password, remember: true });
      toast('Consumer account created. Welcome to Smart Utility Management System!', 'success', {
        title: 'Account ready',
      });
      setPassword('');
      setConfirmPassword('');
      setFullName('');
      navigate(getDashboardPath(ROLES.CONSUMER), { replace: true });
    } catch (error) {
      setErrorMessage(error.message || 'Unable to create account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const useDemoAccount = (hint) => {
    setMode('login');
    setIdentifier(hint.email);
    setPassword(hint.password);
    setRememberMe(true);
    setErrorMessage('');
    setSuccessMessage(`Demo credentials filled for ${hint.roleLabel}. Press LOGIN to continue.`);
    setDemoOpen(false);
  };

  return (
    <AuthLayout>
      <section className="login-card" aria-label="Smart Utility Management System sign in">
        <div className="login-card-sheen" aria-hidden="true" />

        <header className="login-header">
          <h1 className="login-brand-name">Smart Utility Management System</h1>
          <p className="konark-subtitle">
            {mode === 'register'
              ? 'Create your consumer account'
              : 'Sign in to your account'}
          </p>
        </header>

        {errorMessage ? (
          <div className="auth-feedback auth-feedback--error" role="alert">
            <AlertCircleIcon className="auth-feedback-icon" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        {successMessage ? (
          <div className="auth-feedback auth-feedback--success" role="status">
            <CheckCircleIcon className="auth-feedback-icon" />
            <span>{successMessage}</span>
          </div>
        ) : null}

        {mode === 'login' ? (
          <form className="login-form" onSubmit={handleLoginSubmit} noValidate>
            <div className="input-group">
              <label htmlFor="login-identifier" className="sr-only">
                Email, username or employee ID
              </label>
              <div className="input-shell">
                <MailIcon className="input-leading-icon" />
                <input
                  id="login-identifier"
                  name="identifier"
                  type="text"
                  autoComplete="username"
                  placeholder="Email, username or employee ID"
                  value={identifier}
                  onChange={(event) => {
                    setIdentifier(event.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  aria-invalid={Boolean(errorMessage && !identifier.trim())}
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="login-password" className="sr-only">
                Password
              </label>
              <div className="input-shell">
                <LockIcon className="input-leading-icon" />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  aria-invalid={Boolean(errorMessage && !password)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeOpenIcon className="password-toggle-icon" />
                  ) : (
                    <EyeOffIcon className="password-toggle-icon" />
                  )}
                </button>
              </div>
            </div>

            <div className="form-options-row">
              <label className="remember-control">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(event) => setRememberMe(event.target.checked)}
                  className="remember-native-input"
                />
                <span
                  className={`remember-box${rememberMe ? ' remember-box--checked' : ''}`}
                  aria-hidden="true"
                >
                  {rememberMe ? <CheckIcon className="remember-check-svg" /> : null}
                </span>
                <span className="remember-label">Remember Me</span>
              </label>

              <button
                type="button"
                className="forgot-link"
                onClick={() =>
                  navigate('/forgot-password', { state: { identifier: identifier.trim() } })
                }
              >
                Forgot Password?
              </button>
            </div>

            <button type="submit" className="login-submit-btn" disabled={isSubmitting}>
              <span className="login-submit-shine" aria-hidden="true" />
              <span className="login-submit-text">
                {isSubmitting ? 'SIGNING IN...' : 'LOGIN'}
              </span>
            </button>

            <p className="card-footer-prompt">
              <span>Don&apos;t have an account?</span>{' '}
              <button
                type="button"
                className="footer-gold-link"
                onClick={() => switchMode('register')}
              >
                Create Consumer Account
              </button>
            </p>

            <p className="card-footer-prompt pm-login-demo-prompt">
              <span>Testing all roles?</span>{' '}
              <button
                type="button"
                className="footer-gold-link"
                onClick={() => setDemoOpen(true)}
              >
                View Demo Accounts
              </button>
            </p>
          </form>
        ) : (
          <form className="login-form" onSubmit={handleRegisterSubmit} noValidate>
            <div className="input-group">
              <label htmlFor="register-fullname" className="sr-only">
                Full Name
              </label>
              <div className="input-shell">
                <UserIcon className="input-leading-icon" />
                <input
                  id="register-fullname"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="Full name"
                  value={fullName}
                  onChange={(event) => {
                    setFullName(event.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="register-email" className="sr-only">
                Email address
              </label>
              <div className="input-shell">
                <MailIcon className="input-leading-icon" />
                <input
                  id="register-email"
                  name="identifier"
                  type="email"
                  autoComplete="email"
                  placeholder="Email address (also used as username)"
                  value={identifier}
                  onChange={(event) => {
                    setIdentifier(event.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="register-password" className="sr-only">
                Password
              </label>
              <div className="input-shell">
                <LockIcon className="input-leading-icon" />
                <input
                  id="register-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Create password (min 6 chars)"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeOpenIcon className="password-toggle-icon" />
                  ) : (
                    <EyeOffIcon className="password-toggle-icon" />
                  )}
                </button>
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="register-confirm" className="sr-only">
                Confirm Password
              </label>
              <div className="input-shell">
                <LockIcon className="input-leading-icon" />
                <input
                  id="register-confirm"
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Confirm password"
                  value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  aria-pressed={showConfirmPassword}
                >
                  {showConfirmPassword ? (
                    <EyeOpenIcon className="password-toggle-icon" />
                  ) : (
                    <EyeOffIcon className="password-toggle-icon" />
                  )}
                </button>
              </div>
            </div>

            <button type="submit" className="login-submit-btn" disabled={isSubmitting}>
              <span className="login-submit-shine" aria-hidden="true" />
              <span className="login-submit-text">
                {isSubmitting ? 'CREATING...' : 'CREATE ACCOUNT'}
              </span>
            </button>

            <p className="card-footer-prompt">
              <span>Already have an account?</span>{' '}
              <button
                type="button"
                className="footer-gold-link"
                onClick={() => switchMode('login')}
              >
                Sign In
              </button>
            </p>
          </form>
        )}
      </section>

      <Modal
        open={demoOpen}
        onClose={() => setDemoOpen(false)}
        title="Demo accounts"
        subtitle="Frontend-only demo identities. Pick a role to auto-fill the login form."
        size="lg"
        footer={
          <Button variant="secondary" onClick={() => setDemoOpen(false)}>
            Close
          </Button>
        }
      >
        <div className="pm-demo-list">
          {DEMO_LOGIN_HINTS.map((hint) => (
            <div className="pm-demo-card" key={hint.username}>
              <div className="pm-demo-card-head">
                <span className="pm-badge pm-badge--accent">{hint.roleLabel}</span>
                <strong>{hint.name}</strong>
              </div>
              <dl className="pm-demo-creds">
                <div>
                  <dt>Email</dt>
                  <dd>{hint.email}</dd>
                </div>
                <div>
                  <dt>Username</dt>
                  <dd>{hint.username}</dd>
                </div>
                <div>
                  <dt>Password</dt>
                  <dd>{hint.password}</dd>
                </div>
              </dl>
              <Button size="sm" variant="secondary" onClick={() => useDemoAccount(hint)}>
                Use this account
              </Button>
            </div>
          ))}
        </div>
        <p className="pm-alert" style={{ marginTop: 14 }}>
          <AlertCircleIcon className="auth-feedback-icon" />
          <span>
            Demo credentials live only in this browser. Real deployments must authenticate against
            a backend with hashed passwords and server-side role checks.
          </span>
        </p>
      </Modal>
    </AuthLayout>
  );
}
