// ============================================================================
// Unified DEMO authentication service (frontend-only, localStorage backed).
//
// PRODUCTION NOTE:
// This file deliberately separates the local demo identity store from real
// authentication. Role checks in React are UX guards only and are NOT a
// security boundary. Replace the functions below with server-issued sessions,
// HttpOnly cookies / short-lived tokens, password hashing, email verification
// and server-side authorization before exposing real utility data.
// ============================================================================

import { delay, isLiveMode, setStoredToken } from './api.js';
import {
  ACCOUNT_STATUS,
  DEFAULT_ROLE_PERMISSIONS,
  ROLE_ORDER,
  ROLES,
  getRoleMeta,
} from '../utils/constants.js';
import {
  isEmail,
  isStrongEnoughPassword,
  validateAccountDraft,
  validatePasswordChange,
  validateRegistration,
} from '../utils/validators.js';

export const AUTH_STORAGE_KEYS = {
  accounts: 'pm_unified_accounts_v2',
  session: 'pm_unified_session_v2',
  rolePermissions: 'pm_unified_role_permissions_v1',
  resetRequests: 'pm_unified_reset_requests_v1',
  rememberedIdentifier: 'pm_unified_remembered_identifier',
};

export const AUTH_CHANGED_EVENT = 'pm-unified-auth-changed';

