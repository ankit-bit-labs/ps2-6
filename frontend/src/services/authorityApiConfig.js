// ============================================================================
// API Configuration — Backend is DEFAULT, Mock is automatic offline fallback.
// Configure in .env:
//   VITE_API_MODE=backend | mock
//   VITE_API_BASE_URL=http://localhost:8000/api
// ============================================================================

const envObj = (typeof import.meta !== 'undefined' && import.meta.env) || {};
const rawMode = String(envObj.VITE_API_MODE || envObj.VITE_DATA_MODE || 'backend').toLowerCase();

export const API_CONFIG = {
  /** 'backend' (default) tests FastAPI backend; falls back to 'mock' if offline */
  mode: rawMode === 'mock' || rawMode === 'local' ? 'mock' : 'backend',

  /** Base URL for FastAPI backend serving the 6 trained models */
  baseUrl: String(envObj.VITE_API_BASE_URL || 'http://localhost:8000/api').replace(/\/+$/, ''),

  /** Short timeout so offline fallback stays snappy */
  timeoutMs: 3500,

  /** Session token storage key */
  tokenStorageKey: 'power_monitor_auth_token_v2',
};

export const API_ENDPOINTS = {
  health: '/health',
  bootstrap: '/bootstrap',
  login: '/auth/login',
  logout: '/auth/logout',
  divisions: '/divisions',
  consumers: '/consumers',
  consumerMeter: (id) => `/consumers/${encodeURIComponent(id)}/meter`,
  complaints: '/complaints',
  complaintById: (id) => `/complaints/${encodeURIComponent(id)}`,
  complaintOverride: (id) => `/complaints/${encodeURIComponent(id)}/override`,
  complaintWorkDone: (id) => `/complaints/${encodeURIComponent(id)}/confirm-work-done`,
  complaintConsumerFeedback: (id) => `/complaints/${encodeURIComponent(id)}/consumer-feedback`,
  complaintOfficerReview: (id) => `/complaints/${encodeURIComponent(id)}/officer-review`,
  smartMeterTelemetry: '/smart-meters/telemetry',
  users: '/users',
  userById: (id) => `/users/${encodeURIComponent(id)}`,
  rolePermissions: (roleId) => `/roles/${encodeURIComponent(roleId)}/permissions`,
  slaConfig: '/settings/sla',
  exportHistory: '/reports/history',
  resetDemo: '/demo/reset',
};
