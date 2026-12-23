// Shared helpers for the unified consumer billing pages (History & My Bills).
// Bills are derived from the Consumer portal's canonical meter history using
// the same illustrative tariff slabs as the migrated portal.
import { calculateElectricityBill } from './consumerBilling.js';

export const BILL_PAYMENTS_KEY = 'pm_unified_bill_payments_v1';

const pad = (value) => String(value).padStart(2, '0');

const toISODate = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const addDays = (isoDate, days) => {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  parsed.setDate(parsed.getDate() + days);
  return toISODate(parsed);
};

const periodLabel = (isoDate, options) => {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-IN', options);
};

export const readBillPayments = () => {
  try {
    const raw = window.localStorage.getItem(BILL_PAYMENTS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const writeBillPayments = (payments) => {
  try {
    window.localStorage.setItem(BILL_PAYMENTS_KEY, JSON.stringify(payments));
  } catch {
    // ignore storage quota errors gracefully
  }
  return payments;
};

export const resetBillPayments = () => {
  try {
    window.localStorage.removeItem(BILL_PAYMENTS_KEY);
  } catch {
    // ignore
  }
};

const defaultPaymentFor = (row, index) => ({
  paidOn: addDays(row.date, 9 + (index % 3)),
  method: 'Auto-debit (demo)',
  reference: `TXN-${row.date.replace(/-/g, '')}-${4100 + index * 37}`,
});

/**
 * Builds the monthly bill list (newest first) from the meter history.
 * Older bills default to "Paid" (auto-debit demo); the newest bill is due
 * until a payment is stored for it in localStorage.
 */
export const buildBills = (meter, payments = {}) => {
  const history = Array.isArray(meter?.history) ? meter.history : [];
  const bills = history.map((row, index) => {
    const id = `BILL-${String(row.date).replace(/-/g, '')}`;
    const isLatest = index === history.length - 1;
    const breakdown = calculateElectricityBill(row.units);
    const stored = payments[id];
    const payment = stored || (!isLatest ? defaultPaymentFor(row, index) : null);
    return {
      id,
      date: row.date,
      period: periodLabel(row.date, { month: 'long', year: 'numeric' }),
      shortPeriod: periodLabel(row.date, { month: 'short', year: '2-digit' }),
      reading: row.reading,
      units: row.units,
      breakdown,
      amount: breakdown.total,
      dueDate: addDays(row.date, 15),
      isLatest,
      isPaid: Boolean(payment),
      payment: payment || null,
    };
  });
  return bills.reverse();
};

const monthKeyOf = (isoDate) =>
  typeof isoDate === 'string' && /^\d{4}-\d{2}/.test(isoDate) ? isoDate.slice(0, 7) : '';

/**
 * Builds one summary per year (newest first) from the meter history.
 * Each billing month is counted once (keyed by the reading date's YYYY-MM),
 * the reading date decides which year a month belongs to, and the monthly
 * tariff (slabs, fixed charge, duty) is applied per month before summing.
 * Months that already have a bill are checked against their calculated amount.
 */
export const buildYearlyBills = (meter, bills = []) => {
  const history = Array.isArray(meter?.history) ? meter.history : [];
  const monthsByKey = new Map();

  history.forEach((row) => {
    const key = monthKeyOf(row?.date);
    const units = Number(row?.units);
    if (!key || !Number.isFinite(units)) return;
    // History is chronological, so a later row for the same month supersedes it.
    monthsByKey.set(key, { key, date: row.date, units: Math.max(0, units) });
  });

  const billsByMonth = new Map();
  (Array.isArray(bills) ? bills : []).forEach((bill) => {
    const key = monthKeyOf(bill?.date);
    if (!key) return;
    if (!billsByMonth.has(key)) billsByMonth.set(key, []);
    billsByMonth.get(key).push(bill);
  });

  const years = new Map();
  monthsByKey.forEach((row) => {
    const year = Number(row.key.slice(0, 4));
    if (!years.has(year)) years.set(year, []);
    years.get(year).push(row);
  });

  return [...years.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, rows]) => {
      rows.sort((a, b) => a.key.localeCompare(b.key));
      const months = rows.map((row) => {
        const breakdown = calculateElectricityBill(row.units);
        return {
          key: row.key,
          date: row.date,
          period: periodLabel(row.date, { month: 'long', year: 'numeric' }),
          units: breakdown.units,
          amount: breakdown.total,
        };
      });

      const totalUnits = Number(
        months.reduce((sum, month) => sum + month.units, 0).toFixed(2)
      );
      const totalAmount = Number(
        months.reduce((sum, month) => sum + month.amount, 0).toFixed(2)
      );

      const mismatches = [];
      months.forEach((month) => {
        (billsByMonth.get(month.key) || []).forEach((bill) => {
          const billAmount = Number(bill?.amount);
          const differs =
            !Number.isFinite(billAmount) || Math.abs(billAmount - month.amount) > 0.005;
          if (differs) {
            mismatches.push({
              monthKey: month.key,
              period: bill?.period || month.period,
              billId: bill?.id || '',
              billAmount: Number.isFinite(billAmount) ? billAmount : null,
              calculatedAmount: month.amount,
            });
          }
        });
      });

      return {
        year,
        months,
        monthCount: months.length,
        totalUnits,
        totalAmount,
        mismatches,
      };
    });
};
