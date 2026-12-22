// Pure JavaScript utility functions for electricity calculations & formatting

/**
 * Automatic unit calculation:
 * Units Consumed = Current Meter Reading - Previous Meter Reading
 */
export function calculateUnitsConsumed(currentReading, previousReading) {
  const curr = Number(currentReading);
  const prev = Number(previousReading);
  if (!Number.isFinite(curr) || !Number.isFinite(prev)) return 0;
  return Math.max(0, Number((curr - prev).toFixed(2)));
}

/**
 * Transparent illustrative residential tariff slab calculation (Demo rates in INR).
 * Slabs:
 *  - First 50 units:  ₹3.00 / kWh
 *  - Next 150 units:  ₹4.80 / kWh (51–200)
 *  - Next 200 units:  ₹5.80 / kWh (201–400)
 *  - Above 400 units: ₹6.20 / kWh
 * Fixed meter charge: ₹50.00
 * Electricity duty:   4% of energy charges
 */
export function calculateElectricityBill(rawUnits) {
  const units = Math.max(0, Number(rawUnits) || 0);
  const slabDefs = [
    { label: '0 – 50 kWh', limit: 50, rate: 3.0 },
    { label: '51 – 200 kWh', limit: 150, rate: 4.8 },
    { label: '201 – 400 kWh', limit: 200, rate: 5.8 },
    { label: 'Above 400 kWh', limit: Infinity, rate: 6.2 },
  ];

  let remaining = units;
  let energyCharge = 0;
  const slabs = [];

  for (const slab of slabDefs) {
    if (remaining <= 0) break;
    const used = Math.min(remaining, slab.limit);
    const amount = Number((used * slab.rate).toFixed(2));
    slabs.push({
      label: slab.label,
      units: Number(used.toFixed(2)),
      rate: slab.rate,
      amount,
    });
    energyCharge += amount;
    remaining -= used;
  }

  const fixedCharge = units > 0 ? 50 : 0;
  const duty = Number((energyCharge * 0.04).toFixed(2));
  const total = Number((energyCharge + fixedCharge + duty).toFixed(2));

  return {
    units,
    slabs,
    energyCharge: Number(energyCharge.toFixed(2)),
    fixedCharge,
    duty,
    total,
  };
}

/**
 * Simplified proportional rate helper for small chart tooltip intervals (daily/weekly).
 */
export function estimateIntervalCost(units) {
  const u = Math.max(0, Number(units) || 0);
  return Number((u * 4.85).toFixed(2));
}

export function formatCurrency(amount, language = 'en') {
  const locale = language === 'hi' ? 'hi-IN' : language === 'or' ? 'or-IN' : 'en-IN';
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(amount || 0);
  } catch {
    return `₹${Number(amount || 0).toFixed(2)}`;
  }
}

export function formatNumber(value, decimals = 0) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0';
  return num.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatDate(isoDate, language = 'en') {
  if (!isoDate) return '—';
  const locale = language === 'hi' ? 'hi-IN' : language === 'or' ? 'or-IN' : 'en-IN';
  const parsed = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  try {
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
  } catch {
    return isoDate;
  }
}

export function formatDateTime(isoDateTime, language = 'en') {
  if (!isoDateTime) return '—';
  const locale = language === 'hi' ? 'hi-IN' : language === 'or' ? 'or-IN' : 'en-IN';
  const parsed = new Date(isoDateTime);
  if (Number.isNaN(parsed.getTime())) return isoDateTime;
  try {
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(parsed);
  } catch {
    return isoDateTime;
  }
}

export function getMeterHealth(units) {
  if (units > 420) return 'check';
  if (units > 310) return 'high';
  return 'normal';
}

export function getInitials(fullName = '') {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function generateId(prefix = 'ID') {
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${new Date().getFullYear()}-${rand}`;
}
