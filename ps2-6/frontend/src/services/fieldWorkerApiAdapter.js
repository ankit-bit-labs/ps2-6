/*
 * Backend Integration Seam (Ready for Future REST API)
 * ---------------------------------------------------
 * Right now this portal runs purely on the frontend with React + localStorage.
 * When connecting a live Node/Express, Django, or Spring Boot backend later,
 * replace each method body below with fetch(`${API_BASE_URL}/...`).
 */

import { storageService } from './fieldWorkerStorageService.js';
import {
  fetchMapConfig,
  fetchMapLocations,
  getMapApiBaseUrl,
} from './fieldWorkerMapService.js';

export const API_CONFIG = {
  mode: getMapApiBaseUrl() ? 'HYBRID_MAP_API' : 'LOCAL_DEMO',
  baseUrl: '/api/v1',
  mapApiUrl: getMapApiBaseUrl() || '/api/v1/map',
};

export const apiAdapter = {
  async fetchMapConfig() {
    return fetchMapConfig();
  },
  async fetchMapLocations(fallbackWorkOrders) {
    return fetchMapLocations(fallbackWorkOrders);
  },
  async fetchPortalSnapshot() {
    return storageService.loadAll();
  },
  async saveProfile(profile) {
    return storageService.saveProfile(profile);
  },
  async saveWorkOrders(workOrders) {
    return storageService.saveWorkOrders(workOrders);
  },
  async saveMessages(messages) {
    return storageService.saveMessages(messages);
  },
  async saveNotifications(notifications) {
    return storageService.saveNotifications(notifications);
  },
  async saveSupportRequests(requests) {
    return storageService.saveSupportRequests(requests);
  },
  async saveDepartmentReports(reports) {
    return storageService.saveDepartmentReports(reports);
  },
  async saveAuth(isAuthenticated) {
    return storageService.saveAuth(isAuthenticated);
  },
  async resetDemoData() {
    return storageService.resetDemoData();
  },
};
