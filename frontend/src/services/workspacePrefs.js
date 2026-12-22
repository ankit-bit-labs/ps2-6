// Workspace preference service (frontend demo): controls which modules appear
// in the Authority dashboard switcher and their order. Routes stay reachable
// directly so a hidden module never leaves a broken URL.
import { WORKSPACES } from '../utils/constants.js';

export const WORKSPACE_PREFS_KEY = 'pm_unified_workspace_prefs_v1';
export const WORKSPACE_PREFS_EVENT = 'pm-unified-workspace-prefs-changed';

export const DEFAULT_WORKSPACE_PREFS = {
  order: ['authority', 'analytics', 'consumer', 'fieldWorker', 'grievanceAgent'],
  hidden: [],
  compactSidebar: false,
};

const safeRead = () => {
  try {
    if (typeof window === 'undefined') return { ...DEFAULT_WORKSPACE_PREFS };
    const raw = window.localStorage.getItem(WORKSPACE_PREFS_KEY);
    if (!raw) return { ...DEFAULT_WORKSPACE_PREFS };
    const parsed = JSON.parse(raw);
    const validIds = Object.keys(WORKSPACES);
    const order = Array.isArray(parsed.order)
      ? [...new Set(parsed.order.filter((id) => validIds.includes(id)))]
      : [];
    validIds.forEach((id) => {
      if (!order.includes(id)) order.push(id);
    });
    return {
      order,
      hidden: Array.isArray(parsed.hidden) ? parsed.hidden.filter((id) => validIds.includes(id)) : [],
      compactSidebar: Boolean(parsed.compactSidebar),
    };
  } catch {
    return { ...DEFAULT_WORKSPACE_PREFS };
  }
};

let cache = safeRead();

const emit = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(WORKSPACE_PREFS_EVENT, { detail: cache }));
  }
};

export function getWorkspacePrefs() {
  return { ...cache, order: [...cache.order], hidden: [...cache.hidden] };
}

export function saveWorkspacePrefs(next) {
  const validIds = Object.keys(WORKSPACES);
  const merged = {
    order: Array.isArray(next.order)
      ? [...new Set(next.order.filter((id) => validIds.includes(id)))]
      : cache.order,
    hidden: Array.isArray(next.hidden)
      ? next.hidden.filter((id) => validIds.includes(id) && id !== 'authority')
      : cache.hidden,
    compactSidebar: next.compactSidebar ?? cache.compactSidebar,
  };
  validIds.forEach((id) => {
    if (!merged.order.includes(id)) merged.order.push(id);
  });
  cache = merged;
  try {
    window.localStorage.setItem(WORKSPACE_PREFS_KEY, JSON.stringify(cache));
  } catch {
    // ignore quota errors
  }
  emit();
  return getWorkspacePrefs();
}

export function resetWorkspacePrefs() {
  cache = { ...DEFAULT_WORKSPACE_PREFS, order: [...DEFAULT_WORKSPACE_PREFS.order], hidden: [] };
  try {
    window.localStorage.removeItem(WORKSPACE_PREFS_KEY);
  } catch {
    // ignore
  }
  emit();
  return getWorkspacePrefs();
}

export function subscribeWorkspacePrefs(listener) {
  if (typeof window === 'undefined') return () => {};
  const handler = (event) => {
    cache = event.detail || safeRead();
    listener(getWorkspacePrefs());
  };
  const storageHandler = (event) => {
    if (event.key === WORKSPACE_PREFS_KEY) {
      cache = safeRead();
      listener(getWorkspacePrefs());
    }
  };
  window.addEventListener(WORKSPACE_PREFS_EVENT, handler);
  window.addEventListener('storage', storageHandler);
  return () => {
    window.removeEventListener(WORKSPACE_PREFS_EVENT, handler);
    window.removeEventListener('storage', storageHandler);
  };
}
