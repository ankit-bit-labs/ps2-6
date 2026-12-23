import { describe, expect, it } from 'vitest';
import { calculateElectricityBill, calculateUnitsConsumed } from '../../utils/consumerBilling.js';
import { buildBills, buildYearlyBills } from '../../utils/consumerBillUtils.js';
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

describe('yearly bill summaries', () => {
  const meter = {
    history: [
      { date: '2025-12-18', units: 100 },
      { date: '2026-01-18', units: 200 },
      { date: '2026-01-25', units: 250 },
      { date: '2026-02-18', units: 200 },
    ],
  };

  it('applies slabs per month, counts each month once and uses the reading year', () => {
    const bills = buildBills(meter, {});
    const [y2026, y2025] = buildYearlyBills(meter, bills);
    const expected2026 = Number(
      (calculateElectricityBill(250).total + calculateElectricityBill(200).total).toFixed(2)
    );
    expect(y2026.year).toBe(2026);
    expect(y2026.monthCount).toBe(2);
    expect(y2026.totalUnits).toBe(450);
    expect(y2026.totalAmount).toBe(expected2026);
    // 450 units billed as one block would differ from two monthly slabs.
    expect(y2026.totalAmount).not.toBe(calculateElectricityBill(450).total);
    expect(y2025.year).toBe(2025);
    expect(y2025.monthCount).toBe(1);
  });

  it('reports mismatches against existing bills', () => {
    const uniqueMeter = {
      history: [
        { date: '2026-01-18', units: 200 },
        { date: '2026-02-18', units: 200 },
      ],
    };
    const bills = buildBills(uniqueMeter, {});
    const tampered = bills.map((bill) =>
      bill.date === '2026-02-18' ? { ...bill, amount: bill.amount + 5 } : bill
    );
    const [y2026] = buildYearlyBills(uniqueMeter, tampered);
    expect(y2026.mismatches).toHaveLength(1);
    expect(y2026.mismatches[0].monthKey).toBe('2026-02');
    expect(y2026.mismatches[0].billAmount).toBe(
      Number((y2026.mismatches[0].calculatedAmount + 5).toFixed(2))
    );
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
