import { useMemo, useState } from 'react';
import {
  KeyRound,
  Pencil,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import Input from '../../components/common/Input.jsx';
import Modal from '../../components/common/Modal.jsx';
import AccountForm from '../../components/forms/AccountForm.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import authService from '../../services/authService.js';
import {
  ACCOUNT_STATUS,
  ROLE_META,
  ROLE_ORDER,
  ROLES,
  getRoleMeta,
} from '../../utils/constants.js';
import { getInitials } from '../../utils/formatDate.js';

const ROLE_BADGE = {
  [ROLES.AUTHORITY]: 'pm-badge--warning',
  [ROLES.ANALYTICS]: 'pm-badge--info',
  [ROLES.CONSUMER]: 'pm-badge--success',
  [ROLES.FIELD_WORKER]: 'pm-badge--violet',
  [ROLES.GRIEVANCE_AGENT]: 'pm-badge--danger',
};

export default function UserManagement() {
  const { user } = useAuth();
  const { toast } = useNotifications();

  const [accounts, setAccounts] = useState(() => authService.getAccounts());
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [formState, setFormState] = useState(null); // { mode, account }
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetting, setResetting] = useState(false);

  const refreshAccounts = () => setAccounts(authService.getAccounts());

  const stats = useMemo(() => {
    const active = accounts.filter((a) => a.status === ACCOUNT_STATUS.ACTIVE).length;
    const admins = accounts.filter((a) => a.role === ROLES.AUTHORITY).length;
    const staff = accounts.filter((a) =>
      [ROLES.ANALYTICS, ROLES.FIELD_WORKER, ROLES.GRIEVANCE_AGENT].includes(a.role)
    ).length;
    return { total: accounts.length, active, inactive: accounts.length - active, staff, admins };
  }, [accounts]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return accounts.filter((account) => {
      if (roleFilter !== 'all' && account.role !== roleFilter) return false;
      if (statusFilter !== 'all' && account.status !== statusFilter) return false;
      if (!needle) return true;
      return [account.fullName, account.email, account.username, account.employeeId, account.department]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle));
    });
  }, [accounts, query, roleFilter, statusFilter]);

  const openCreate = () => {
    setFormError('');
    setFormState({ mode: 'create', account: null });
  };

  const openEdit = (account) => {
    setFormError('');
    setFormState({ mode: 'edit', account });
  };

  const handleSubmit = async (payload) => {
    if (!formState) return;
    setSubmitting(true);
    setFormError('');
    try {
      if (formState.mode === 'create') {
        const created = await authService.createAccount(payload);
        toast(`Account created for ${created.fullName}.`, 'success', { title: 'User created' });
      } else {
        const updated = await authService.updateAccount(formState.account.id, payload);
        toast(`Saved changes to ${updated.fullName}.`, 'success', { title: 'User updated' });
      }
      setFormState(null);
      refreshAccounts();
    } catch (error) {
      setFormError(error.message || 'Could not save the account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (account) => {
    const nextStatus =
      account.status === ACCOUNT_STATUS.ACTIVE ? ACCOUNT_STATUS.INACTIVE : ACCOUNT_STATUS.ACTIVE;
    try {
      await authService.setAccountStatus(account.id, nextStatus);
      refreshAccounts();
      toast(
        `${account.fullName} is now ${nextStatus.toLowerCase()}.`,
        nextStatus === ACCOUNT_STATUS.ACTIVE ? 'success' : 'info',
        { title: 'Account status updated' }
      );
    } catch (error) {
      toast(error.message || 'Could not change account status.', 'error', { title: 'Update failed' });
    }
  };

  const openReset = (account) => {
    setResetTarget(account);
    setNewPassword('');
    setConfirmPassword('');
    setResetError('');
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();
    if (!resetTarget) return;
    if (newPassword.length < 6) {
      setResetError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError('Passwords do not match.');
      return;
    }
    setResetting(true);
    setResetError('');
    try {
      await authService.adminResetPassword(resetTarget.id, newPassword);
      toast(`Password reset for ${resetTarget.fullName}. Share the new password securely.`, 'success', {
        title: 'Password reset',
      });
      setResetTarget(null);
      refreshAccounts();
    } catch (error) {
      setResetError(error.message || 'Could not reset the password.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <section className="pm-page">
      <div className="pm-page-head">
        <div className="pm-page-head-copy">
          <span className="pm-eyebrow">
            <Users size={14} /> Administration
          </span>
          <h2>User Management</h2>
          <p>
            Create, edit, activate or deactivate unified login accounts and assign each person a
            role. Consumers can also self-register from the login page.
          </p>
        </div>
        <div className="pm-page-actions">
          <Button icon={UserPlus} onClick={openCreate}>
            Add user
          </Button>
        </div>
      </div>

      <div className="pm-kpi-grid">
        <div className="pm-kpi">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">Total users</span>
            <span className="pm-kpi-icon" style={{ color: 'var(--pm-info)' }}>
              <Users size={17} />
            </span>
          </div>
          <div className="pm-kpi-value">{stats.total}</div>
          <div className="pm-kpi-meta">All roles combined</div>
        </div>
        <div className="pm-kpi">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">Active</span>
            <span className="pm-kpi-icon" style={{ color: 'var(--pm-success)' }}>
              <UserCheck size={17} />
            </span>
          </div>
          <div className="pm-kpi-value">{stats.active}</div>
          <div className="pm-kpi-meta">Can sign in right now</div>
        </div>
        <div className="pm-kpi">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">Deactivated</span>
            <span className="pm-kpi-icon" style={{ color: 'var(--pm-danger)' }}>
              <UserX size={17} />
            </span>
          </div>
          <div className="pm-kpi-value">{stats.inactive}</div>
          <div className="pm-kpi-meta">Sign-in blocked</div>
        </div>
        <div className="pm-kpi">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">Operations staff</span>
            <span className="pm-kpi-icon" style={{ color: 'var(--pm-violet)' }}>
              <ShieldCheck size={17} />
            </span>
          </div>
          <div className="pm-kpi-value">{stats.staff}</div>
          <div className="pm-kpi-meta">Analytics · Field · Grievance</div>
        </div>
      </div>

      <div className="pm-card">
        <div className="pm-toolbar" style={{ marginBottom: 14 }}>
          <Input
            id="user-search"
            icon={Search}
            placeholder="Search name, email, username or ID…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search users"
          />
          <select
            className="pm-toolbar-select"
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
            aria-label="Filter by role"
          >
            <option value="all">All roles</option>
            {ROLE_ORDER.map((role) => (
              <option key={role} value={role}>
                {ROLE_META[role].label}
              </option>
            ))}
          </select>
          <select
            className="pm-toolbar-select"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            <option value={ACCOUNT_STATUS.ACTIVE}>Active</option>
            <option value={ACCOUNT_STATUS.INACTIVE}>Inactive</option>
          </select>
          <span className="pm-toolbar-spacer" />
          <span className="pm-toolbar-count">
            {filtered.length} of {accounts.length} accounts
          </span>
        </div>

        {filtered.length ? (
          <div className="pm-table-wrap">
            <table className="pm-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Employee / Consumer ID</th>
                  <th>Status</th>
                  <th className="is-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((account) => {
                  const isSelf = account.id === user?.id;
                  const active = account.status === ACCOUNT_STATUS.ACTIVE;
                  return (
                    <tr key={account.id}>
                      <td>
                        <div className="pm-row-person">
                          <span
                            className={`pm-avatar pm-avatar--sm${
                              account.role === ROLES.AUTHORITY ? '' : ' pm-avatar--role'
                            }`}
                          >
                            {getInitials(account.fullName)}
                          </span>
                          <span className="pm-row-person-copy">
                            <strong>
                              {account.fullName}
                              {isSelf ? ' (you)' : ''}
                            </strong>
                            <small>{account.email}</small>
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className={`pm-badge ${ROLE_BADGE[account.role] || ''}`}>
                          {getRoleMeta(account.role).shortLabel}
                        </span>
                      </td>
                      <td>
                        <span className="pm-mono">{account.employeeId || '—'}</span>
                      </td>
                      <td>
                        <span
                          className={`pm-badge ${
                            active ? 'pm-badge--success' : 'pm-badge--danger'
                          }`}
                        >
                          {account.status}
                        </span>
                      </td>
                      <td>
                        <div className="pm-table-actions">
                          <button
                            type="button"
                            className="pm-icon-btn"
                            title="Edit account"
                            aria-label={`Edit ${account.fullName}`}
                            onClick={() => openEdit(account)}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="pm-icon-btn"
                            title="Reset password"
                            aria-label={`Reset password for ${account.fullName}`}
                            onClick={() => openReset(account)}
                          >
                            <KeyRound size={15} />
                          </button>
                          <button
                            type="button"
                            className={`pm-icon-btn${active ? ' is-danger' : ''}`}
                            title={active ? 'Deactivate account' : 'Activate account'}
                            aria-label={`${active ? 'Deactivate' : 'Activate'} ${account.fullName}`}
                            disabled={isSelf}
                            onClick={() => handleToggleStatus(account)}
                          >
                            {active ? <UserX size={15} /> : <UserCheck size={15} />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="pm-empty">
            <strong>No accounts match these filters</strong>
            <p>Try a different search term, role or status.</p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setQuery('');
                setRoleFilter('all');
                setStatusFilter('all');
              }}
            >
              Clear filters
            </Button>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(formState)}
        onClose={() => setFormState(null)}
        title={formState?.mode === 'edit' ? 'Edit user account' : 'Create user account'}
        subtitle={
          formState?.mode === 'edit'
            ? `Update profile, role and status for ${formState?.account?.fullName}.`
            : 'The new user can sign in immediately with the initial password you set.'
        }
        size="lg"
      >
        {formState ? (
          <AccountForm
            key={formState.account?.id || 'create'}
            mode={formState.mode}
            initialValues={
              formState.mode === 'edit'
                ? {
                    fullName: formState.account.fullName || '',
                    username: formState.account.username || '',
                    email: formState.account.email || '',
                    role: formState.account.role || ROLES.CONSUMER,
                    employeeId: formState.account.employeeId || '',
                    designation: formState.account.designation || '',
                    department: formState.account.department || '',
                    phone: formState.account.phone || '',
                    address: formState.account.address || '',
                    status: formState.account.status || ACCOUNT_STATUS.ACTIVE,
                    password: '',
                  }
                : undefined
            }
            onSubmit={handleSubmit}
            onCancel={() => setFormState(null)}
            submitting={submitting}
            serverError={formError}
          />
        ) : null}
      </Modal>

      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title="Reset user password"
        subtitle={
          resetTarget
            ? `Set a new password for ${resetTarget.fullName} (${resetTarget.username}).`
            : ''
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setResetTarget(null)} disabled={resetting}>
              Cancel
            </Button>
            <Button type="submit" form="pm-reset-password-form" loading={resetting} icon={KeyRound}>
              Reset password
            </Button>
          </>
        }
      >
        <form id="pm-reset-password-form" onSubmit={handleResetPassword} noValidate>
          <div className="pm-form-grid">
            <Input
              id="admin-reset-new"
              label="New password"
              type="password"
              required
              autoComplete="new-password"
              placeholder="Minimum 6 characters"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
            <Input
              id="admin-reset-confirm"
              label="Confirm new password"
              type="password"
              required
              autoComplete="new-password"
              placeholder="Repeat the new password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </div>
          {resetError ? (
            <p className="pm-modal-error" role="alert" style={{ marginTop: 12 }}>
              {resetError}
            </p>
          ) : null}
          <p className="pm-modal-note" style={{ marginTop: 12 }}>
            The new password replaces the old one immediately and works on the unified login page
            for this account&apos;s role.
          </p>
        </form>
      </Modal>
    </section>
  );
}