const nowISO = () => new Date().toISOString();
const makeId = (prefix = 'USR') =>
  `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
const makeToken = () =>
  `demo.${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 12)}`;

export const DEMO_ACCOUNTS = [
  {
    id: 'USR-001',
    fullName: 'A. Pattnaik (Demo)',
    username: 'admin',
    email: 'admin@powermonitor.test',
    password: 'Admin@123',
    role: ROLES.AUTHORITY,
    employeeId: 'EMP-001',
    designation: 'Chief Grid Authority (Demo)',
    department: 'Directorate of Power Operations',
    division: 'Headquarters',
    phone: '0000-000-001',
    address: 'Sector 01, Demo Nagar, Bhubaneswar (Demo)',
    status: ACCOUNT_STATUS.ACTIVE,
    moduleUserId: 'EMP-001',
  },
  {
    id: 'USR-002',
    fullName: 'Arjun Deshmukh',
    username: 'analytics',
    email: 'analytics@powermonitor.test',
    password: 'Analytics@123',
    role: ROLES.ANALYTICS,
    employeeId: 'EMP-EL-4082',
    designation: 'Senior Grid Analyst',
    department: 'Grid Analytics & Monitoring Cell',
    division: 'North Metro',
    phone: '+91 98200 41108',
    address: 'Grid Analytics Cell, North Metro (Demo)',
    status: ACCOUNT_STATUS.ACTIVE,
    moduleUserId: 'EMP-EL-4082',
  },
  {
    id: 'USR-003',
    fullName: 'Arjun Kumar Mohanty',
    username: 'consumer',
    email: 'consumer@powermonitor.test',
    password: 'Consumer@123',
    role: ROLES.CONSUMER,
    employeeId: 'CON-1001',
    designation: 'LT-Domestic Consumer',
    department: 'Bhubaneswar Central Division',
    division: 'Bhubaneswar Central Division',
    phone: '+91 98765 43210',
    address: 'Plot 42, Saheed Nagar, Bhubaneswar, Odisha 751007',
    status: ACCOUNT_STATUS.ACTIVE,
    moduleUserId: 'CON-1001',
  },
  {
    id: 'USR-004',
    fullName: 'Rajesh Kumar Sharma',
    username: 'worker',
    email: 'fieldworker@powermonitor.test',
    password: 'Field@123',
    role: ROLES.FIELD_WORKER,
    employeeId: 'PM-4082',
    designation: 'Lineman Grade II',
    department: 'Distribution Operations & Maintenance',
    division: 'North Grid',
    phone: '9876543210',
    address: 'Quarter No. B-14, Vidyut Colony, Civil Lines, North Grid',
    status: ACCOUNT_STATUS.ACTIVE,
    moduleUserId: 'PM-4082',
  },
  {
    id: 'USR-005',
    fullName: 'Gopal Mishra (Demo)',
    username: 'grievance',
    email: 'grievance@powermonitor.test',
    password: 'Grievance@123',
    role: ROLES.GRIEVANCE_AGENT,
    employeeId: 'PM-AGT-204',
    designation: 'Grievance Desk Agent (Demo)',
    department: 'Consumer Grievance Cell',
    division: 'Central Grievance Zone',
    phone: '90000-00412',
    address: 'Odisha Control Circle (Demo)',
    status: ACCOUNT_STATUS.ACTIVE,
    moduleUserId: 'PM-AGT-204',
  },
];

const demoHints = DEMO_ACCOUNTS.map((account) => ({
  role: account.role,
  roleLabel: getRoleMeta(account.role).label,
  name: account.fullName,
  email: account.email,
  username: account.username,
  password: account.password,
}));

// In live mode the quick-select fills the SEEDED Supabase demo users
// (supabase/seed_users.py). The demo password is a documented dev credential —
// override with VITE_DEMO_USER_PASSWORD if your seed used a different one.
const LIVE_DEMO_HINTS = [
  { role: ROLES.CONSUMER,       roleLabel: 'Consumer',        name: 'Arjun Kumar Mohanty', email: 'consumer@demo.power',   password: import.meta.env?.VITE_DEMO_USER_PASSWORD || 'Demo@12345' },
  { role: ROLES.CONSUMER,       roleLabel: 'Consumer',        name: 'Sunita Patra',        email: 'consumer2@demo.power',  password: import.meta.env?.VITE_DEMO_USER_PASSWORD || 'Demo@12345' },
  { role: ROLES.GRIEVANCE_AGENT, roleLabel: 'Grievance Agent', name: 'Grievance Officer',   email: 'grievance@demo.power',  password: import.meta.env?.VITE_DEMO_USER_PASSWORD || 'Demo@12345' },
  { role: ROLES.FIELD_WORKER,  roleLabel: 'Field Worker',    name: 'Field Worker One',    email: 'worker@demo.power',     password: import.meta.env?.VITE_DEMO_USER_PASSWORD || 'Demo@12345' },
  { role: ROLES.FIELD_WORKER,  roleLabel: 'Field Worker',    name: 'Field Worker Two',    email: 'worker2@demo.power',    password: import.meta.env?.VITE_DEMO_USER_PASSWORD || 'Demo@12345' },
  { role: ROLES.AUTHORITY,     roleLabel: 'Authority',       name: 'Authority Admin',     email: 'admin@demo.power',      password: import.meta.env?.VITE_DEMO_USER_PASSWORD || 'Demo@12345' },
  { role: ROLES.ANALYTICS,     roleLabel: 'Analytics Officer', name: 'Analyst User',      email: 'analytics@demo.power',  password: import.meta.env?.VITE_DEMO_USER_PASSWORD || 'Demo@12345' },
];

export const DEMO_LOGIN_HINTS = isLiveMode() ? LIVE_DEMO_HINTS : demoHints;

const safeParse = (raw, fallback) => {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const readStorage = (key, fallback) => {
  try {
    return safeParse(window.localStorage.getItem(key), fallback);
  } catch {
    return fallback;
  }
};

const writeStorage = (key, value) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

const readSessionStorage = (key) => {
  try {
    return safeParse(window.sessionStorage.getItem(key), null);
  } catch {
    return null;
  }
};

const writeSessionStorage = (key, value) => {
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
};

export const sanitizeAccount = (account) => {
  if (!account) return null;
  const { password, ...safe } = account;
  return {
    ...safe,
    roleLabel: getRoleMeta(account.role).label,
    dashboardPath: getRoleMeta(account.role).dashboardPath,
  };
};

const notifyAuthChanged = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AUTH_CHANGED_EVENT));
  }
};

function seedAccounts() {
  return DEMO_ACCOUNTS.map((account) => ({
    ...account,
    createdAt: '2026-01-05T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
    passwordUpdatedAt: '2026-12-01T09:00:00.000Z',
  }));
}

function loadAccountsRaw() {
  const stored = readStorage(AUTH_STORAGE_KEYS.accounts, null);
  if (!Array.isArray(stored) || !stored.length) {
    const seeded = seedAccounts();
    writeStorage(AUTH_STORAGE_KEYS.accounts, seeded);
    return seeded;
  }
  // Backfill the division field for accounts saved before it existed.
  let changed = false;
  const migrated = stored.map((account) => {
    if (account.division) return account;
    changed = true;
    const seed = DEMO_ACCOUNTS.find((item) => item.id === account.id);
    return {
      ...account,
      division: seed?.division || account.department || 'Unassigned',
    };
  });
  if (changed) writeStorage(AUTH_STORAGE_KEYS.accounts, migrated);
  return migrated;
}

function saveAccounts(accounts) {
  writeStorage(AUTH_STORAGE_KEYS.accounts, accounts);
  notifyAuthChanged();
  return accounts;
}

export function getAccounts() {
  return loadAccountsRaw().map(sanitizeAccount);
}

export function getAccountById(userId) {
  return sanitizeAccount(loadAccountsRaw().find((account) => account.id === userId) || null);
}

function findRawAccount(identifier) {
  const needle = String(identifier || '').trim().toLowerCase();
  if (!needle) return null;
  return (
    loadAccountsRaw().find(
      (account) =>
        account.email?.toLowerCase() === needle ||
        account.username?.toLowerCase() === needle ||
        account.employeeId?.toLowerCase() === needle
    ) || null
  );
}

function assertUnique(accounts, { email, username }, ignoreId = null) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanUsername = String(username || '').trim().toLowerCase();
  const clash = accounts.find(
    (account) =>
      account.id !== ignoreId &&
      (account.email?.toLowerCase() === cleanEmail || account.username?.toLowerCase() === cleanUsername)
  );
  if (clash) {
    if (clash.email?.toLowerCase() === cleanEmail) throw new Error('An account with this email already exists.');
    throw new Error('That username is already taken.');
  }
}

function readSessionRaw() {
  const local = readStorage(AUTH_STORAGE_KEYS.session, null);
  if (local) return local;
  return readSessionStorage(AUTH_STORAGE_KEYS.session);
}

function clearSession() {
  try {
    window.localStorage.removeItem(AUTH_STORAGE_KEYS.session);
    window.sessionStorage.removeItem(AUTH_STORAGE_KEYS.session);
  } catch {
    // ignore
  }
  setStoredToken('');
}

function persistSession(account, remember = true) {
  const duration = remember ? 1000 * 60 * 60 * 24 * 7 : 1000 * 60 * 60 * 8;
  const session = {
    token: makeToken(),
    userId: account.id,
    role: account.role,
    remember: Boolean(remember),
    createdAt: nowISO(),
    expiresAt: new Date(Date.now() + duration).toISOString(),
  };
  try {
    if (remember) {
      window.localStorage.setItem(AUTH_STORAGE_KEYS.session, JSON.stringify(session));
      window.sessionStorage.removeItem(AUTH_STORAGE_KEYS.session);
    } else {
      writeSessionStorage(AUTH_STORAGE_KEYS.session, session);
      window.localStorage.removeItem(AUTH_STORAGE_KEYS.session);
    }
  } catch {
    // ignore
  }
  setStoredToken(session.token, remember);
  return session;
}

export function getCurrentSession() {
  const session = readSessionRaw();
  if (!session) {
    const legacyLocal = readStorage(AUTH_STORAGE_KEYS.session, null);
    if (legacyLocal) return legacyLocal;
    return null;
  }
  if (session.expiresAt && new Date(session.expiresAt).getTime() < Date.now()) {
    clearSession();
    return null;
  }
  return session;
}

export function getSessionAccount() {
  const session = getCurrentSession();
  if (!session?.userId) return null;
  const raw = loadAccountsRaw().find((account) => account.id === session.userId);
  if (!raw || raw.status !== ACCOUNT_STATUS.ACTIVE) {
    clearSession();
    return null;
  }
  return sanitizeAccount(raw);
}

export function getRememberedIdentifier() {
  try {
    return window.localStorage.getItem(AUTH_STORAGE_KEYS.rememberedIdentifier) || '';
  } catch {
    return '';
  }
}

export function setRememberedIdentifier(identifier) {
  try {
    if (identifier) {
      window.localStorage.setItem(AUTH_STORAGE_KEYS.rememberedIdentifier, identifier);
    } else {
      window.localStorage.removeItem(AUTH_STORAGE_KEYS.rememberedIdentifier);
    }
  } catch {
    // ignore
  }
}

export async function login({ identifier, password, remember = true }) {
  await delay(260);
  const raw = findRawAccount(identifier);
  if (!raw) throw new Error('No account found for that email, username or employee ID.');
  if (raw.status !== ACCOUNT_STATUS.ACTIVE) {
    throw new Error('This account is deactivated. Contact the Authority administrator.');
  }
  if (raw.password !== password) throw new Error('Incorrect password. Please try again.');
  persistSession(raw, remember);
  if (remember) setRememberedIdentifier(identifier);
  else setRememberedIdentifier('');
  notifyAuthChanged();
  return {
    user: sanitizeAccount(raw),
    session: getCurrentSession(),
  };
}

export function logout() {
  clearSession();
  try {
    // Keep module-level demo sessions signed out where they are still read directly.
    window.localStorage.removeItem('power_monitor_active_user_v2');
    window.localStorage.removeItem('power_monitor_session_v1');
    window.localStorage.setItem('pm_portal_auth_v1', 'false');
  } catch {
    // ignore
  }
  notifyAuthChanged();
}

export async function register(payload) {
  await delay(320);
  const error = validateRegistration(payload);
  if (error) throw new Error(error);
  const accounts = loadAccountsRaw();
  assertUnique(accounts, payload);
  const role = ROLE_ORDER.includes(payload.role) ? payload.role : ROLES.CONSUMER;
  const newAccount = {
    id: makeId('USR'),
    fullName: payload.fullName.trim(),
    username: payload.username.trim(),
    email: payload.email.trim().toLowerCase(),
    password: payload.password,
    role,
    employeeId: payload.employeeId?.trim() || (role === ROLES.CONSUMER ? `CON-${Math.floor(1000 + Math.random() * 9000)}` : makeId('EMP')),
    designation: payload.designation?.trim() || getRoleMeta(role).label,
    department: payload.department?.trim() || 'Smart Utility Management System Demo Utility',
    division: payload.division?.trim() || payload.department?.trim() || 'Smart Utility Management System Demo Utility',
    phone: payload.phone?.trim() || '',
    address: payload.address?.trim() || '',
    status: ACCOUNT_STATUS.ACTIVE,
    createdAt: nowISO(),
    updatedAt: nowISO(),
    passwordUpdatedAt: nowISO(),
  };
  accounts.push(newAccount);
  saveAccounts(accounts);
  return sanitizeAccount(newAccount);
}

export async function createAccount(draft) {
  await delay(220);
  const error = validateAccountDraft(draft, { requirePassword: true });
  if (error) throw new Error(error);
  const accounts = loadAccountsRaw();
  assertUnique(accounts, draft);
  const account = {
    id: makeId('USR'),
    fullName: draft.fullName.trim(),
    username: draft.username.trim(),
    email: draft.email.trim().toLowerCase(),
    password: draft.password,
    role: draft.role,
    employeeId: draft.employeeId?.trim() || makeId('EMP'),
    designation: draft.designation?.trim() || getRoleMeta(draft.role).label,
    department: draft.department?.trim() || 'Smart Utility Management System Demo Utility',
    division: draft.division?.trim() || draft.department?.trim() || 'Smart Utility Management System Demo Utility',
    phone: draft.phone?.trim() || '',
    address: draft.address?.trim() || '',
    status: draft.status === ACCOUNT_STATUS.INACTIVE ? ACCOUNT_STATUS.INACTIVE : ACCOUNT_STATUS.ACTIVE,
    createdAt: nowISO(),
    updatedAt: nowISO(),
    passwordUpdatedAt: nowISO(),
  };
  accounts.push(account);
  saveAccounts(accounts);
  return sanitizeAccount(account);
}

export async function updateAccount(userId, patch = {}) {
  await delay(180);
  const accounts = loadAccountsRaw();
  const index = accounts.findIndex((account) => account.id === userId);
  if (index < 0) throw new Error('Account not found.');
  const current = accounts[index];
  const next = { ...current };

  if (patch.fullName !== undefined) next.fullName = patch.fullName.trim();
  if (patch.email !== undefined) {
    if (!isEmail(patch.email)) throw new Error('Enter a valid email address.');
    next.email = patch.email.trim().toLowerCase();
  }
  if (patch.username !== undefined) {
    if (String(patch.username).trim().length < 3) throw new Error('Username must be at least 3 characters.');
    next.username = patch.username.trim();
  }
  if (patch.employeeId !== undefined) next.employeeId = patch.employeeId.trim() || current.employeeId;
  if (patch.designation !== undefined) next.designation = patch.designation.trim();
  if (patch.department !== undefined) next.department = patch.department.trim();
  if (patch.division !== undefined) next.division = patch.division.trim();
  if (patch.phone !== undefined) next.phone = patch.phone.trim();
  if (patch.address !== undefined) next.address = patch.address.trim();
  if (patch.role !== undefined) {
    if (!ROLE_ORDER.includes(patch.role)) throw new Error('Unknown role.');
    next.role = patch.role;
  }
  if (patch.status !== undefined) {
    if (![ACCOUNT_STATUS.ACTIVE, ACCOUNT_STATUS.INACTIVE].includes(patch.status)) {
      throw new Error('Unknown account status.');
    }
    next.status = patch.status;
  }
  if (patch.password) {
    if (!isStrongEnoughPassword(patch.password)) {
      throw new Error('Password must be at least 6 characters.');
    }
    next.password = patch.password;
    next.passwordUpdatedAt = nowISO();
  }

  assertUnique(accounts, next, userId);

  const remainingActiveAuthorities = accounts.filter(
    (account) =>
      account.id !== userId &&
      account.role === ROLES.AUTHORITY &&
      account.status === ACCOUNT_STATUS.ACTIVE
  ).length;
  if (
    remainingActiveAuthorities === 0 &&
    (next.role !== ROLES.AUTHORITY || next.status !== ACCOUNT_STATUS.ACTIVE)
  ) {
    throw new Error('At least one active Authority / Super Admin account must remain.');
  }

  next.updatedAt = nowISO();
  accounts[index] = next;
  saveAccounts(accounts);

  // If a deactivated/de-roled user owns the current session, re-check on next read.
  const session = getCurrentSession();
  if (session?.userId === userId && next.status !== ACCOUNT_STATUS.ACTIVE) {
    clearSession();
  }

  return sanitizeAccount(next);
}

export async function setAccountStatus(userId, status) {
  return updateAccount(userId, { status });
}

export async function adminResetPassword(userId, newPassword) {
  if (!isStrongEnoughPassword(newPassword)) {
    throw new Error('Password must be at least 6 characters.');
  }
  return updateAccount(userId, { password: newPassword });
}

export async function updateProfile(userId, patch) {
  return updateAccount(userId, patch);
}

export async function changePassword(userId, { currentPassword, newPassword, confirmPassword }) {
  await delay(220);
  const validationError = validatePasswordChange({ currentPassword, newPassword, confirmPassword });
  if (validationError) throw new Error(validationError);
  const accounts = loadAccountsRaw();
  const index = accounts.findIndex((account) => account.id === userId);
  if (index < 0) throw new Error('Account not found.');
  if (accounts[index].password !== currentPassword) throw new Error('Current password is incorrect.');
  accounts[index] = {
    ...accounts[index],
    password: newPassword,
    passwordUpdatedAt: nowISO(),
    updatedAt: nowISO(),
  };
  saveAccounts(accounts);
  return sanitizeAccount(accounts[index]);
}

export async function requestPasswordReset(identifier) {
  await delay(300);
  const account = findRawAccount(identifier);
  if (!account) throw new Error('No account found for that email, username or employee ID.');
  if (account.status !== ACCOUNT_STATUS.ACTIVE) {
    throw new Error('This account is deactivated. Contact the Authority administrator.');
  }
  const token = String(Math.floor(100000 + Math.random() * 900000));
  const requests = readStorage(AUTH_STORAGE_KEYS.resetRequests, {});
  requests[account.id] = {
    token,
    requestedAt: nowISO(),
    expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
  };
  writeStorage(AUTH_STORAGE_KEYS.resetRequests, requests);
  return {
    identifier: account.email,
    token,
    expiresAt: requests[account.id].expiresAt,
    demoMode: true,
  };
}

export async function resetPassword({ identifier, token, newPassword, confirmPassword }) {
  await delay(280);
  if (!String(token || '').trim()) throw new Error('Enter the reset code.');
  if (!isStrongEnoughPassword(newPassword)) throw new Error('New password must be at least 6 characters.');
  if (newPassword !== confirmPassword) throw new Error('Passwords do not match.');
  const account = findRawAccount(identifier);
  if (!account) throw new Error('Account not found.');
  const requests = readStorage(AUTH_STORAGE_KEYS.resetRequests, {});
  const request = requests[account.id];
  if (!request || request.token !== String(token).trim()) throw new Error('Invalid reset code.');
  if (new Date(request.expiresAt).getTime() < Date.now()) throw new Error('Reset code has expired. Request a new one.');
  const accounts = loadAccountsRaw();
  const index = accounts.findIndex((item) => item.id === account.id);
  accounts[index] = {
    ...accounts[index],
    password: newPassword,
    passwordUpdatedAt: nowISO(),
    updatedAt: nowISO(),
  };
  delete requests[account.id];
  writeStorage(AUTH_STORAGE_KEYS.resetRequests, requests);
  saveAccounts(accounts);
  return sanitizeAccount(accounts[index]);
}

export function getRolePermissions() {
  const stored = readStorage(AUTH_STORAGE_KEYS.rolePermissions, null);
  const merged = {};
  ROLE_ORDER.forEach((role) => {
    merged[role] = {
      ...(DEFAULT_ROLE_PERMISSIONS[role] || {}),
      ...(stored?.[role] || {}),
    };
  });
  // Authority always retains account/system management to avoid self-lockout.
  merged[ROLES.AUTHORITY].manageUsers = true;
  merged[ROLES.AUTHORITY].manageRoles = true;
  merged[ROLES.AUTHORITY].manageSystem = true;
  return merged;
}

export function updateRolePermission(role, permissionKey, value) {
  if (!ROLE_ORDER.includes(role)) throw new Error('Unknown role.');
  if (
    role === ROLES.AUTHORITY &&
    ['manageUsers', 'manageRoles', 'manageSystem'].includes(permissionKey)
  ) {
    throw new Error('Core Authority permissions cannot be disabled.');
  }
  const current = getRolePermissions();
  const next = {
    ...current,
    [role]: {
      ...current[role],
      [permissionKey]: Boolean(value),
    },
  };
  writeStorage(AUTH_STORAGE_KEYS.rolePermissions, next);
  notifyAuthChanged();
  return next;
}

export async function resetPasswordForSelfViaAdmin(userId, newPassword) {
  return adminResetPassword(userId, newPassword);
}

export function resetAuthDemoData() {
  clearSession();
  try {
    window.localStorage.removeItem(AUTH_STORAGE_KEYS.accounts);
    window.localStorage.removeItem(AUTH_STORAGE_KEYS.rolePermissions);
    window.localStorage.removeItem(AUTH_STORAGE_KEYS.resetRequests);
    window.localStorage.removeItem(AUTH_STORAGE_KEYS.rememberedIdentifier);
  } catch {
    // ignore
  }
  const seeded = seedAccounts();
  writeStorage(AUTH_STORAGE_KEYS.accounts, seeded);
  notifyAuthChanged();
  return seeded.map(sanitizeAccount);
}

export const authService = {
  login,
  logout,
  register,
  getCurrentSession,
  getSessionAccount,
  getAccounts,
  getAccountById,
  createAccount,
  updateAccount,
  setAccountStatus,
  adminResetPassword,
  updateProfile,
  changePassword,
  requestPasswordReset,
  resetPassword,
  getRolePermissions,
  updateRolePermission,
  getRememberedIdentifier,
  setRememberedIdentifier,
  resetAuthDemoData,
};

export default authService;
