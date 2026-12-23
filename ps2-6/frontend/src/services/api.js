// API client for the FastAPI backend (/api/v1).
//
// - Base URL from VITE_API_BASE_URL.
// - Bearer token: the Supabase access token, kept in pm_unified_token by
//   liveAuth.js (which also registers a token refresher below).
// - On 401: refresh the session once and retry; if it still fails the user
//   is signed out via the registered handler.
// - Errors surface as readable messages; backend {code,message} and FastAPI
//   {detail} shapes are both handled. Stack traces never reach the UI.

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export const isApiConfigured = () => Boolean(API_BASE_URL);
export const getApiBaseUrl = () => API_BASE_URL;

// Live mode = Supabase auth + FastAPI data together.
export const isLiveMode = () =>
  Boolean(API_BASE_URL && import.meta.env?.VITE_SUPABASE_URL &&
          import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY);

export const getStoredToken = () => {
  try {
    return (
      window.localStorage.getItem('pm_unified_token') ||
      window.sessionStorage.getItem('pm_unified_token') ||
      ''
    );
  } catch {
    return '';
  }
};

export const setStoredToken = (token = '', remember = true) => {
  try {
    if (!token) {
      window.localStorage.removeItem('pm_unified_token');
      window.sessionStorage.removeItem('pm_unified_token');
      return;
    }
    if (remember) {
      window.localStorage.setItem('pm_unified_token', token);
      window.sessionStorage.removeItem('pm_unified_token');
    } else {
      window.sessionStorage.setItem('pm_unified_token', token);
      window.localStorage.removeItem('pm_unified_token');
    }
  } catch {
    // Storage can be unavailable in private browsing; session still works in memory.
  }
};

// --- 401 handling -----------------------------------------------------------
// liveAuth registers a refresher (Supabase refreshSession) and a sign-out
// handler here so api.js stays free of Supabase imports.
let _tokenRefresher = null;
let _onUnauthorized = null;

export const setTokenRefresher = (fn) => { _tokenRefresher = fn; };
export const setUnauthorizedHandler = (fn) => { _onUnauthorized = fn; };

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

const FRIENDLY = {
  400: 'The request was invalid.',
  401: 'Your session has expired. Please sign in again.',
  403: 'You do not have permission to do that.',
  404: 'The requested item was not found.',
  409: 'That action conflicts with the current state.',
  422: 'Some fields need attention before submitting.',
  429: 'Too many requests — please wait a moment and try again.',
  503: 'This feature is temporarily unavailable.',
};

async function parseError(response) {
  let code = 'error';
  let message = FRIENDLY[response.status] || `Request failed (${response.status})`;
  try {
    const payload = await response.json();
    if (payload && typeof payload === 'object') {
      if (payload.code) code = payload.code;
      if (payload.message) message = payload.message;
      else if (typeof payload.detail === 'string') message = payload.detail;
      else if (Array.isArray(payload.detail) && payload.detail[0]?.msg) {
        message = payload.detail[0].msg;
      }
    }
  } catch {
    // non-JSON error body — keep the friendly fallback
  }
  return new ApiError(response.status, code, message);
}

async function rawRequest(path, { method = 'GET', body, headers = {}, signal } = {}) {
  const token = getStoredToken();
  return fetch(`${API_BASE_URL}${path}`, {
    method,
    signal,
    headers: {
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export async function apiRequest(path, options = {}) {
  if (!API_BASE_URL) {
    throw new ApiError(0, 'not_configured',
      'Backend API is not configured. Running in frontend demo mode.');
  }
  let response = await rawRequest(path, options);
  if (response.status === 401 && _tokenRefresher) {
    // One refresh + retry, then give up and sign out.
    const ok = await _tokenRefresher();
    if (ok) {
      response = await rawRequest(path, options);
    }
    if (response.status === 401) {
      try { _onUnauthorized?.(); } catch { /* ignore */ }
      throw await parseError(response);
    }
  }
  if (!response.ok) throw await parseError(response);
  if (response.status === 204) return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export const delay = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms));
