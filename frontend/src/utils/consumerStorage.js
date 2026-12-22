// Safe localStorage persistence helpers

export const STORAGE_KEYS = {
  profile: 'pm_portal_v1_profile',
  meter: 'pm_portal_v1_meter',
  notifications: 'pm_portal_v1_notifications',
  complaints: 'pm_portal_v1_complaints',
  language: 'pm_portal_v1_language',
};

export function loadFromStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch {
    return fallback;
  }
}

export function saveToStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Gracefully ignore storage quota issues
  }
}

export function clearPortalStorage() {
  try {
    Object.values(STORAGE_KEYS).forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // ignore
  }
}
