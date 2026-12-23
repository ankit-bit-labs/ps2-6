import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from './AuthLayout.jsx';
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckCircleIcon,
  EyeOffIcon,
  EyeOpenIcon,
  LockIcon,
  MailIcon,

} from '../../components/auth/Icons.tsx';
import authService from '../../services/authService.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import { isStrongEnoughPassword } from '../../utils/validators.js';

/**
 * Demo password reset flow: request a one-time code (shown on screen because
 * there is no mail backend in this frontend-only build), then set a new
 * password that persists in localStorage for whichever role owns the account.
 */
export default function ForgotPassword() {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useNotifications();

  const [step, setStep] = useState('request');
  const [identifier, setIdentifier] = useState(location.state?.identifier || '');
  const [requestInfo, setRequestInfo] = useState(null);
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (location.state?.identifier) setIdentifier(location.state.identifier);
  }, [location.state]);

  const handleRequest = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    const cleanId = identifier.trim();
    if (!cleanId) {
      setErrorMessage('Enter the email, username or employee ID for your account.');
      return;
    }
    setIsSubmitting(true);
    try {
      const result = await authService.requestPasswordReset(cleanId);
      setRequestInfo(result);
      setCode(result.token);
      setIdentifier(result.identifier);
      setStep('reset');
      setSuccessMessage(
        `Reset code generated for ${result.identifier}. In production this arrives by email or SMS.`
      );
    } catch (error) {
      setErrorMessage(error.message || 'Could not start password reset.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    if (!String(code).trim()) {
      setErrorMessage('Enter the reset code.');
      return;
    }
    if (!isStrongEnoughPassword(newPassword)) {
      setErrorMessage('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }
    setIsSubmitting(true);
    try {
      const account = await authService.resetPassword({
        identifier,
        token: code,
        newPassword,
        confirmPassword,
      });
      setNewPassword('');
      setConfirmPassword('');
      setCode('');
      setStep('done');
      setSuccessMessage(
        `Password updated for ${account.fullName}. You can now sign in with your new password.`
      );
      toast('Password reset complete. Sign in with your new password.', 'success', {
        title: 'Password updated',
      });
    } catch (error) {
      setErrorMessage(error.message || 'Could not reset password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <section className="login-card" aria-label="Reset your Smart Utility Management System password">
        <div className="login-card-sheen" aria-hidden="true" />

        <header className="login-header">
          <h1 className="login-brand-name">Smart Utility Management System</h1>
          <p className="konark-subtitle">
            {step === 'request'
              ? 'Recover access to your Smart Utility Management System account'
              : step === 'reset'
              ? 'Enter your reset code and choose a new password'
              : 'Your password has been reset'}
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

        {step === 'request' ? (
          <form className="login-form" onSubmit={handleRequest} noValidate>
            <div className="input-group">
              <label htmlFor="forgot-identifier" className="sr-only">
                Email, username or employee ID
              </label>
              <div className="input-shell">
                <MailIcon className="input-leading-icon" />
                <input
                  id="forgot-identifier"
                  name="identifier"
                  type="text"
                  autoComplete="username"
                  placeholder="Email, username or employee ID"
                  value={identifier}
                  onChange={(event) => {
                    setIdentifier(event.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  required
                />
              </div>
            </div>

            <button type="submit" className="login-submit-btn" disabled={isSubmitting}>
              <span className="login-submit-shine" aria-hidden="true" />
              <span className="login-submit-text">
                {isSubmitting ? 'GENERATING CODE...' : 'SEND RESET CODE'}
              </span>
            </button>

            <div className="back-link-row">
              <button
                type="button"
                className="back-inline-btn"
                onClick={() => navigate('/login')}
              >
                <ArrowLeftIcon className="back-inline-icon" />
                <span>Back to Login</span>
              </button>
            </div>
          </form>
        ) : null}

        {step === 'reset' ? (
          <form className="login-form" onSubmit={handleReset} noValidate>
            <div className="pm-reset-code-box" role="status">
              <span className="pm-reset-code-label">Demo verification code</span>
              <strong className="pm-reset-code">{requestInfo?.token}</strong>
              <span className="pm-reset-code-hint">
                Prefilled below for this demo. Valid for 15 minutes.
              </span>
            </div>

            <div className="input-group">
              <label htmlFor="reset-code" className="sr-only">
                Reset code
              </label>
              <div className="input-shell">
                <LockIcon className="input-leading-icon" />
                <input
                  id="reset-code"
                  name="code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="6-digit reset code"
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="reset-password" className="sr-only">
                New password
              </label>
              <div className="input-shell">
                <LockIcon className="input-leading-icon" />
                <input
                  id="reset-password"
                  name="newPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="New password (min 6 chars)"
                  value={newPassword}
                  onChange={(event) => {
                    setNewPassword(event.target.value);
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
              <label htmlFor="reset-confirm" className="sr-only">
                Confirm new password
              </label>
              <div className="input-shell">
                <LockIcon className="input-leading-icon" />
                <input
                  id="reset-confirm"
                  name="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  required
                />
              </div>
            </div>

            <button type="submit" className="login-submit-btn" disabled={isSubmitting}>
              <span className="login-submit-shine" aria-hidden="true" />
              <span className="login-submit-text">
                {isSubmitting ? 'UPDATING...' : 'RESET PASSWORD'}
              </span>
            </button>

            <div className="back-link-row">
              <button
                type="button"
                className="back-inline-btn"
                onClick={() => {
                  setStep('request');
                  setErrorMessage('');
                  setSuccessMessage('');
                }}
              >
                <ArrowLeftIcon className="back-inline-icon" />
                <span>Use a different account</span>
              </button>
            </div>
          </form>
        ) : null}

        {step === 'done' ? (
          <div className="login-form">
            <button
              type="button"
              className="login-submit-btn"
              onClick={() => navigate('/login', { state: { identifier } })}
            >
              <span className="login-submit-shine" aria-hidden="true" />
              <span className="login-submit-text">BACK TO LOGIN</span>
            </button>
          </div>
        ) : null}
      </section>
    </AuthLayout>
  );
}
