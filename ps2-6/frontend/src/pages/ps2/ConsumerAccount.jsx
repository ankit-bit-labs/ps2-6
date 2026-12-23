import { useState, useEffect } from 'react';
import {
  UserIcon,
  EditIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  LockIcon,
  EyeIcon,
  EyeOffIcon,
} from '../../components/ps2/ConsumerIcons.jsx';
import { formatDate } from '../../utils/consumerBilling.js';

export default function AccountPage({
  profile,
  language,
  onSaveProfile,
  onPasswordUpdated,
  t,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    fullName: profile.fullName,
    email: profile.email,
    mobile: profile.mobile,
    address: profile.address,
  });
  const [formErrors, setFormErrors] = useState({});

  // Password form state
  const [pwForm, setPwForm] = useState({
    current: '',
    next: '',
    confirm: '',
  });
  const [pwErrors, setPwErrors] = useState({});
  const [showPw, setShowPw] = useState({ current: false, next: false, confirm: false });

  useEffect(() => {
    setFormData({
      fullName: profile.fullName,
      email: profile.email,
      mobile: profile.mobile,
      address: profile.address,
    });
  }, [profile]);

  const validateProfile = () => {
    const errs = {};
    if (!formData.fullName.trim() || formData.fullName.trim().length < 2) {
      errs.fullName = 'Please enter a valid full name.';
    }
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim());
    if (!emailOk) {
      errs.email = 'Please enter a valid email address.';
    }
    const digits = formData.mobile.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) {
      errs.mobile = 'Please enter a valid 10–15 digit mobile number.';
    }
    if (!formData.address.trim() || formData.address.trim().length < 8) {
      errs.address = 'Please enter your complete residential address.';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (!validateProfile()) return;
    onSaveProfile({
      fullName: formData.fullName.trim(),
      email: formData.email.trim(),
      mobile: formData.mobile.trim(),
      address: formData.address.trim(),
    });
    setIsEditing(false);
  };

  const handleCancelEdit = () => {
    setFormData({
      fullName: profile.fullName,
      email: profile.email,
      mobile: profile.mobile,
      address: profile.address,
    });
    setFormErrors({});
    setIsEditing(false);
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!pwForm.current.trim()) {
      errs.current = 'Enter your current demo password.';
    }
    if (pwForm.next.length < 8) {
      errs.next = 'New password must be at least 8 characters.';
    }
    if (pwForm.confirm !== pwForm.next) {
      errs.confirm = 'Passwords do not match.';
    }
    setPwErrors(errs);
    if (Object.keys(errs).length > 0) return;

    onPasswordUpdated({
      currentPassword: pwForm.current,
      newPassword: pwForm.next,
    });
    setPwForm({ current: '', next: '', confirm: '' });
  };

  const isActive = profile.status === 'Active';

  return (
    <div className="page-stack animate-page">
      <div>
        <h2 className="section-title" style={{ fontSize: '1.35rem' }}>
          {t.account.title}
        </h2>
        <p className="section-desc">{t.account.subtitle}</p>
      </div>

      <div className="account-grid">
        {/* Clean Profile Card with Profile Icon */}
        <section className="glass-card profile-card">
          <div className="profile-avatar-lg">
            <UserIcon size={38} />
          </div>
          <h3 className="profile-name">{profile.fullName}</h3>
          <div className="meta-line" style={{ justifyContent: 'center' }}>
            <span className="tabular">{profile.consumerId}</span>
            <span className="meta-sep" aria-hidden="true">·</span>
            <span className={`status-inline ${isActive ? 'normal' : 'critical'}`} style={{ fontSize: '0.8rem' }}>
              {isActive ? <CheckCircleIcon size={14} /> : <AlertTriangleIcon size={14} />}
              {isActive ? t.home.statusActive : t.home.statusInactive}
            </span>
          </div>

          <div className="profile-specs">
            <div className="profile-spec-row">
              <span className="profile-spec-label">{t.account.connectionNo}</span>
              <span className="profile-spec-value tabular">{profile.connectionNumber}</span>
            </div>
            <div className="profile-spec-row">
              <span className="profile-spec-label">{t.account.provider}</span>
              <span className="profile-spec-value">{profile.provider}</span>
            </div>
            <div className="profile-spec-row">
              <span className="profile-spec-label">{t.account.tariffPlan}</span>
              <span className="profile-spec-value">{profile.tariffPlan}</span>
            </div>
            <div className="profile-spec-row">
              <span className="profile-spec-label">{t.account.memberSince}</span>
              <span className="profile-spec-value tabular">{formatDate(profile.memberSince, language)}</span>
            </div>
          </div>
        </section>

        {/* Editable Forms Column */}
        <div className="account-forms">
          {/* Personal Details Form */}
          <section className="glass-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">{t.account.personalInfo}</h3>
                <p className="card-subtitle">{t.account.personalInfoSub}</p>
              </div>
              {!isEditing && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setIsEditing(true)}
                >
                  <EditIcon size={15} />
                  <span>{t.account.editProfile}</span>
                </button>
              )}
            </div>

            <form onSubmit={handleSaveProfile} noValidate>
              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="acc-name" className="form-label">
                    {t.account.fullName}
                  </label>
                  <input
                    id="acc-name"
                    type="text"
                    className={`form-input ${formErrors.fullName ? 'has-error' : ''}`}
                    value={formData.fullName}
                    onChange={(e) => setFormData((p) => ({ ...p, fullName: e.target.value }))}
                    disabled={!isEditing}
                  />
                  {formErrors.fullName && <span className="form-error">{formErrors.fullName}</span>}
                </div>

                <div className="form-field">
                  <label htmlFor="acc-consumer-id" className="form-label">
                    {t.account.consumerId}
                  </label>
                  <input
                    id="acc-consumer-id"
                    type="text"
                    className="form-input tabular"
                    value={profile.consumerId}
                    readOnly
                  />
                  <span className="form-hint">{t.account.readOnlyHint}</span>
                </div>

                <div className="form-field">
                  <label htmlFor="acc-email" className="form-label">
                    {t.account.email}
                  </label>
                  <input
                    id="acc-email"
                    type="email"
                    className={`form-input ${formErrors.email ? 'has-error' : ''}`}
                    value={formData.email}
                    onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                    disabled={!isEditing}
                  />
                  {formErrors.email && <span className="form-error">{formErrors.email}</span>}
                </div>

                <div className="form-field">
                  <label htmlFor="acc-mobile" className="form-label">
                    {t.account.mobile}
                  </label>
                  <input
                    id="acc-mobile"
                    type="tel"
                    className={`form-input tabular ${formErrors.mobile ? 'has-error' : ''}`}
                    value={formData.mobile}
                    onChange={(e) => setFormData((p) => ({ ...p, mobile: e.target.value }))}
                    disabled={!isEditing}
                  />
                  {formErrors.mobile && <span className="form-error">{formErrors.mobile}</span>}
                </div>

                <div className="form-field full-width">
                  <label htmlFor="acc-address" className="form-label">
                    {t.account.address}
                  </label>
                  <textarea
                    id="acc-address"
                    className={`form-textarea ${formErrors.address ? 'has-error' : ''}`}
                    style={{ minHeight: '78px' }}
                    value={formData.address}
                    onChange={(e) => setFormData((p) => ({ ...p, address: e.target.value }))}
                    disabled={!isEditing}
                  />
                  {formErrors.address && <span className="form-error">{formErrors.address}</span>}
                </div>

                <div className="form-field">
                  <label htmlFor="acc-conn" className="form-label">
                    {t.account.connectionNo}
                  </label>
                  <input
                    id="acc-conn"
                    type="text"
                    className="form-input tabular"
                    value={profile.connectionNumber}
                    readOnly
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="acc-provider" className="form-label">
                    {t.account.provider}
                  </label>
                  <input
                    id="acc-provider"
                    type="text"
                    className="form-input"
                    value={profile.provider}
                    readOnly
                  />
                </div>
              </div>

              {isEditing && (
                <div className="form-actions" style={{ marginTop: '20px' }}>
                  <button type="button" className="btn btn-secondary" onClick={handleCancelEdit}>
                    {t.account.cancel}
                  </button>
                  <button type="submit" className="btn btn-primary">
                    {t.account.saveChanges}
                  </button>
                </div>
              )}
            </form>
          </section>

          {/* Change Password Section */}
          <section className="glass-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">{t.account.securityTitle}</h3>
                <p className="card-subtitle">
                  {t.account.securitySub} · {t.account.lastPasswordChange}:{' '}
                  <span className="tabular">{formatDate(profile.passwordUpdatedAt, language)}</span>
                </p>
              </div>
              <span className="kpi-icon"><LockIcon size={17} /></span>
            </div>

            <form onSubmit={handlePasswordSubmit} noValidate>
              <div className="form-grid">
                <div className="form-field full-width">
                  <label htmlFor="pw-current" className="form-label">
                    {t.account.currentPassword}
                  </label>
                  <div className="input-with-action">
                    <input
                      id="pw-current"
                      type={showPw.current ? 'text' : 'password'}
                      className={`form-input ${pwErrors.current ? 'has-error' : ''}`}
                      value={pwForm.current}
                      onChange={(e) => setPwForm((p) => ({ ...p, current: e.target.value }))}
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      className="input-action-btn"
                      onClick={() => setShowPw((p) => ({ ...p, current: !p.current }))}
                      aria-label="Toggle password visibility"
                    >
                      {showPw.current ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                    </button>
                  </div>
                  {pwErrors.current && <span className="form-error">{pwErrors.current}</span>}
                </div>

                <div className="form-field">
                  <label htmlFor="pw-new" className="form-label">
                    {t.account.newPassword}
                  </label>
                  <div className="input-with-action">
                    <input
                      id="pw-new"
                      type={showPw.next ? 'text' : 'password'}
                      className={`form-input ${pwErrors.next ? 'has-error' : ''}`}
                      value={pwForm.next}
                      onChange={(e) => setPwForm((p) => ({ ...p, next: e.target.value }))}
                      placeholder="Min. 8 characters"
                    />
                    <button
                      type="button"
                      className="input-action-btn"
                      onClick={() => setShowPw((p) => ({ ...p, next: !p.next }))}
                      aria-label="Toggle password visibility"
                    >
                      {showPw.next ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                    </button>
                  </div>
                  {pwErrors.next && <span className="form-error">{pwErrors.next}</span>}
                </div>

                <div className="form-field">
                  <label htmlFor="pw-confirm" className="form-label">
                    {t.account.confirmPassword}
                  </label>
                  <div className="input-with-action">
                    <input
                      id="pw-confirm"
                      type={showPw.confirm ? 'text' : 'password'}
                      className={`form-input ${pwErrors.confirm ? 'has-error' : ''}`}
                      value={pwForm.confirm}
                      onChange={(e) => setPwForm((p) => ({ ...p, confirm: e.target.value }))}
                      placeholder="Repeat new password"
                    />
                    <button
                      type="button"
                      className="input-action-btn"
                      onClick={() => setShowPw((p) => ({ ...p, confirm: !p.confirm }))}
                      aria-label="Toggle password visibility"
                    >
                      {showPw.confirm ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                    </button>
                  </div>
                  {pwErrors.confirm && <span className="form-error">{pwErrors.confirm}</span>}
                </div>
              </div>

              <div className="form-actions" style={{ marginTop: '20px' }}>
                <button type="submit" className="btn btn-primary">
                  {t.account.updatePassword}
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
