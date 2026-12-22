// Lightweight fetch wrapper ready for a future REST backend.
// Uses VITE_API_BASE_URL when set; attaches auth token if stored later.

const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const AUTH_TOKEN_KEY = 'pm_portal_auth_token';

export function isRemoteBackendEnabled() {
  return Boolean(API_BASE_URL);
}

export function getAuthToken() {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function apiRequest(path, options = {}) {
  if (!API_BASE_URL) {
    throw new Error('Remote API base URL is not configured (running in local mode).');
  }

  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    body: options.body && typeof options.body !== 'string'
      ? JSON.stringify(options.body)
      : options.body,
  });

  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    try {
      const data = await response.json();
      if (data?.message) errorMessage = data.message;
    } catch {
      // keep default error message
    }
    throw new Error(errorMessage);
  }

  if (response.status === 204) return null;
  return response.json();
}
