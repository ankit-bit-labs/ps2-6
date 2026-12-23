// Live authentication: Supabase Auth (sign in / session) + FastAPI /me (role).
//
// Used by AuthContext when isLiveMode() is true. The user object returned to
// the UI keeps the same shape authService produced (id, fullName, email,
// role, employeeId, status, roleLabel, dashboardPath) so no screen changes.
//
// Role mapping: backend enum -> frontend ROLES constant.
//   consumer -> consumer, grievance -> grievance_agent,
//   fieldworker -> field_worker, authority -> authority, analyst -> analytics

import { getSupabase, isSupabaseConfigured } from '../supabase/client.js';
import { apiRequest, getApiBaseUrl, isApiConfigured, isLiveMode,
         setStoredToken, setTokenRefresher, setUnauthorizedHandler } from './api.js';
import { getRoleMeta, ROLES } from '../utils/constants.js';

export const isLiveAuthEnabled = () => isLiveMode() && isSupabaseConfigured();

const BACKEND_TO_FRONTEND_ROLE = {
  consumer: ROLES.CONSUMER,
  grievance: ROLES.GRIEVANCE_AGENT,
  fieldworker: ROLES.FIELD_WORKER,
  authority: ROLES.AUTHORITY,
  analyst: ROLES.ANALYTICS,
};

const toFrontendRole = (backendRole) => BACKEND_TO_FRONTEND_ROLE[backendRole] || null;

function meToUser(me) {
  const role = toFrontendRole(me.role);
  if (!role) return null;
  const meta = getRoleMeta(role);
  return {
    id: me.id,
    fullName: me.full_name || me.email || 'User',
    username: me.email || '',
    email: me.email || '',
    role,
    employeeId: me.employee_id || '',
    consumerAlias: me.consumer_alias || null,
    divisionId: me.division_id || null,
    language: me.language || 'en',
    designation: meta?.label || role,
    status: 'active',
    roleLabel: meta?.label || role,
    dashboardPath: meta?.dashboardPath || '/login',
    // keep backend role for API debugging/extension
    backendRole: me.role,
  };
}

async function storeSessionToken(session) {
  const token = session?.access_token || '';
  setStoredToken(token, true);
  return token;
}

async function fetchMe() {
  const me = await apiRequest('/api/v1/me');
  return meToUser(me);
}

// Registers the 401-refresh plumbing once.
let _wired = false;
function wireApiAuth() {
  if (_wired) return;
  _wired = true;
  const sb = getSupabase();
  setTokenRefresher(async () => {
    try {
      const { data, error } = await sb.auth.refreshSession();
      if (error || !data.session) return false;
      await storeSessionToken(data.session);
      return true;
    } catch {
      return false;
    }
  });
  setUnauthorizedHandler(() => { void liveAuth.logout(); });
}

export const liveAuth = {
  isEnabled: isLiveAuthEnabled,

  /** Current Supabase session -> user (null when signed out). */
  async getSessionUser() {
    if (!isLiveAuthEnabled()) return null;
    wireApiAuth();
    const sb = getSupabase();
    const { data } = await sb.auth.getSession();
    const session = data?.session;
    if (!session) {
      setStoredToken('');
      return null;
    }
    await storeSessionToken(session);
    try {
      return await fetchMe();
    } catch {
      // Token invalid or profile missing — treat as signed out.
      await sb.auth.signOut();
      setStoredToken('');
      return null;
    }
  },

  /** Email + password sign in through Supabase, then load /me. */
  async login({ identifier, password }) {
    if (!isLiveAuthEnabled()) {
      throw new Error('Live auth is not configured.');
    }
    wireApiAuth();
    const email = String(identifier || '').trim();
    if (!email) throw new Error('Enter your email address.');
    const sb = getSupabase();
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) {
      if (error.message?.toLowerCase().includes('invalid')) {
        throw new Error('Incorrect email or password.');
      }
      throw new Error(error.message || 'Sign-in failed. Please try again.');
    }
    await storeSessionToken(data.session);
    return fetchMe();
  },

  async logout() {
    setStoredToken('');
    if (isSupabaseConfigured()) {
      try { await getSupabase().auth.signOut(); } catch { /* ignore */ }
    }
  },

  /** Subscribe to Supabase auth state changes; returns unsubscribe. */
  onAuthChange(callback) {
    if (!isSupabaseConfigured()) return () => {};
    const { data } = getSupabase().auth.onAuthStateChange((_event, session) => {
      void (async () => {
        if (!session) {
          setStoredToken('');
          callback(null);
          return;
        }
        await storeSessionToken(session);
        try {
          callback(await fetchMe());
        } catch {
          callback(null);
        }
      })();
    });
    return () => data.subscription.unsubscribe();
  },
};

export { getApiBaseUrl };
