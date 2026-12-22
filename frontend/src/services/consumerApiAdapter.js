// =========================================================================
// SINGLE SHARED API ADAPTER (apiAdapter.js)
// ALL reads and writes across the app go through this adapter.
// Currently backed by deterministic canonical mock data + localStorage.
// Set VITE_API_BASE_URL in .env to switch cleanly to REST API endpoints.
// =========================================================================

import { apiRequest, isRemoteBackendEnabled } from './consumerApiClient.js';
import { ps6Service } from './ps6Service.js';
import { consumerAliasFor } from './demoIds.js';
import { ticketToComplaint, complaintToTicketPayload } from './ticketMapper.js';
import { API_ENDPOINTS } from './consumerEndpoints.js';
import {
  DIVISIONS,
  TRANSFORMERS,
  EMPLOYEES,
  CONSUMERS,
  INITIAL_CANONICAL_METER,
  INITIAL_CANONICAL_NOTIFICATIONS,
  INITIAL_CANONICAL_COMPLAINTS,
  COMPLAINT_CHANNELS,
  TARIFF_CATEGORIES,
  computeComplaintTriage,
  buildSmartMeter15MinSeries,
  analyzeSmartMeterSeries,
} from './consumerMockRegistry.js';
import { calculateUnitsConsumed, generateId, formatNumber } from '../utils/consumerBilling.js';

const ADAPTER_STORAGE_KEY = 'pm_portal_v2_store';

function createInitialStore() {
  return {
    activeConsumerId: 'CON-1001',
    consumers: CONSUMERS,
    divisions: DIVISIONS,
    transformers: TRANSFORMERS,
    employees: EMPLOYEES,
    meter: INITIAL_CANONICAL_METER,
    notifications: INITIAL_CANONICAL_NOTIFICATIONS,
    complaints: INITIAL_CANONICAL_COMPLAINTS,
    language: 'en',
  };
}

