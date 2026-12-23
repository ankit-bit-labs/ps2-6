import { useState, useMemo } from 'react';
import { IconSearch, IconPlus, IconClose, IconEdit, IconShield } from '../../components/admin/Icons.jsx';
import { ROLE_DEFINITIONS, PERMISSION_KEYS } from '../../services/authorityDemoData.js';

export function AccessRolesView({
  users,
  divisions,
  rolePermissions,
  currentUser,
  onAddUser,
  onUpdateUser,
  onTogglePermission,
}) {
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [passwordTarget, setPasswordTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  const [draft, setDraft] = useState({
    fullName: '',
    employeeId: '',
    designation: '',
    department: 'Directorate of Power Operations',
    divisionId: 'ALL',
    email: '',
    mobile: '',
    role: 'division_officer',
    accessKey: '',
  });

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.employeeId.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.designation.toLowerCase().includes(q)
    );
  }, [users, search]);

  const roleName = (id) => ROLE_DEFINITIONS.find((r) => r.id === id)?.name || id;
  const divLabel = (id) =>
    id === 'ALL' ? 'All Divisions' : divisions.find((d) => d.id === id)?.name || id;

  const handleSaveUser = (e) => {
    e.preventDefault();
    if (!draft.fullName.trim() || !draft.email.trim()) return;
    if (editingUser) {
      onUpdateUser(editingUser.id, {
        fullName: draft.fullName.trim(),
        employeeId: draft.employeeId.trim(),
        designation: draft.designation.trim(),
        department: draft.department.trim(),
        divisionId: draft.divisionId,
        email: draft.email.trim(),
        mobile: draft.mobile.trim(),
        role: draft.role,
      });
    } else {
      onAddUser({
        ...draft,
        fullName: draft.fullName.trim(),
        email: draft.email.trim(),
        employeeId: draft.employeeId.trim() || `EMP-${String(users.length + 1).padStart(3, '0')}`,
      });
    }
    setEditingUser(null);
    setShowAddModal(false);
  };

  const openEdit = (u) => {
    setEditingUser(u);
    setDraft({
      fullName: u.fullName,
      employeeId: u.employeeId,
      designation: u.designation,
      department: u.department,
      divisionId: u.divisionId,
      email: u.email,
      mobile: u.mobile,
      role: u.role,
      accessKey: '',
    });
    setShowAddModal(true);
  };

  const handleResetPassword = (e) => {
    e.preventDefault();
    if (!passwordTarget || newPassword.length < 4) return;
    onUpdateUser(passwordTarget.id, { accessKey: newPassword });
    setPasswordTarget(null);
    setNewPassword('');
  };

  return (
    <div className="animate-view">
      <div className="page-header">
        <div>
          <h1>Access &amp; Role Management</h1>
          <p>6 portal roles with live permission gating (including CSV/Excel export restriction, overrides, and dual-closure actions).</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditingUser(null);
            setDraft({
              fullName: '',
              employeeId: '',
              designation: '',
              department: 'Directorate of Power Operations',
              divisionId: 'DIV-01',
              email: '',
              mobile: '0000-000-000',
              role: 'division_officer',
              accessKey: '',
            });
            setShowAddModal(true);
          }}
        >
          <IconPlus size={16} />
          Add Account (Demo)
        </button>
      </div>

      {/* Role Cards */}
      <section className="kpi-grid-3" style={{ marginBottom: 18 }}>
        {ROLE_DEFINITIONS.map((role) => {
          const count = users.filter((u) => u.role === role.id).length;
          return (
            <div key={role.id} className="glass-card" style={{ padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ color: 'var(--accent-blue)' }}><IconShield size={18} /></span>
                <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>{count} account{count === 1 ? '' : 's'}</span>
              </div>
              <h3 style={{ fontSize: 14.5 }}>{role.name}</h3>
              <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>{role.description}</p>
            </div>
          );
        })}
      </section>

      {/* Users Table */}
      <section className="glass-card" style={{ marginBottom: 18 }}>
        <div className="toolbar">
          <div>
            <h2 className="card-title">Registered Accounts ({filteredUsers.length})</h2>
            <p className="card-subtitle">Fictional accounts marked (Demo) using reserved example.test addresses</p>
          </div>
          <div className="toolbar-search">
            <IconSearch size={15} />
            <input
              type="text"
              className="input"
              placeholder="Search name, ID, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee ID</th>
                <th>Full Name</th>
                <th>Email / Demo Phone</th>
                <th>Role</th>
                <th>Assigned Division</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((u) => (
                <tr key={u.id}>
                  <td className="mono">{u.employeeId}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>
                      {u.fullName} {u.id === currentUser.id ? <span style={{ color: 'var(--accent-blue)', fontSize: 11 }}>(You)</span> : null}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{u.designation}</div>
                  </td>
                  <td>
                    <div className="mono" style={{ fontSize: 12 }}>{u.email}</div>
                    <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>{u.mobile}</div>
                  </td>
                  <td>{roleName(u.role)}</td>
                  <td>{divLabel(u.divisionId)}</td>
                  <td>
                    <span className={`status-text ${u.status === 'Active' ? 'green' : 'red'}`}>
                      <span className={`status-square ${u.status === 'Active' ? 'green' : 'red'}`} />
                      {u.status}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEdit(u)}>
                        <IconEdit size={13} />
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          setPasswordTarget(u);
                          setNewPassword('');
                        }}
                      >
                        Reset Key
                      </button>
                      {u.id !== currentUser.id && (
                        <button
                          type="button"
                          className={`btn btn-sm ${u.status === 'Active' ? 'btn-danger' : 'btn-success'}`}
                          onClick={() =>
                            onUpdateUser(u.id, {
                              status: u.status === 'Active' ? 'Inactive' : 'Active',
                            })
                          }
                        >
                          {u.status === 'Active' ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Permission Matrix */}
      <section className="glass-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Role Permission Matrix</h2>
            <p className="card-subtitle">Toggle permissions directly — navigation and export buttons respond immediately</p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Permission Capability</th>
                {ROLE_DEFINITIONS.map((role) => (
                  <th key={role.id} style={{ textAlign: 'center', fontSize: 11.5 }}>{role.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSION_KEYS.map((perm) => (
                <tr key={perm.key}>
                  <td style={{ fontWeight: 500 }}>{perm.label}</td>
                  {ROLE_DEFINITIONS.map((role) => {
                    const checked = Boolean(rolePermissions[role.id]?.[perm.key]);
                    const lockSuperAdminUsers = role.id === 'super_admin' && perm.key === 'manageUsers';
                    return (
                      <td key={role.id} style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          className="perm-checkbox"
                          checked={checked}
                          disabled={lockSuperAdminUsers}
                          onChange={() => onTogglePermission(role.id, perm.key)}
                          aria-label={`${role.name} - ${perm.label}`}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add / Edit Modal */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)} role="dialog" aria-modal="true">
          <div className="modal-panel narrow" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 style={{ fontSize: 18 }}>{editingUser ? 'Edit Account' : 'Add Account (Demo)'}</h2>
              <button type="button" className="btn btn-secondary btn-icon" onClick={() => setShowAddModal(false)}>
                <IconClose size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveUser}>
              <div className="modal-body">
                <div className="form-grid">
                  <div className="form-field full">
                    <label className="form-label" htmlFor="usr-name">Full Name</label>
                    <input id="usr-name" className="input" required value={draft.fullName} onChange={(e) => setDraft((s) => ({ ...s, fullName: e.target.value }))} />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="usr-emp">Employee ID</label>
                    <input id="usr-emp" className="input mono" value={draft.employeeId} onChange={(e) => setDraft((s) => ({ ...s, employeeId: e.target.value }))} placeholder="EMP-013" />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="usr-des">Designation</label>
                    <input id="usr-des" className="input" value={draft.designation} onChange={(e) => setDraft((s) => ({ ...s, designation: e.target.value }))} placeholder="Officer (Demo)" />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="usr-email">Email Address</label>
                    <input id="usr-email" type="email" className="input" required value={draft.email} onChange={(e) => setDraft((s) => ({ ...s, email: e.target.value }))} placeholder="user@example.test" />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="usr-mob">Demo Phone</label>
                    <input id="usr-mob" className="input mono" value={draft.mobile} onChange={(e) => setDraft((s) => ({ ...s, mobile: e.target.value }))} />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="usr-role">Role</label>
                    <select id="usr-role" className="select" value={draft.role} onChange={(e) => setDraft((s) => ({ ...s, role: e.target.value }))}>
                      {ROLE_DEFINITIONS.map((r) => (
                        <option key={r.id} value={r.id}>{r.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="usr-div">Assigned Division</label>
                    <select id="usr-div" className="select" value={draft.divisionId} onChange={(e) => setDraft((s) => ({ ...s, divisionId: e.target.value }))}>
                      <option value="ALL">All Divisions</option>
                      {divisions.map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                  {!editingUser && (
                    <div className="form-field full">
                      <label className="form-label" htmlFor="usr-pwd">Access Key (min 4 characters)</label>
                      <input id="usr-pwd" type="password" className="input" required minLength={4} value={draft.accessKey} onChange={(e) => setDraft((s) => ({ ...s, accessKey: e.target.value }))} />
                    </div>
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setShowAddModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editingUser ? 'Save Account' : 'Create Account'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Access Key Modal */}
      {passwordTarget && (
        <div className="modal-backdrop" onClick={() => setPasswordTarget(null)} role="dialog" aria-modal="true">
          <div className="modal-panel narrow" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 style={{ fontSize: 18 }}>Reset Access Key</h2>
                <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>{passwordTarget.fullName}</p>
              </div>
              <button type="button" className="btn btn-secondary btn-icon" onClick={() => setPasswordTarget(null)}>
                <IconClose size={16} />
              </button>
            </div>
            <form onSubmit={handleResetPassword}>
              <div className="modal-body">
                <div className="form-field">
                  <label className="form-label" htmlFor="reset-pwd-input">New Access Key (min 4 characters)</label>
                  <input id="reset-pwd-input" type="password" className="input" minLength={4} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setPasswordTarget(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Update Access Key</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
