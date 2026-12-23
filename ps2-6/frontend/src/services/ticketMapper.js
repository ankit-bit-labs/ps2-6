// Maps FastAPI ticket objects <-> the complaint shape the module UIs use.
import { consumerAliasFor } from './demoIds.js';

export const ticketToComplaint = (t) => ({
  id: t.id,
  consumerId: t.consumer,
  subject: t.subject || t.category || 'Complaint',
  description: t.description || '',
  category: t.category || 'general',
  channel: 'Web Portal',
  status: {
    open: 'submitted',
    assigned: 'progress',
    awaiting_worker: 'progress',
    awaiting_consumer: 'awaiting_consumer',
    solved: 'resolved',
  }[t.status] || 'submitted',
  apiStatus: t.status,
  assignedEmployeeId: t.assigned_worker || null,
  workerMarkedDone: Boolean(t.worker_confirmed),
  workerDoneAt: t.worker_confirmed ? (t.updated_at || '').slice(0, 10) : null,
  workerDoneBy: t.assigned_worker || null,
  consumerConfirmed: Boolean(t.consumer_confirmed),
  consumerConfirmedAt: t.consumer_confirmed ? (t.updated_at || '').slice(0, 10) : null,
  reopenCount: 0,
  updates: [{ date: (t.created_at || '').slice(0, 10), actor: t.consumer, note: 'Complaint submitted.' }],
  triage: { priority: 'P2 - Medium', assignedEmployeeId: t.assigned_worker || null },
});

export const complaintToTicketPayload = (p, consumerId) => ({
  consumer: consumerAliasFor(consumerId || p?.consumerId),
  category: p?.category || '',
  subject: p?.subject || '',
  description: p?.description || '',
});
