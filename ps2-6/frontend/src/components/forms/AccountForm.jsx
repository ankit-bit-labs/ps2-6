import { useState } from 'react';
import { AtSign, Building2, Mail, Phone, ShieldCheck, User, UserRound } from 'lucide-react';
import Input from '../common/Input.jsx';
import Button from '../common/Button.jsx';
import { ROLE_META, ROLE_ORDER, ROLES, ACCOUNT_STATUS } from '../../utils/constants.js';
import { validateAccountDraft } from '../../utils/validators.js';

const EMPTY_VALUES = {
  fullName: '',
  username: '',
  email: '',
  role: ROLES.CONSUMER,
  employeeId: '',
  designation: '',
  department: '',
  phone: '',
  address: '',
  status: ACCOUNT_STATUS.ACTIVE,
  password: '',
};

/**
 * Create / edit user account form used by User Management.
 * mode: 'create' | 'edit'
 */
export default function AccountForm({
  mode = 'create',
  initialValues,
  onSubmit,
  onCancel,
  submitting = false,
  serverError = '',
}) {
  const [values, setValues] = useState(() => ({ ...EMPTY_VALUES, ...(initialValues || {}) }));
  const [errors, setErrors] = useState({});

  const setField = (field) => (event) => {
    const value = event.target.value;
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = {};
    const requirePassword = mode === 'create';
    const draft = {
      ...values,
      employeeId: values.employeeId?.trim() || '',
      designation: values.designation?.trim() || ROLE_META[values.role]?.label || '',
      department: values.department?.trim() || '',
      password: requirePassword ? values.password : values.password || undefined,
    };

    const generalError = validateAccountDraft(draft, { requirePassword });
    if (generalError) {
      if (generalError.toLowerCase().includes('full name')) nextErrors.fullName = generalError;
      else if (generalError.toLowerCase().includes('email')) nextErrors.email = generalError;
      else if (generalError.toLowerCase().includes('username')) nextErrors.username = generalError;
      else if (generalError.toLowerCase().includes('role')) nextErrors.role = generalError;
      else nextErrors.password = generalError;
    }

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    onSubmit?.({
      fullName: values.fullName.trim(),
      username: values.username.trim(),
      email: values.email.trim(),
      role: values.role,
      employeeId: values.employeeId.trim(),
      designation: values.designation.trim() || ROLE_META[values.role]?.label || '',
      department: values.department.trim(),
      phone: values.phone.trim(),
      address: values.address.trim(),
      status: values.status,
      ...(values.password ? { password: values.password } : {}),
    });
  };

  return (
    <form className="pm-account-form" onSubmit={handleSubmit} noValidate>
      <div className="pm-form-grid">
        <Input
          id="acct-fullname"
          label="Full name"
          icon={User}
          required
          placeholder="e.g. Priya Behera"
          value={values.fullName}
          onChange={setField('fullName')}
          error={errors.fullName}
        />
        <Input
          id="acct-username"
          label="Username"
          icon={AtSign}
          required
          placeholder="e.g. priya.behera"
          value={values.username}
          onChange={setField('username')}
          error={errors.username}
          hint="No spaces, at least 3 characters."
        />
        <Input
          id="acct-email"
          label="Email address"
          type="email"
          icon={Mail}
          required
          placeholder="name@powermonitor.test"
          value={values.email}
          onChange={setField('email')}
          error={errors.email}
        />
        <Input
          id="acct-role"
          label="Role"
          as="select"
          icon={ShieldCheck}
          required
          value={values.role}
          onChange={setField('role')}
          error={errors.role}
        >
          {ROLE_ORDER.map((role) => (
            <option key={role} value={role}>
              {ROLE_META[role].label}
            </option>
          ))}
        </Input>
        <Input
          id="acct-employee"
          label="Employee / Consumer ID"
          icon={UserRound}
          placeholder="Auto-generated when left blank"
          value={values.employeeId}
          onChange={setField('employeeId')}
        />
        <Input
          id="acct-designation"
          label="Designation"
          placeholder="Defaults to role label"
          value={values.designation}
          onChange={setField('designation')}
        />
        <Input
          id="acct-department"
          label="Department / Division"
          icon={Building2}
          placeholder="e.g. Bhubaneswar Central Division"
          value={values.department}
          onChange={setField('department')}
        />
        <Input
          id="acct-phone"
          label="Phone"
          icon={Phone}
          placeholder="+91 90000 00000"
          value={values.phone}
          onChange={setField('phone')}
        />
        <Input
          id="acct-address"
          label="Address"
          as="textarea"
          className="pm-field--full"
          rows={2}
          placeholder="Street, city, state, PIN"
          value={values.address}
          onChange={setField('address')}
        />
        <Input
          id="acct-status"
          label="Account status"
          as="select"
          value={values.status}
          onChange={setField('status')}
        >
          <option value={ACCOUNT_STATUS.ACTIVE}>Active</option>
          <option value={ACCOUNT_STATUS.INACTIVE}>Inactive</option>
        </Input>
        <Input
          id="acct-password"
          label={mode === 'create' ? 'Initial password' : 'New password (optional)'}
          type="password"
          autoComplete="new-password"
          required={mode === 'create'}
          placeholder={mode === 'create' ? 'Minimum 6 characters' : 'Leave blank to keep current password'}
          value={values.password}
          onChange={setField('password')}
          error={errors.password}
          hint={
            mode === 'create'
              ? 'Share this demo password with the user; they can change it anytime.'
              : 'Only fill this to reset the password from the admin console.'
          }
        />
      </div>

      {serverError ? (
        <p className="pm-modal-error" role="alert">
          {serverError}
        </p>
      ) : null}

      <div className="pm-account-form-actions">
        <Button variant="ghost" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" loading={submitting}>
          {mode === 'create' ? 'Create account' : 'Save changes'}
        </Button>
      </div>
    </form>
  );
}
