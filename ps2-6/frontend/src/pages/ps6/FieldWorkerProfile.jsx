import { useState, useEffect } from 'react';
import { Camera, KeyRound, Save, User, Briefcase } from 'lucide-react';
import { DEFAULT_AVATAR_URL } from '../../services/fieldWorkerSeedData.js';
import { formatShortDate, readImageAsDataUrl } from '../../utils/fieldWorkerWorkUtils.js';

export default function ProfilePage({ profile, onSaveProfile, onNotify }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(profile);
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageAsDataUrl(file, 480, 0.8);
      const updated = { ...profile, profilePhoto: dataUrl };
      setForm(updated);
      onSaveProfile(updated);
      onNotify('Profile photo updated and saved.', 'success');
    } catch (err) {
      onNotify(err.message || 'Unable to update photo.', 'error');
    }
    e.target.value = '';
  };

  const handleSavePersonal = (e) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.mobileNumber.trim()) {
      onNotify('Full name and mobile number are required.', 'warning');
      return;
    }
    if (!/^\d{10}$/.test(form.mobileNumber.trim())) {
      onNotify('Please enter a valid 10-digit mobile number.', 'warning');
      return;
    }
    onSaveProfile({
      ...profile,
      fullName: form.fullName.trim(),
      dateOfBirth: form.dateOfBirth,
      gender: form.gender,
      mobileNumber: form.mobileNumber.trim(),
      email: form.email.trim(),
      residentialAddress: form.residentialAddress.trim(),
    });
    setEditing(false);
    onNotify('Personal profile changes saved locally.', 'success');
  };

  const handlePasswordChange = (e) => {
    e.preventDefault();
    if (passwords.currentPassword !== profile.demoPassword) {
      onNotify('Current demo password does not match.', 'error');
      return;
    }
    if (passwords.newPassword.length < 6) {
      onNotify('New password must be at least 6 characters long.', 'warning');
      return;
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      onNotify('New password and confirmation do not match.', 'error');
      return;
    }
    onSaveProfile({ ...profile, demoPassword: passwords.newPassword });
    setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
    onNotify('Demo portal password updated successfully.', 'success');
  };

  return (
    <>
      <div className="section-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="section-title" style={{ fontSize: 22 }}>
            Personal Profile & Biodata
          </h1>
          <p className="section-subtitle">
            Manage personal contact details, profile photo, and portal credentials
          </p>
        </div>
        {!editing && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing(true)}>
            Edit Personal Info
          </button>
        )}
      </div>

      {/* Header Summary Card */}
      <section className="surface">
        <div className="profile-header-card">
          <div className="profile-photo-wrap">
            <img
              src={profile.profilePhoto || DEFAULT_AVATAR_URL}
              alt={profile.fullName}
              className="profile-photo"
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.src = DEFAULT_AVATAR_URL;
              }}
            />
            <label className="profile-photo-btn" title="Change profile photo" style={{ cursor: 'pointer' }}>
              <Camera size={16} />
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={handlePhotoUpload}
              />
            </label>
          </div>

          <div style={{ flex: 1, minWidth: 220 }}>
            <h2 style={{ fontSize: 22, marginBottom: 4 }}>{profile.fullName}</h2>
            <div className="meta-row" style={{ marginBottom: 6 }}>
              <span className="mono" style={{ color: 'var(--pm-info)', fontWeight: 600 }}>
                {profile.employeeId}
              </span>
              <span className="meta-sep">·</span>
              <span>{profile.designation}</span>
              <span className="meta-sep">·</span>
              <span style={{ color: 'var(--pm-success)', fontWeight: 600 }}>{profile.employeeStatus}</span>
            </div>
            <p className="section-subtitle">
              {profile.assignedDivision} · {profile.subdivision} · {profile.section}
            </p>
          </div>
        </div>
      </section>

      <div className="split-2">
        {/* Personal Information */}
        <section className="surface">
          <div className="section-header">
            <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <User size={18} color="var(--pm-info)" />
              Personal Information
            </h2>
          </div>

          {editing ? (
            <form onSubmit={handleSavePersonal} className="form-grid form-grid-2">
              <div className="form-field">
                <label className="form-label" htmlFor="prof-name">
                  Full Name<span className="req">*</span>
                </label>
                <input
                  id="prof-name"
                  className="form-input"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  required
                />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="prof-id">
                  Employee ID (Read-only)
                </label>
                <input id="prof-id" className="form-input mono" value={profile.employeeId} readOnly />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="prof-dob">
                  Date of Birth
                </label>
                <input
                  id="prof-dob"
                  type="date"
                  className="form-input"
                  value={form.dateOfBirth}
                  onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="prof-gender">
                  Gender
                </label>
                <select
                  id="prof-gender"
                  className="form-select"
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="prof-mobile">
                  Mobile Number<span className="req">*</span>
                </label>
                <input
                  id="prof-mobile"
                  className="form-input mono"
                  value={form.mobileNumber}
                  onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                  required
                />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="prof-email">
                  Email Address
                </label>
                <input
                  id="prof-email"
                  type="email"
                  className="form-input"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="form-field form-field-full">
                <label className="form-label" htmlFor="prof-address">
                  Residential Address
                </label>
                <textarea
                  id="prof-address"
                  className="form-textarea"
                  value={form.residentialAddress}
                  onChange={(e) => setForm({ ...form, residentialAddress: e.target.value })}
                />
              </div>
              <div className="form-field-full" style={{ display: 'flex', gap: 10 }}>
                <button type="submit" className="btn btn-primary">
                  <Save size={16} />
                  Save Changes
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setForm(profile);
                    setEditing(false);
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="info-grid">
              <div className="info-item">
                <div className="info-label">Full Name</div>
                <div className="info-value">{profile.fullName}</div>
              </div>
              <div className="info-item">
                <div className="info-label">Employee ID</div>
                <div className="info-value mono">{profile.employeeId}</div>
              </div>
              <div className="info-item">
                <div className="info-label">Date of Birth</div>
                <div className="info-value tabular">{formatShortDate(profile.dateOfBirth)}</div>
              </div>
              <div className="info-item">
                <div className="info-label">Gender</div>
                <div className="info-value">{profile.gender}</div>
              </div>
              <div className="info-item">
                <div className="info-label">Mobile Number</div>
                <div className="info-value mono">{profile.mobileNumber}</div>
              </div>
              <div className="info-item">
                <div className="info-label">Email Address</div>
                <div className="info-value">{profile.email}</div>
              </div>
              <div className="info-item" style={{ gridColumn: '1 / -1' }}>
                <div className="info-label">Residential Address</div>
                <div className="info-value">{profile.residentialAddress}</div>
              </div>
            </div>
          )}
        </section>

        {/* Professional Information */}
        <section className="surface">
          <div className="section-header">
            <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Briefcase size={18} color="var(--pm-info)" />
              Professional Information
            </h2>
          </div>

          <div className="info-grid">
            <div className="info-item">
              <div className="info-label">Designation</div>
              <div className="info-value">{profile.designation}</div>
            </div>
            <div className="info-item">
              <div className="info-label">Department</div>
              <div className="info-value">{profile.department}</div>
            </div>
            <div className="info-item">
              <div className="info-label">Assigned Division</div>
              <div className="info-value">{profile.assignedDivision}</div>
            </div>
            <div className="info-item">
              <div className="info-label">Subdivision</div>
              <div className="info-value">{profile.subdivision}</div>
            </div>
            <div className="info-item">
              <div className="info-label">Section</div>
              <div className="info-value">{profile.section}</div>
            </div>
            <div className="info-item">
              <div className="info-label">Supervisor Name</div>
              <div className="info-value">{profile.supervisorName}</div>
            </div>
            <div className="info-item">
              <div className="info-label">Joining Date</div>
              <div className="info-value tabular">{formatShortDate(profile.joiningDate)}</div>
            </div>
            <div className="info-item">
              <div className="info-label">Employee Status</div>
              <div className="info-value" style={{ color: 'var(--pm-success)' }}>
                {profile.employeeStatus}
              </div>
            </div>
          </div>
          <p className="form-hint" style={{ marginTop: 12 }}>
            Official department posting fields are managed by your division administrator.
          </p>
        </section>
      </div>

      {/* Password Change */}
      <section className="surface">
        <div className="section-header">
          <div>
            <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <KeyRound size={18} color="var(--pm-info)" />
              Change Portal Password
            </h2>
            <p className="section-subtitle">
              Demo credential stored locally in browser (default initial password: <span className="mono">field123</span>)
            </p>
          </div>
        </div>
        <form onSubmit={handlePasswordChange} className="form-grid form-grid-2">
          <div className="form-field">
            <label className="form-label" htmlFor="curr-pass">
              Current Password<span className="req">*</span>
            </label>
            <input
              id="curr-pass"
              type="password"
              className="form-input"
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="new-pass">
              New Password (min 6 chars)<span className="req">*</span>
            </label>
            <input
              id="new-pass"
              type="password"
              className="form-input"
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="conf-pass">
              Confirm New Password<span className="req">*</span>
            </label>
            <input
              id="conf-pass"
              type="password"
              className="form-input"
              value={passwords.confirmPassword}
              onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
              required
            />
          </div>
          <div className="form-field" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-secondary">
              Update Password
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
