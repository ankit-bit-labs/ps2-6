// ============================================================================
// Lightweight Fetch HTTP Client (used automatically when VITE_DATA_MODE=api)
// ============================================================================

import { API_CONFIG } from './authorityApiConfig.js';

export function getAuthToken() {
  try {
    return window.localStorage.getItem(API_CONFIG.tokenStorageKey) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(API_CONFIG.tokenStorageKey, token);
    } else {
      window.localStorage.removeItem(API_CONFIG.tokenStorageKey);
    }
  } catch {
    // Ignore storage errors
  }
}

export class ApiError extends Error {
  constructor(message, status = 0, payload = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, headers = {}, timeoutMs = API_CONFIG.timeoutMs } = options;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const token = getAuthToken();
  const requestHeaders = {
    Accept: 'application/json',
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  };

  try {
    const response = await fetch(`${API_CONFIG.baseUrl}${path}`, {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
      ? await response.json()
      : await response.text();

    if (!response.ok) {
      const msg =
        (data && typeof data === 'object' && (data.message || data.error)) ||
        `Request failed (${response.status})`;
      throw new ApiError(msg, response.status, data);
    }

    return data;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new ApiError('Server request timed out. Please try again.', 408);
    }
    if (err instanceof ApiError) throw err;
    throw new ApiError(err.message || 'Unable to reach backend server.', 0);
  } finally {
    window.clearTimeout(timer);
  }
}