function readStore() {
  try {
    const raw = window.localStorage.getItem(ADAPTER_STORAGE_KEY);
    if (!raw) {
      const seed = createInitialStore();
      window.localStorage.setItem(ADAPTER_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.consumers || !parsed.complaints) {
      const seed = createInitialStore();
      window.localStorage.setItem(ADAPTER_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return parsed;
  } catch {
    return createInitialStore();
  }
}

function writeStore(nextStore) {
  try {
    window.localStorage.setItem(ADAPTER_STORAGE_KEY, JSON.stringify(nextStore));
  } catch {
    // ignore storage quota errors gracefully
  }
  return nextStore;
}

/**
 * Dual-confirmation closure rule:
 * Complaint is marked 'resolved' ONLY when BOTH field worker and consumer confirm.
 */
function deriveClosureStatus(workerMarkedDone, consumerConfirmed, fallbackStatus = 'progress') {
  if (workerMarkedDone && consumerConfirmed) return 'resolved';
  if (workerMarkedDone && !consumerConfirmed) return 'awaiting_consumer';
  if (!workerMarkedDone && consumerConfirmed) return 'awaiting_worker';
  return fallbackStatus;
}

export const apiAdapter = {
  getMode() {
    return isRemoteBackendEnabled() ? 'rest' : 'mock';
  },

  // ---------- BOOTSTRAP & CANONICAL REGISTRY READS ----------
  async fetchPortalState() {
    if (isRemoteBackendEnabled()) {
      const [divisions, transformers, employees, consumers, notifications, complaints, prefs] =
        await Promise.all([
          apiRequest(API_ENDPOINTS.registry.divisions),
          apiRequest(API_ENDPOINTS.registry.transformers),
          apiRequest(API_ENDPOINTS.registry.employees),
          apiRequest(API_ENDPOINTS.registry.consumers),
          apiRequest(API_ENDPOINTS.notifications.list),
          apiRequest(API_ENDPOINTS.complaints.list),
          apiRequest(API_ENDPOINTS.preferences.language),
        ]);
      const activeConsumer = consumers[0];
      const meter = await apiRequest(API_ENDPOINTS.meter.current(activeConsumer.id));
      return {
        profile: activeConsumer,
        consumers,
        divisions,
        transformers,
        employees,
        meter,
        notifications,
        complaints,
        language: prefs?.language || 'en',
        channels: COMPLAINT_CHANNELS,
        tariffCategories: TARIFF_CATEGORIES,
      };
    }

    const store = readStore();
    const profile =
      store.consumers.find((c) => c.id === store.activeConsumerId) || store.consumers[0];
    // Shared PS6 ticket store is the single source of truth for complaints.
    const tickets = ps6Service.listTickets({ consumer: consumerAliasFor(profile.id) });
    const complaints = tickets.map(ticketToComplaint);
    return {
      profile,
      consumers: store.consumers,
      divisions: store.divisions,
      transformers: store.transformers,
      employees: store.employees,
      meter: store.meter,
      notifications: store.notifications,
      complaints,
      liveTickets: true,
      language: store.language || 'en',
      channels: COMPLAINT_CHANNELS,
      tariffCategories: TARIFF_CATEGORIES,
    };
  },

  async fetchSmartMeterAnalytics(consumerId = 'CON-1001') {
    if (isRemoteBackendEnabled()) {
      return apiRequest(API_ENDPOINTS.meter.smart15Min(consumerId));
    }
    const store = readStore();
    const consumer = store.consumers.find((c) => c.id === consumerId) || store.consumers[0];
    const series = buildSmartMeter15MinSeries(consumer.id);
    const analytics = analyzeSmartMeterSeries(series, consumer.segmentId || 'SEG-2');
    return {
      consumerId: consumer.id,
      transformerId: consumer.transformerId,
      divisionId: consumer.divisionId,
      series,
      ...analytics,
    };
  },

  // ---------- CONSUMER ACCOUNT WRITES ----------
  async updateProfile(consumerId, updates) {
    if (isRemoteBackendEnabled()) {
      return apiRequest(API_ENDPOINTS.consumer.profile(consumerId), {
        method: 'PATCH',
        body: updates,
      });
    }
    const store = readStore();
    let updatedProfile = null;
    store.consumers = store.consumers.map((c) => {
      if (c.id !== consumerId) return c;
      updatedProfile = { ...c, ...updates };
      return updatedProfile;
    });
    writeStore(store);
    return updatedProfile || store.consumers[0];
  },

  async updateConnectionStatus(consumerId, nextStatus) {
    if (isRemoteBackendEnabled()) {
      return apiRequest(API_ENDPOINTS.consumer.status(consumerId), {
        method: 'PATCH',
        body: { status: nextStatus },
      });
    }
    return this.updateProfile(consumerId, { status: nextStatus });
  },

  async changePassword(consumerId, payload) {
    const updatedAt = new Date().toISOString().slice(0, 10);
    if (isRemoteBackendEnabled()) {
      await apiRequest(API_ENDPOINTS.auth.changePassword, {
        method: 'POST',
        body: { consumerId, ...payload },
      });
      return this.updateProfile(consumerId, { passwordUpdatedAt: updatedAt });
    }
    // Demo mode never stores plaintext passwords — only update timestamp
    return this.updateProfile(consumerId, { passwordUpdatedAt: updatedAt });
  },

  // ---------- METER READING WRITES ----------
  async submitMeterReading(consumerId, { reading, date }) {
    if (isRemoteBackendEnabled()) {
      return apiRequest(API_ENDPOINTS.meter.current(consumerId), {
        method: 'POST',
        body: { reading, date },
      });
    }
    const store = readStore();
    const units = calculateUnitsConsumed(reading, store.meter.previousReading);
    store.meter = {
      ...store.meter,
      currentReading: reading,
      currentReadingDate: date,
      history: [...store.meter.history.slice(-11), { date, reading, units }],
    };

    const note = {
      id: generateId('NTF'),
      consumerId,
      divisionId: store.meter.divisionId,
      category: 'meter',
      severity: units > 380 ? 'warning' : 'normal',
      title: 'Your meter reading has been successfully updated',
      message: `${consumerId} reading updated to ${formatNumber(reading, reading % 1 === 0 ? 0 : 1)} kWh (${formatNumber(units, units % 1 === 0 ? 0 : 1)} kWh consumed).`,
      timestamp: new Date().toISOString(),
      read: false,
    };
    store.notifications = [note, ...store.notifications];
    writeStore(store);

    return { meter: store.meter, notifications: store.notifications, units };
  },

  // ---------- NOTIFICATION WRITES ----------
  async toggleNotificationRead(id) {
    const store = readStore();
    const target = store.notifications.find((n) => n.id === id);
    const nextRead = target ? !target.read : true;
    if (isRemoteBackendEnabled()) {
      await apiRequest(API_ENDPOINTS.notifications.readState(id), {
        method: 'PATCH',
        body: { read: nextRead },
      });
    }
    store.notifications = store.notifications.map((n) =>
      n.id === id ? { ...n, read: nextRead } : n
    );
    writeStore(store);
    return store.notifications;
  },

  async markAllNotificationsRead() {
    if (isRemoteBackendEnabled()) {
      await apiRequest(API_ENDPOINTS.notifications.markAllRead, { method: 'POST' });
    }
    const store = readStore();
    store.notifications = store.notifications.map((n) => ({ ...n, read: true }));
    writeStore(store);
    return store.notifications;
  },

  async deleteNotification(id) {
    if (isRemoteBackendEnabled()) {
      await apiRequest(API_ENDPOINTS.notifications.byId(id), { method: 'DELETE' });
    }
    const store = readStore();
    store.notifications = store.notifications.filter((n) => n.id !== id);
    writeStore(store);
    return store.notifications;
  },

  // ---------- COMPLAINT CREATION, TRIAGE OVERRIDE & DUAL CLOSURE ----------
  async createComplaint(payload) {
    // Shared PS6 store: create goes through ps6Service (single source of truth).
    const p = complaintToTicketPayload(payload, payload.consumerId);
    const t = await ps6Service.createTicket(p);
    const cmp = ticketToComplaint(t);
    return { record: cmp, complaints: [cmp], notifications: [], live: true };
  },

  async overrideComplaintTriage(complaintId, overrideData, agentId = 'EMP-201') {
    if (isRemoteBackendEnabled()) {
      return apiRequest(API_ENDPOINTS.complaints.overrideTriage(complaintId), {
        method: 'PATCH',
        body: { ...overrideData, agentId },
      });
    }

    const store = readStore();
    const today = new Date().toISOString().slice(0, 10);
    const officeDiv =
      store.divisions.find((d) => d.id === overrideData.officeId) || store.divisions[0];

    store.complaints = store.complaints.map((cmp) => {
      if (cmp.id !== complaintId) return cmp;
      const updatedTriage = {
        ...cmp.triage,
        predictedType: overrideData.predictedType || cmp.triage.predictedType,
        priority: overrideData.priority || cmp.triage.priority,
        officeId: officeDiv.id,
        officeName: `${officeDiv.id} · ${officeDiv.officeName}`,
        assignedEmployeeId: overrideData.assignedEmployeeId || cmp.triage.assignedEmployeeId,
        resolutionTimeLabel: overrideData.resolutionTimeLabel || cmp.triage.resolutionTimeLabel,
        breachRisk: overrideData.breachRisk || cmp.triage.breachRisk,
        reason: overrideData.overrideReason
          ? `Manual override: ${overrideData.overrideReason}`
          : cmp.triage.reason,
        overridden: true,
        overrideNote: overrideData.overrideReason || 'Agent adjusted triage routing.',
        overriddenBy: agentId,
        overriddenAt: today,
      };

      return {
        ...cmp,
        divisionId: officeDiv.id,
        assignedEmployeeId: updatedTriage.assignedEmployeeId,
        triage: updatedTriage,
        updates: [
          ...cmp.updates,
          {
            date: today,
            actor: agentId,
            note: `Agent override (${agentId}): ${updatedTriage.priority}, ${updatedTriage.predictedType}, ${officeDiv.id}, SLA ${updatedTriage.resolutionTimeLabel}, Crew ${updatedTriage.assignedEmployeeId}. Reason: ${updatedTriage.overrideNote}`,
          },
        ],
      };
    });

    writeStore(store);
    return store.complaints;
  },

  async workerMarkWorkDone(complaintId, employeeId = 'EMP-202', note = '') {
    // Shared PS6 store: worker confirm through ps6Service.
    await ps6Service.confirm(complaintId, 'worker');
    const tickets = ps6Service.listTickets();
    return tickets.map(ticketToComplaint);
  },

  async consumerConfirmSolved(complaintId, consumerId = 'CON-1001', note = '') {
    // Shared PS6 store: consumer confirm through ps6Service.
    await ps6Service.confirm(complaintId, 'consumer');
    const tickets = ps6Service.listTickets();
    return tickets.map(ticketToComplaint);
  },

  async consumerMarkNotFixed(complaintId, consumerId = 'CON-1001', reason = '') {
    if (isRemoteBackendEnabled()) {
      return apiRequest(API_ENDPOINTS.complaints.consumerNotFixed(complaintId), {
        method: 'POST',
        body: { consumerId, reason },
      });
    }

    const store = readStore();
    const today = new Date().toISOString().slice(0, 10);

    store.complaints = store.complaints.map((cmp) => {
      if (cmp.id !== complaintId) return cmp;
      const nextReopen = (cmp.reopenCount || 0) + 1;
      const raisedPriority = cmp.triage?.priority === 'P1 - Critical' ? 'P1 - Critical' : 'P2 - High';
      return {
        ...cmp,
        workerMarkedDone: false,
        workerDoneAt: null,
        consumerConfirmed: false,
        consumerConfirmedAt: null,
        status: 'reopened',
        reopenCount: nextReopen,
        triage: {
          ...cmp.triage,
          priority: raisedPriority,
          breachRisk: 'High',
          breachRiskPct: Math.min(95, Math.max(76, (cmp.triage?.breachRiskPct || 50) + 20)),
        },
        updates: [
          ...cmp.updates,
          {
            date: today,
            actor: consumerId,
            note: `Consumer reported "Not fixed" (reopen #${nextReopen}). Complaint reopened and escalated to ${raisedPriority}.${reason ? ` Note: ${reason}` : ''}`,
          },
        ],
      };
    });

    store.notifications = [
      {
        id: generateId('NTF'),
        consumerId,
        divisionId: 'DIV-BBSR-01',
        category: 'important',
        severity: 'warning',
        title: `Complaint ${complaintId} reopened`,
        message: 'Consumer marked "Not fixed". Field worker verification has been reset and ticket escalated.',
        timestamp: new Date().toISOString(),
        read: false,
      },
      ...store.notifications,
    ];

    writeStore(store);
    return { complaints: store.complaints, notifications: store.notifications };
  },

  // ---------- PREFERENCES & SESSION ----------
  async saveLanguagePreference(langCode) {
    if (isRemoteBackendEnabled()) {
      await apiRequest(API_ENDPOINTS.preferences.language, {
        method: 'PUT',
        body: { language: langCode },
      });
    }
    const store = readStore();
    store.language = langCode;
    writeStore(store);
    return langCode;
  },

  async logoutSession() {
    if (isRemoteBackendEnabled()) {
      await apiRequest(API_ENDPOINTS.auth.logout, { method: 'POST' });
    }
  },

  async resetDemoData() {
    const fresh = createInitialStore();
    writeStore(fresh);
    const profile = fresh.consumers[0];
    return {
      profile,
      consumers: fresh.consumers,
      divisions: fresh.divisions,
      transformers: fresh.transformers,
      employees: fresh.employees,
      meter: fresh.meter,
      notifications: fresh.notifications,
      complaints: fresh.complaints,
      language: fresh.language,
      channels: COMPLAINT_CHANNELS,
      tariffCategories: TARIFF_CATEGORIES,
    };
  },
};
