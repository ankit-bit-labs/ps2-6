/* Pure utility helpers for POWER MONITOR – Field Worker Portal */

export const APPROACHING_THRESHOLD_MS = 6 * 60 * 60 * 1000; // 6 hours

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimeOnly(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTodayLabel() {
  return new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function toLocalDateTimeInput(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function isWorkOpen(work) {
  return work.status !== 'Completed';
}

export function isWorkPending(work) {
  return work.status !== 'Completed' && work.status !== 'Unable to Complete';
}

export function isWorkOverdue(work, nowMs = Date.now()) {
  if (!isWorkOpen(work)) return false;
  const due = new Date(work.deadline).getTime();
  return Number.isFinite(due) && due < nowMs;
}

export function isWorkApproaching(work, nowMs = Date.now()) {
  if (!isWorkOpen(work)) return false;
  const due = new Date(work.deadline).getTime();
  return Number.isFinite(due) && due >= nowMs && due - nowMs <= APPROACHING_THRESHOLD_MS;
}

export function getTimeRemainingLabel(isoDeadline, status, nowMs = Date.now()) {
  if (status === 'Completed') return 'Completed';
  const due = new Date(isoDeadline).getTime();
  if (!Number.isFinite(due)) return 'No deadline';
  const diff = due - nowMs;
  const absMins = Math.round(Math.abs(diff) / 60000);
  const hours = Math.floor(absMins / 60);
  const mins = absMins % 60;
  const formatted = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  if (diff < 0) return `Overdue by ${formatted}`;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `Due in ${days}d ${hours % 24}h`;
  }
  return `Due in ${formatted}`;
}

export function calculateWorkSummary(workOrders, nowMs = Date.now()) {
  const total = workOrders.length;
  const completed = workOrders.filter((w) => w.status === 'Completed').length;
  const pending = workOrders.filter((w) => isWorkPending(w)).length;
  const urgent = workOrders.filter((w) => w.priority === 'URGENT' && isWorkOpen(w)).length;
  const overdue = workOrders.filter((w) => isWorkOverdue(w, nowMs)).length;
  const approaching = workOrders.filter((w) => isWorkApproaching(w, nowMs)).length;
  const assigned = workOrders.filter((w) => w.status === 'Assigned').length;
  const inProgress = workOrders.filter((w) => w.status === 'In Progress').length;
  const accepted = workOrders.filter((w) => w.status === 'Accepted').length;
  const unable = workOrders.filter((w) => w.status === 'Unable to Complete').length;
  return {
    total,
    completed,
    pending,
    urgent,
    overdue,
    approaching,
    assigned,
    inProgress,
    accepted,
    unable,
  };
}

export function getPriorityMeta(priority) {
  switch (priority) {
    case 'URGENT':
      return { label: 'Urgent', className: 'state-urgent', key: 'red' };
    case 'HIGH':
      return { label: 'High Priority', className: 'state-high', key: 'yellow' };
    default:
      return { label: 'Normal', className: 'state-normal', key: 'green' };
  }
}

export function getStatusMeta(status) {
  switch (status) {
    case 'Completed':
      return { label: 'Completed', className: 'state-completed' };
    case 'In Progress':
      return { label: 'In Progress', className: 'state-blue' };
    case 'Accepted':
      return { label: 'Accepted', className: 'state-high' };
    case 'Unable to Complete':
      return { label: 'Unable to Complete', className: 'state-urgent' };
    default:
      return { label: 'Assigned', className: 'state-muted' };
  }
}

export function generateId(prefix) {
  const stamp = Date.now().toString(36).slice(-4).toUpperCase();
  const rand = Math.floor(100 + Math.random() * 900);
  return `${prefix}-${stamp}${rand}`;
}

/** Haversine distance in kilometers between two lat/lng coordinates */
export function calculateDistanceKm(a, b) {
  if (!a || !b) return null;
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLng / 2) * Math.sin(dLng / 2) * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return R * c;
}

/**
 * Safely compress uploaded image to a compact JPEG dataURL so localStorage never overflows.
 */
export function readImageAsDataUrl(file, maxWidth = 900, quality = 0.72) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPG, PNG, or WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unable to process selected image.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(reader.result);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
