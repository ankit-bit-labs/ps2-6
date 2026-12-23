/*
 * Clean localStorage persistence layer for POWER MONITOR – Field Worker Portal.
 * Kept isolated so swapping to a real REST backend only requires updating apiAdapter.js.
 */

import {
  INITIAL_WORKER_PROFILE,
  INITIAL_WORK_ORDERS,
  INITIAL_MESSAGES,
  INITIAL_NOTIFICATIONS,
  INITIAL_SUPPORT_REQUESTS,
  INITIAL_DEPARTMENT_REPORTS,
} from './fieldWorkerSeedData.js';

export const STORAGE_KEYS = {
  AUTH: 'pm_portal_auth_v1',
  PROFILE: 'pm_portal_profile_v1',
  WORK_ORDERS: 'pm_portal_work_orders_v1',
  MESSAGES: 'pm_portal_messages_v1',
  NOTIFICATIONS: 'pm_portal_notifications_v1',
  SUPPORT: 'pm_portal_support_requests_v1',
  REPORTS: 'pm_portal_department_reports_v1',
};

function readJSON(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err && err.name === 'QuotaExceededError'
          ? 'Browser storage is full. Try removing older attached photos.'
          : 'Unable to save changes locally.',
    };
  }
}

export const storageService = {
  loadAll() {
    return {
      isAuthenticated: readJSON(STORAGE_KEYS.AUTH, true),
      profile: readJSON(STORAGE_KEYS.PROFILE, INITIAL_WORKER_PROFILE),
      workOrders: readJSON(STORAGE_KEYS.WORK_ORDERS, INITIAL_WORK_ORDERS),
      messages: readJSON(STORAGE_KEYS.MESSAGES, INITIAL_MESSAGES),
      notifications: readJSON(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS),
      supportRequests: readJSON(STORAGE_KEYS.SUPPORT, INITIAL_SUPPORT_REQUESTS),
      departmentReports: readJSON(STORAGE_KEYS.REPORTS, INITIAL_DEPARTMENT_REPORTS),
    };
  },

  saveAuth(isAuthenticated) {
    return writeJSON(STORAGE_KEYS.AUTH, Boolean(isAuthenticated));
  },

  saveProfile(profile) {
    return writeJSON(STORAGE_KEYS.PROFILE, profile);
  },

  saveWorkOrders(workOrders) {
    return writeJSON(STORAGE_KEYS.WORK_ORDERS, workOrders);
  },

  saveMessages(messages) {
    return writeJSON(STORAGE_KEYS.MESSAGES, messages);
  },

  saveNotifications(notifications) {
    return writeJSON(STORAGE_KEYS.NOTIFICATIONS, notifications);
  },

  saveSupportRequests(requests) {
    return writeJSON(STORAGE_KEYS.SUPPORT, requests);
  },

  saveDepartmentReports(reports) {
    return writeJSON(STORAGE_KEYS.REPORTS, reports);
  },

  resetDemoData() {
    Object.values(STORAGE_KEYS).forEach((k) => {
      try {
        window.localStorage.removeItem(k);
      } catch {
        // ignore storage errors
      }
    });
    return {
      isAuthenticated: true,
      profile: INITIAL_WORKER_PROFILE,
      workOrders: INITIAL_WORK_ORDERS,
      messages: INITIAL_MESSAGES,
      notifications: INITIAL_NOTIFICATIONS,
      supportRequests: INITIAL_SUPPORT_REQUESTS,
      departmentReports: INITIAL_DEPARTMENT_REPORTS,
    };
  },
};
