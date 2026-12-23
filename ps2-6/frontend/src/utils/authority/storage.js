// ============================================================================
// localStorage Persistence Layer (v2 — Pilot Scale, Aliases Only)
// ============================================================================

import { createSeedState } from '../../services/authorityDemoData.js';

const STORAGE_KEY = 'power_monitor_authority_portal_v2';
const SESSION_KEY = 'power_monitor_active_user_v2';

export function loadAppState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedState();
      saveAppState(seed);
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 2 || !Array.isArray(parsed.complaints)) {
      const seed = createSeedState();
      saveAppState(seed);
      return seed;
    }
    return parsed;
  } catch {
    return createSeedState();
  }
}

export function saveAppState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors in restricted sandboxes
  }
}

export function resetAppState() {
  const seed = createSeedState();
  saveAppState(seed);
  return seed;
}

export function loadActiveUserId() {
  try {
    return window.localStorage.getItem(SESSION_KEY) || 'EMP-001';
  } catch {
    return 'EMP-001';
  }
}

export function saveActiveUserId(userId) {
  try {
    if (userId) {
      window.localStorage.setItem(SESSION_KEY, userId);
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}
