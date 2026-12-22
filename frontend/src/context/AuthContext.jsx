import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import authService, { AUTH_CHANGED_EVENT } from '../services/authService.js';
import { liveAuth, isLiveAuthEnabled } from '../services/liveAuth.js';
import { applyThemeForUser } from '../services/theme.js';
import { getRoleMeta } from '../utils/constants.js';

export const AuthContext = createContext(null);

const LIVE = isLiveAuthEnabled();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (LIVE ? null : authService.getSessionAccount()));
  const [initializing, setInitializing] = useState(LIVE);

  // Live mode: resolve the Supabase session -> GET /me on mount, and follow
  // auth-state changes (sign out in another tab, token refresh, etc.).
  useEffect(() => {
    if (!LIVE) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const u = await liveAuth.getSessionUser();
        if (!cancelled) {
          setUser(u);
          if (u?.id) applyThemeForUser(u.id);
        }
      } finally {
        if (!cancelled) setInitializing(false);
      }
    })();
    const unsub = liveAuth.onAuthChange((u) => {
      setUser(u);
      if (u?.id) applyThemeForUser(u.id);
    });
    return () => { cancelled = true; unsub(); };
  }, []);

  const refresh = useCallback(() => {
    if (LIVE) {
      liveAuth.getSessionUser().then((u) => {
        setUser(u);
        if (u?.id) applyThemeForUser(u.id);
      });
      return;
    }
    const account = authService.getSessionAccount();
    setUser(account);
    if (account?.id) applyThemeForUser(account.id);
  }, []);

  useEffect(() => {
    if (LIVE) return undefined;
    const onChange = () => refresh();
    window.addEventListener(AUTH_CHANGED_EVENT, onChange);
    window.addEventListener('storage', onChange);
    return () => {
      window.removeEventListener(AUTH_CHANGED_EVENT, onChange);
      window.removeEventListener('storage', onChange);
    };
  }, [refresh]);

  const login = useCallback(async (credentials) => {
    if (LIVE) {
      const u = await liveAuth.login(credentials);
      setUser(u);
      if (u?.id) applyThemeForUser(u.id);
      return u;
    }
    const result = await authService.login(credentials);
    setUser(result.user);
    return result.user;
  }, []);

  const logout = useCallback(() => {
    if (LIVE) {
      void liveAuth.logout();
      setUser(null);
      return;
    }
    authService.logout();
    setUser(null);
  }, []);

  const unsupported = useCallback(async () => {
    throw new Error('This action is not available in live mode.');
  }, []);

  const register = LIVE ? unsupported : useCallback(async (payload) => {
    return authService.register(payload);
  }, []);

  const updateProfile = LIVE ? unsupported : useCallback(
    async (patch) => {
      if (!user) throw new Error('You must be signed in.');
      const updated = await authService.updateProfile(user.id, patch);
      refresh();
      return updated;
    },
    [user, refresh]
  );

  const changePassword = LIVE ? unsupported : useCallback(
    async (payload) => {
      if (!user) throw new Error('You must be signed in.');
      return authService.changePassword(user.id, payload);
    },
    [user]
  );

  const value = useMemo(() => {
    const roleMeta = user ? getRoleMeta(user.role) : null;
    return {
      user,
      roleMeta,
      isAuthenticated: Boolean(user),
      initializing,
      liveMode: LIVE,
      login,
      logout,
      register,
      updateProfile,
      changePassword,
      refresh,
      setInitializing,
    };
  }, [user, initializing, login, logout, register, updateProfile, changePassword, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuthContext = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuthContext must be used inside AuthProvider.');
  return context;
};
