import { describe, expect, it } from 'vitest';
import { calculateElectricityBill, calculateUnitsConsumed } from '../../utils/consumerBilling.js';
import { complaintToTicketPayload, ticketToComplaint } from '../ticketMapper.js';
import { ApiError, apiRequest, isLiveMode } from '../api.js';

describe('consumerBilling parity with backend', () => {
  it('computes slab totals matching backend/app/services/billing.py', () => {
    expect(calculateElectricityBill(0).total).toBe(0);
    expect(calculateElectricityBill(0).fixedCharge).toBe(0);
    expect(calculateElectricityBill(50).total).toBe(206.0);
    expect(calculateElectricityBill(100).total).toBe(455.6);
    expect(calculateElectricityBill(300).total).toBe(1558.0);
    expect(calculateElectricityBill(500).total).toBe(2806.0);
  });

  it('never returns negative units', () => {
    expect(calculateUnitsConsumed(100, 120)).toBe(0);
    expect(calculateUnitsConsumed(150.5, 100.25)).toBe(50.25);
  });
});

describe('ticketMapper', () => {
  it('maps API ticket statuses to UI complaint shape', () => {
    const out = ticketToComplaint({
      id: 'TKT-0007',
      consumer: 'M001',
      category: 'voltageFluctuation',
      subject: 'Low voltage',
      description: 'Flickering lights',
      status: 'awaiting_consumer',
      assigned_worker: 'PM-4082',
      worker_confirmed: true,
      consumer_confirmed: false,
      created_at: '2026-01-10T12:00:00Z',
      updated_at: '2026-01-11T12:00:00Z',
    });
    expect(out.id).toBe('TKT-0007');
    expect(out.status).toBe('awaiting_consumer');
    expect(out.assignedEmployeeId).toBe('PM-4082');
    expect(out.workerMarkedDone).toBe(true);
    expect(out.consumerConfirmed).toBe(false);
  });

  it('builds ticket payload with safe defaults', () => {
    const payload = complaintToTicketPayload({
      category: 'meter',
      subject: 'Blank display',
      description: 'Meter screen is blank',
    }, 'CON-1001');
    expect(payload.category).toBe('meter');
    expect(payload.subject).toBe('Blank display');
    expect(payload.description).toBe('Meter screen is blank');
    expect(payload.consumer).toBeTruthy();
  });
});

describe('api client offline guard', () => {
  it('reports demo mode when env vars are unset', () => {
    expect(isLiveMode()).toBe(false);
  });

  it('throws ApiError(not_configured) when VITE_API_BASE_URL is empty', async () => {
    await expect(apiRequest('/health')).rejects.toMatchObject({
      name: 'ApiError',
      status: 0,
      code: 'not_configured',
    });
    const err = new ApiError(403, 'forbidden', 'Denied');
    expect(err.status).toBe(403);
  });
});
