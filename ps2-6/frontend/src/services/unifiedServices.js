// API-ready wrappers around the existing (localStorage backed) module adapters.
// Each method falls back to the existing frontend demo data automatically.
import { apiRequest, isApiConfigured } from './api.js';

// --- Shared helpers ---------------------------------------------------------
const readJSON = (key, fallback) => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

// --- Analytics service ------------------------------------------------------
export const analyticsService = {
  async getDashboardSummary() {
    if (isApiConfigured()) {
      try {
        return await apiRequest('/analytics/summary');
      } catch {
        // fall through to local demo data
      }
    }
    const state = readJSON('power_monitor_portal_state_v1', null);
    if (!state) return { source: 'demo', areas: 0, transformers: 0, consumers: 0, transfers: 0, peakKw: 0 };
    return {
      source: 'local',
      areas: state.areas?.length || 0,
      transformers: state.transformers?.length || 0,
      consumers: state.consumers?.length || 0,
      transfers: state.transfers?.length || 0,
      peakKw: Math.max(...(state.areas || []).map((a) => a.basePeakKw || 0), 0),
    };
  },
  async listAreas() {
    const state = readJSON('power_monitor_portal_state_v1', null);
    return state?.areas || [];
  },
};

// --- Consumer service -------------------------------------------------------
import { apiAdapter as consumerAdapter } from './consumerApiAdapter.js';

export const consumerService = {
  async getPortalState() {
    if (isApiConfigured()) {
      try {
        return await apiRequest('/consumer/portal');
      } catch {
        // fall through
      }
    }
    return consumerAdapter.fetchPortalState();
  },
  async getSmartMeterAnalytics(consumerId) {
    return consumerAdapter.fetchSmartMeterAnalytics(consumerId);
  },
  async getSnapshot() {
    const state = await this.getPortalState();
    const smartMeter = await this.getSmartMeterAnalytics(state.profile.id);
    return { ...state, smartMeter, source: isApiConfigured() ? 'api-or-demo' : 'local-demo' };
  },
  async resetDemo() {
    return consumerAdapter.resetDemoData();
  },
};

// --- Field worker service ---------------------------------------------------
import { storageService as fieldStorage } from './fieldWorkerStorageService.js';

export const fieldWorkerService = {
  async getSnapshot() {
    if (isApiConfigured()) {
      try {
        return await apiRequest('/field-worker/snapshot');
      } catch {
        // fall through
      }
    }
    return fieldStorage.loadAll();
  },
  async resetDemo() {
    return fieldStorage.clearAll();
  },
};

// --- Grievance service ------------------------------------------------------
import { loadPortalState as loadGrievanceState } from '../utils/grievanceStorage.js';
import {
  DEMO_ASSIGNMENTS,
  DEMO_COMPLAINTS,
  DEMO_DIVISIONS,
  DEMO_EMPLOYEES,
  DEMO_FILES,
  DEMO_INSTRUCTIONS,
  DEMO_TRANSFERS,
  DEFAULT_SETTINGS as GRIEVANCE_DEFAULT_SETTINGS,
} from './grievanceSeedData.js';

export const grievanceService = {
  async getSnapshot() {
    if (isApiConfigured()) {
      try {
        return await apiRequest('/grievance/snapshot');
      } catch {
        // fall through
      }
    }
    return loadGrievanceState({
      divisions: DEMO_DIVISIONS,
      complaints: DEMO_COMPLAINTS,
      employees: DEMO_EMPLOYEES,
      assignments: DEMO_ASSIGNMENTS,
      transfers: DEMO_TRANSFERS,
      instructions: DEMO_INSTRUCTIONS,
      files: DEMO_FILES,
      settings: GRIEVANCE_DEFAULT_SETTINGS,
    });
  },
  async getAnalyticsSummary() {
    // Shared PS6 ticket store is the single source of truth for counts.
    const { ps6Service } = await import('./ps6Service.js');
    const tickets = ps6Service.listTickets();
    const resolved = tickets.filter((t) => t.status === 'solved').length;
    const pending = tickets.filter((t) => t.status !== 'solved').length;
    const critical = tickets.filter((t) => t.priority === 'Critical' && t.status !== 'solved').length;
    return {
      total: tickets.length,
      resolved,
      pending,
      critical,
      employees: 0,
      divisions: 0,
      resolutionRate: tickets.length ? Math.round((resolved / tickets.length) * 100) : 0,
      source: 'ps6',
    };
  },
};

export const unifiedDemoKeys = {
  analytics: ['power_monitor_portal_state_v1', 'power_monitor_session_v1'],
  authority: ['power_monitor_authority_portal_v2', 'power_monitor_active_user_v2'],
  consumer: ['pm_portal_v2_store'],
  fieldWorker: [
    'pm_portal_profile_v1',
    'pm_portal_work_orders_v1',
    'pm_portal_messages_v1',
    'pm_portal_notifications_v1',
    'pm_portal_support_requests_v1',
    'pm_portal_department_reports_v1',
  ],
  grievanceAgent: ['power_monitor_portal_state_v2'],
};

export function resetAllModuleDemoData() {
  Object.values(unifiedDemoKeys)
    .flat()
    .forEach((key) => {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // ignore
      }
    });
}
