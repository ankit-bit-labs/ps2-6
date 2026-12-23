import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  TriangleAlert,
  UserCircle,
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import Input from '../../components/common/Input.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import { getInitials, formatDateTime } from '../../utils/formatDate.js';
import { isEmail, validatePasswordChange } from '../../utils/validators.js';

const buildProfileForm = (user) => ({
  fullName: user?.fullName || '',
  email: user?.email || '',
  username: user?.username || '',
  phone: user?.phone || '',
  designation: user?.designation || '',
  department: user?.department || '',
  address: user?.address || '',
});

/**
 * Shared profile page for every role. Edits and password changes go through
 * the unified AuthContext/authService so they persist with the login account.
 */
export default function Profile() {
  const { user, roleMeta, updateProfile, changePassword, refresh } = useAuth();
  const { toast } = useNotifications();

  const [profileForm, setProfileForm] = useState(() => buildProfileForm(user));
  const [profileErrors, setProfileErrors] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [pwError, setPwError] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  // Re-sync the form when the signed-in account changes (e.g. Authority testing roles).
  useEffect(() => {
    setProfileForm(buildProfileForm(user));
    setProfileErrors({});
    setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setPwError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  if (!user) return null;

  const updateField = (field) => (event) => {
    const value = event.target.value;
    setProfileForm((prev) => ({ ...prev, [field]: value }));
    if (profileErrors[field] || profileErrors.form) {
      setProfileErrors((prev) => ({ ...prev, [field]: '', form: '' }));
    }
  };

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    const errors = {};
    if (profileForm.fullName.trim().length < 2) errors.fullName = 'Enter your full name.';
    if (!isEmail(profileForm.email)) errors.email = 'Enter a valid email address.';
    const username = profileForm.username.trim();
    if (username.length < 3 || /\s/.test(username)) {
      errors.username = 'Username must be at least 3 characters with no spaces.';
    }
    setProfileErrors(errors);
    if (Object.keys(errors).length) return;

    setSavingProfile(true);
    try {
      const updated = await updateProfile({
        fullName: profileForm.fullName.trim(),
        email: profileForm.email.trim().toLowerCase(),
        username,
        phone: profileForm.phone.trim(),
        designation: profileForm.designation.trim(),
        department: profileForm.department.trim(),
        address: profileForm.address.trim(),
      });
      setProfileForm(buildProfileForm(updated));
      toast('Your profile details were saved.', 'success', { title: 'Profile updated' });
    } catch (error) {
      setProfileErrors({ form: error.message || 'Could not save your profile.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const updatePwField = (field) => (event) => {
    const value = event.target.value;
    setPwForm((prev) => ({ ...prev, [field]: value }));
    if (pwError) setPwError('');
  };

  const handleChangePassword = async (event) => {
    event.preventDefault();
    const validationError = validatePasswordChange(pwForm);
    if (validationError) {
      setPwError(validationError);
      return;
    }
    setSavingPw(true);
    try {
      await changePassword(pwForm);
      refresh();
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast('Password updated. Use the new password next time you sign in.', 'success', {
        title: 'Password changed',
      });
    } catch (error) {
      setPwError(error.message || 'Could not update your password.');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <section className="pm-page">
      <div className="pm-page-head">
        <div className="pm-page-head-copy">
          <span className="pm-eyebrow">
            <UserCircle size={14} /> Account
          </span>
          <h2>My Profile</h2>
          <p>
            Manage the details attached to your unified Smart Utility Management System login. Changes apply to every
            dashboard your role can open.
          </p>
        </div>
      </div>

      <div className="pm-profile-layout">
        <div className="pm-card pm-profile-hero">
          <span className="pm-avatar pm-avatar--lg">{getInitials(user.fullName)}</span>
          <h3 className="pm-profile-hero-name">{user.fullName}</h3>
          <p className="pm-profile-hero-meta">
            {roleMeta?.label || user.role} · {user.employeeId || user.username}
          </p>
          <div className="pm-chip-list" style={{ justifyContent: 'center' }}>
            <span className="pm-chip pm-chip--accent">{roleMeta?.shortLabel || 'Member'}</span>
            <span
              className={`pm-badge ${
                user.status === 'Active' ? 'pm-badge--success' : 'pm-badge--danger'
              }`}
            >
              {user.status || 'Active'}
            </span>
          </div>

          <dl className="pm-kv-list">
            <div className="pm-kv">
              <dt>Email</dt>
              <dd>{user.email}</dd>
            </div>
            <div className="pm-kv">
              <dt>Username</dt>
              <dd className="pm-mono">{user.username}</dd>
            </div>
            <div className="pm-kv">
              <dt>Employee / Consumer ID</dt>
              <dd className="pm-mono">{user.employeeId || '—'}</dd>
            </div>
            <div className="pm-kv">
              <dt>Dashboard</dt>
              <dd className="pm-mono">{roleMeta?.dashboardPath || '—'}</dd>
            </div>
            <div className="pm-kv">
              <dt>Account created</dt>
              <dd>{formatDateTime(user.createdAt)}</dd>
            </div>
            <div className="pm-kv">
              <dt>Password updated</dt>
              <dd>{formatDateTime(user.passwordUpdatedAt || user.updatedAt)}</dd>
            </div>
          </dl>
        </div>

        <div className="pm-profile-stack">
          <form className="pm-card pm-profile-form" onSubmit={handleSaveProfile} noValidate>
            <div className="pm-card-head">
              <div>
                <h3 className="pm-card-title">Profile details</h3>
                <p className="pm-card-subtitle">
                  Your name, contact details and posting information.
                </p>
              </div>
              <span className="pm-kpi-icon tone-info">
                <UserCircle size={17} />
              </span>
            </div>

            {profileErrors.form ? (
              <p className="pm-alert pm-alert--danger" role="alert">
                <TriangleAlert size={16} aria-hidden="true" />
                <span>{profileErrors.form}</span>
              </p>
            ) : null}

            <div className="pm-grid-2">
              <Input
                id="profile-fullname"
                label="Full name"
                value={profileForm.fullName}
                onChange={updateField('fullName')}
                error={profileErrors.fullName}
                required
              />
              <Input
                id="profile-email"
                type="email"
                label="Email address"
                icon={Mail}
                value={profileForm.email}
                onChange={updateField('email')}
                error={profileErrors.email}
                required
              />
            </div>

            <div className="pm-grid-2">
              <Input
                id="profile-username"
                label="Username"
                value={profileForm.username}
                onChange={updateField('username')}
                error={profileErrors.username}
                hint="Used to sign in alongside your email."
                required
              />
              <Input
                id="profile-phone"
                label="Phone"
                icon={Phone}
                value={profileForm.phone}
                onChange={updateField('phone')}
                placeholder="+91 90000 00000"
              />
            </div>

            <div className="pm-grid-2">
              <Input
                id="profile-designation"
                label="Designation"
                value={profileForm.designation}
                onChange={updateField('designation')}
              />
              <Input
                id="profile-department"
                label="Department"
                value={profileForm.department}
                onChange={updateField('department')}
              />
            </div>

            <Input
              as="textarea"
              id="profile-address"
              label="Address"
              rows={2}
              value={profileForm.address}
              onChange={updateField('address')}
              placeholder="Street, city, state, PIN"
            />

            <div className="pm-form-actions">
              <Button
                type="submit"
                variant="primary"
                icon={Save}
                loading={savingProfile}
              >
                Save changes
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setProfileForm(buildProfileForm(user));
                  setProfileErrors({});
                }}
                disabled={savingProfile}
              >
                Reset form
              </Button>
            </div>
          </form>

          <form className="pm-card pm-profile-form" onSubmit={handleChangePassword} noValidate>
            <div className="pm-card-head">
              <div>
                <h3 className="pm-card-title">Change password</h3>
                <p className="pm-card-subtitle">
                  Updates the password used on the unified login page for every dashboard.
                </p>
              </div>
              <span className="pm-kpi-icon">
                <KeyRound size={17} />
              </span>
            </div>

            {pwError ? (
              <p className="pm-alert pm-alert--danger" role="alert">
                <TriangleAlert size={16} aria-hidden="true" />
                <span>{pwError}</span>
              </p>
            ) : (
              <p className="pm-alert pm-alert--success">
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>
                  Your password is stored in this browser for the frontend demo. In production this
                  form should call a backend endpoint that hashes and verifies credentials.
                </span>
              </p>
            )}

            <Input
              id="profile-current-password"
              type="password"
              label="Current password"
              icon={Lock}
              autoComplete="current-password"
              value={pwForm.currentPassword}
              onChange={updatePwField('currentPassword')}
              required
            />
            <div className="pm-grid-2">
              <Input
                id="profile-new-password"
                type="password"
                label="New password"
                icon={Lock}
                autoComplete="new-password"
                value={pwForm.newPassword}
                onChange={updatePwField('newPassword')}
                hint="At least 6 characters."
                required
              />
              <Input
                id="profile-confirm-password"
                type="password"
                label="Confirm new password"
                icon={Lock}
                autoComplete="new-password"
                value={pwForm.confirmPassword}
                onChange={updatePwField('confirmPassword')}
                required
              />
            </div>

            <div className="pm-form-actions">
              <Button type="submit" variant="primary" icon={ShieldCheck} loading={savingPw}>
                Update password
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
                  setPwError('');
                }}
                disabled={savingPw}
              >
                Clear
              </Button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
