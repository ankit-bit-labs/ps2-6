// ============================================================================
// Communication Centre data layer (frontend demo, localStorage backed).
//
// This module owns every rule for departments, priorities, recipient
// permissions, consumer aliases, message delivery and read tracking. The React
// layer (NotificationContext + pages) only calls these functions, so a real
// backend / messaging API can replace the storage helpers here later without
// touching the UI.
// ============================================================================

import authService from './authService.js';
import { INITIAL_CANONICAL_NOTIFICATIONS } from './consumerMockRegistry.js';
import { ROLES, getRoleMeta } from '../utils/constants.js';

export const COMM_KEYS = {
  notifications: 'pm_unified_notifications_v1',
  messages: 'pm_comm_messages_v1',
  seededUsers: 'pm_comm_seeded_users_v1',
  legacyImport: 'pm_comm_legacy_import_v1',
};

export const CONSUMER_PORTAL_STORAGE_KEY = 'pm_portal_v2_store';
export const CONSUMER_PORTAL_SOURCE = 'consumer-portal';

export const MAX_STORED_NOTIFICATIONS = 200;
export const MAX_STORED_MESSAGES = 200;
export const MAX_INBOX_ITEMS = 60;

export const COMM_DEPARTMENTS = [
  'Billing',
  'Field Operations',
  'Grievance',
  'Grid/Technical',
  'Metering',
];

export const PRIORITIES = {
  emergency: { id: 'emergency', label: 'Emergency', tone: 'danger', type: 'error' },
  important: { id: 'important', label: 'Important', tone: 'warning', type: 'warning' },
  information: { id: 'information', label: 'Information', tone: 'info', type: 'info' },
};

export const PRIORITY_ORDER = ['emergency', 'important', 'information'];

// Consumer portal categories, shown as tabs in the unified Inbox.
export const NOTIFICATION_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'important', label: 'Important' },
  { id: 'bills', label: 'Electricity Bills' },
  { id: 'meter', label: 'Meter Reading' },
  { id: 'maintenance', label: 'Maintenance' },
  { id: 'announcements', label: 'General Announcements' },
];

export const NOTIFICATION_CATEGORY_IDS = NOTIFICATION_CATEGORIES.filter(
  (item) => item.id !== 'all'
).map((item) => item.id);

export const NOTIFICATION_CATEGORY_LABELS = Object.fromEntries(
  NOTIFICATION_CATEGORIES.map((item) => [item.id, item.label])
);

// Legacy consumer portal severity values mapped onto the unified priorities.
const SEVERITY_TO_PRIORITY = {
  urgent: 'emergency',
  warning: 'important',
  normal: 'information',
  info: 'information',
};

const CATEGORY_DEPARTMENT = {
  bills: 'Billing',
  meter: 'Metering',
  maintenance: 'Field Operations',
  important: 'Grid/Technical',
  announcements: 'Grid/Technical',
};

export const MESSAGE_TEMPLATES = [
  {
    id: 'planned-outage',
    title: 'Planned outage',
    description: 'Tell customers or crews about a scheduled maintenance shutdown.',
    priority: 'important',
    subject: 'Planned power outage notice',
    body:
      'A planned power outage is scheduled for [date] from [start time] to [end time] in your area for maintenance work. Please plan accordingly and switch off sensitive appliances during the window.',
  },
  {
    id: 'payment-reminder',
    title: 'Payment reminder',
    description: 'Remind consumers about an upcoming or overdue electricity bill.',
    priority: 'information',
    subject: 'Payment reminder for your electricity bill',
    body:
      'This is a gentle reminder that your latest electricity bill is due on [due date]. Please pay through the Consumer portal to avoid late payment charges.',
  },
  {
    id: 'safety-warning',
    title: 'Safety warning',
    description: 'Urgent red-flag notice about a hazard near electrical equipment.',
    priority: 'emergency',
    subject: 'Safety warning: stay away from damaged electrical equipment',
    body:
      'A safety hazard has been reported near [location]. Please stay clear of damaged wires, poles or transformers and report any danger immediately. Field crews have been alerted.',
  },
  {
    id: 'task-assignment',
    title: 'Task assignment',
    description: 'Assign a new field job to a worker, crew or department.',
    priority: 'important',
    subject: 'New field task assigned',
    body:
      'A new field task has been assigned to your team. Please review the task details, confirm the site location and update the status once the work is complete.',
  },
];

export const LEGACY_WELCOME_PHRASE = 'Use the sidebar to open your assigned dashboards.';
export const WELCOME_PHRASE = 'Open your assigned pages from the sidebar.';

export const makeId = (prefix = 'COM') =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

// --- Storage helpers --------------------------------------------------------

const resolveStorage = () => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    // ignore
  }
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // ignore
  }
  return null;
};

export const readJson = (key, fallback) => {
  try {
    const raw = resolveStorage()?.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

export const writeJson = (key, value) => {
  try {
    resolveStorage()?.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

// --- Welcome copy migration -------------------------------------------------

export const migrateWelcomeMessage = (message = '') =>
  String(message).includes(LEGACY_WELCOME_PHRASE)
    ? String(message).replace(LEGACY_WELCOME_PHRASE, WELCOME_PHRASE)
    : message;

// --- Priorities & normalisation --------------------------------------------

export const defaultPriorityForType = (type) => {
  if (type === 'warning') return 'important';
  if (type === 'error' || type === 'danger') return 'emergency';
  return 'information';
};

export const priorityToType = (priority) =>
  (PRIORITIES[priority] || PRIORITIES.information).type;

export const priorityFromSeverity = (severity) =>
  SEVERITY_TO_PRIORITY[String(severity || '').toLowerCase()] || '';

export const resolvePriority = (item = {}) => {
  if (PRIORITIES[item.priority]) return item.priority;
  const mapped = priorityFromSeverity(item.severity);
  if (mapped) return mapped;
  return defaultPriorityForType(item.type);
};

export const deriveNotificationCategory = (item = {}, priority = resolvePriority(item)) => {
  if (NOTIFICATION_CATEGORY_IDS.includes(item.category)) return item.category;
  if (item.department === 'Billing') return 'bills';
  if (item.department === 'Metering') return 'meter';
  if (item.department === 'Field Operations') return 'maintenance';
  if (priority === 'emergency' || priority === 'important') return 'important';
  return 'announcements';
};

export const normalizeNotification = (item = {}) => {
  // Strip legacy consumer-only fields so every stored notification uses one model.
  const { severity, timestamp, consumerId, divisionId, ...rest } = item || {};
  const priority = resolvePriority(item);
  const department = item.department || CATEGORY_DEPARTMENT[item.category] || 'Grid/Technical';
  return {
    ...rest,
    title: item.title || 'Notification',
    message: migrateWelcomeMessage(item.message || ''),
    type: item.type || priorityToType(priority),
    priority,
    category: deriveNotificationCategory({ ...item, department }, priority),
    department,
    senderId: item.senderId || 'SYSTEM',
    senderName: item.senderName || 'Smart Utility Management System',
    senderRole: item.senderRole || '',
    messageId: item.messageId || null,
    read: Boolean(item.read),
    createdAt: item.createdAt || timestamp || new Date().toISOString(),
  };
};

const normalizeKeyPart = (value) =>
  String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

/** Identity key used to remove only true duplicates (same content, user and time). */
export const notificationDedupeKey = (item = {}) =>
  [
    item.userId || '',
    normalizeKeyPart(item.title),
    normalizeKeyPart(item.message),
    item.createdAt || '',
  ].join('|');

export const dedupeNotifications = (items = []) => {
  const seenIds = new Set();
  const seenKeys = new Set();
  const result = [];
  (Array.isArray(items) ? items : []).forEach((item) => {
    if (!item) return;
    const id = item.id ? String(item.id) : '';
    const key = notificationDedupeKey(item);
    if ((id && seenIds.has(id)) || seenKeys.has(key)) return;
    if (id) seenIds.add(id);
    seenKeys.add(key);
    result.push(item);
  });
  return result;
};

export const isPinnedEmergency = (item) =>
  Boolean(item && item.priority === 'emergency' && !item.read);

export const sortInbox = (items = []) =>
  [...items].sort((a, b) => {
    const pinA = isPinnedEmergency(a) ? 1 : 0;
    const pinB = isPinnedEmergency(b) ? 1 : 0;
    if (pinA !== pinB) return pinB - pinA;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

export const readStoredNotifications = () => {
  const raw = readJson(COMM_KEYS.notifications, []);
  if (!Array.isArray(raw)) return [];
  return dedupeNotifications(raw.map(normalizeNotification));
};

export const writeStoredNotifications = (items = []) =>
  writeJson(
    COMM_KEYS.notifications,
    dedupeNotifications(items).slice(0, MAX_STORED_NOTIFICATIONS)
  );

const normalizeMessage = (message = {}) => ({
  ...message,
  priority: PRIORITIES[message.priority] ? message.priority : 'information',
  recipientIds: Array.isArray(message.recipientIds) ? message.recipientIds : [],
  recipientLabels: Array.isArray(message.recipientLabels) ? message.recipientLabels : [],
  readBy: Array.isArray(message.readBy) ? message.readBy : [],
  groupLabel: message.groupLabel || '',
  isReply: Boolean(message.isReply),
  createdAt: message.createdAt || new Date().toISOString(),
});

export const readStoredMessages = () => {
  const raw = readJson(COMM_KEYS.messages, []);
  return Array.isArray(raw) ? raw.map(normalizeMessage) : [];
};

export const writeStoredMessages = (items = []) =>
  writeJson(COMM_KEYS.messages, items.slice(0, MAX_STORED_MESSAGES));

// Tracks which accounts already received their one-time demo inbox seed, so
// deleting every notification does not re-create them on the next reload.
export const readSeededUsers = () => {
  const raw = readJson(COMM_KEYS.seededUsers, []);
  return Array.isArray(raw) ? raw : [];
};

export const writeSeededUsers = (ids = []) =>
  writeJson(COMM_KEYS.seededUsers, [...new Set(ids.filter(Boolean))]);

// --- Directory, aliases & permissions --------------------------------------

export const cleanAccountName = (name = '') =>
  String(name).replace(/\s*\(demo\)/gi, '').trim() || 'Smart Utility Management System User';

/** Consumers are always shown by a meter alias, e.g. CON-1001 -> "Meter 001". */
export const consumerAlias = (account = {}) => {
  const source = String(account.employeeId || account.moduleUserId || account.id || '');
  const digits = source.match(/(\d+)$/)?.[1] || '';
  const suffix = digits ? digits.slice(-3) : '001';
  return `Meter ${suffix.padStart(3, '0')}`;
};

export const displayNameFor = (account = {}) =>
  account.role === ROLES.CONSUMER
    ? consumerAlias(account)
    : cleanAccountName(account.fullName || account.name);

export const toDirectoryEntry = (account = {}) => {
  const meta = getRoleMeta(account.role);
  const isConsumer = account.role === ROLES.CONSUMER;
  return {
    id: account.id,
    // Consumers are masked everywhere in the directory, not just in displayName.
    name: isConsumer ? consumerAlias(account) : cleanAccountName(account.fullName || account.name),
    displayName: displayNameFor(account),
    alias: isConsumer ? consumerAlias(account) : null,
    isConsumer,
    role: account.role,
    roleLabel: meta.label,
    roleShort: meta.shortLabel,
    department: account.department || 'Unassigned',
    division: account.division || account.department || 'Unassigned',
    designation: account.designation || meta.label,
    employeeId: account.employeeId || '',
  };
};

export const buildDirectory = (accounts = []) =>
  (Array.isArray(accounts) ? accounts : []).filter((account) => account && account.id).map(toDirectoryEntry);

export const getDirectoryAccounts = () => {
  try {
    return authService.getAccounts();
  } catch {
    return [];
  }
};

export const isConsumerUser = (user) => user?.role === ROLES.CONSUMER;
export const isAuthorityUser = (user) => user?.role === ROLES.AUTHORITY;

// --- Legacy consumer notification migration ---------------------------------

const sameAccountIdentifier = (account, consumerId) =>
  [account.id, account.employeeId, account.moduleUserId]
    .filter(Boolean)
    .some((value) => String(value) === String(consumerId));

/**
 * Maps consumer portal notifications (severity/timestamp/consumerId) onto the
 * unified notification model and re-keys them onto the matching login account
 * (e.g. CON-1001 -> USR-003) so one inbox and one unread count exist.
 */
export const normalizeLegacyConsumerNotifications = (legacyItems = [], accounts = []) => {
  const list = Array.isArray(legacyItems) ? legacyItems : [];
  return list
    .filter((item) => item && typeof item === 'object')
    .map((item) => {
      const consumerId = item.consumerId || item.userId || '';
      const account = accounts.find(
        (entry) =>
          entry &&
          entry.role === ROLES.CONSUMER &&
          sameAccountIdentifier(entry, consumerId)
      );
      return normalizeNotification({
        ...item,
        userId: item.userId || account?.id || consumerId,
        source: CONSUMER_PORTAL_SOURCE,
        senderId: item.senderId || 'SYSTEM',
        senderName: item.senderName || 'Smart Utility Management System',
        senderRole: item.senderRole || 'system',
      });
    })
    .filter((item) => item.userId);
};

/**
 * One-time move of legacy consumer notifications into the unified store.
 * Preserves read state, removes true duplicates and clears the legacy copy so
 * the portal store can no longer diverge from the unified unread count.
 */
export const importLegacyConsumerNotifications = ({
  accounts = getDirectoryAccounts(),
  fallbackItems = INITIAL_CANONICAL_NOTIFICATIONS,
} = {}) => {
  const existing = readStoredNotifications();
  if (readJson(COMM_KEYS.legacyImport, null)) return { items: existing, imported: 0 };

  const portal = readJson(CONSUMER_PORTAL_STORAGE_KEY, null);
  const portalHasStore = Boolean(portal && typeof portal === 'object');
  const portalNotifications =
    portalHasStore && Array.isArray(portal.notifications) ? portal.notifications : null;
  // Fresh browser: seed from the canonical consumer list. Existing portal store
  // with an empty list means the consumer already cleared them — do not re-add.
  const legacyItems = portalNotifications
    ? portalNotifications
    : portalHasStore
      ? []
      : Array.isArray(fallbackItems)
        ? fallbackItems
        : [];

  const imported = normalizeLegacyConsumerNotifications(legacyItems, accounts);
  const merged = dedupeNotifications([...existing, ...imported]);
  const added = Math.max(merged.length - existing.length, 0);

  writeJson(COMM_KEYS.legacyImport, true);
  if (portalHasStore && portalNotifications) {
    writeJson(CONSUMER_PORTAL_STORAGE_KEY, { ...portal, notifications: [] });
  }
  if (added > 0 || merged.length !== existing.length) writeStoredNotifications(merged);
  return { items: readStoredNotifications(), imported: added };
};

/**
 * Demo-level sending rules:
 * - Authority can message anyone (not themselves).
 * - Department / field staff can message their own department, their own role
 *   team, or Authority.
 * - Consumers never initiate messages (they can only reply from the Inbox).
 */
export const canMessage = (viewer, target) => {
  if (!viewer || !target) return false;
  if (viewer.id === target.id) return false;
  if (isConsumerUser(viewer)) return false;
  if (isAuthorityUser(viewer)) return true;
  if (target.role === ROLES.CONSUMER) return false;
  if (target.role === ROLES.AUTHORITY) return true;
  if (viewer.department && target.department && viewer.department === target.department) return true;
  return viewer.role === target.role;
};

export const buildGroups = (directory = [], viewer) => {
  const groups = [];
  const addGroup = (type, key, label, members) => {
    const allowedIds = members.filter((member) => canMessage(viewer, member)).map((member) => member.id);
    const typeLabel = `${type.charAt(0).toUpperCase()}${type.slice(1)}`;
    groups.push({
      id: `${type}:${key}`,
      type,
      key,
      label,
      displayLabel: `${typeLabel} · ${label}`,
      memberCount: members.length,
      allowedIds,
      count: allowedIds.length,
    });
  };

  const roleOrder = [
    ROLES.AUTHORITY,
    ROLES.ANALYTICS,
    ROLES.FIELD_WORKER,
    ROLES.GRIEVANCE_AGENT,
    ROLES.CONSUMER,
  ];
  roleOrder.forEach((role) => {
    const members = directory.filter((entry) => entry.role === role);
    if (members.length) addGroup('role', role, getRoleMeta(role).label, members);
  });

  const uniqueValues = (values) => [...new Set(values.filter(Boolean))];
  uniqueValues(directory.map((entry) => entry.department)).forEach((department) => {
    addGroup(
      'department',
      department,
      department,
      directory.filter((entry) => entry.department === department)
    );
  });
  uniqueValues(directory.map((entry) => entry.division)).forEach((division) => {
    addGroup(
      'division',
      division,
      division,
      directory.filter((entry) => entry.division === division)
    );
  });

  return groups;
};

const EMPTY_RECIPIENTS = {
  entries: [],
  ids: [],
  count: 0,
  groupLabel: '',
  labels: [],
  replyLocked: false,
};

export const resolveRecipients = ({ viewer, accounts = [], draft = {}, replyTarget = null } = {}) => {
  if (!viewer) return EMPTY_RECIPIENTS;
  const directory = buildDirectory(accounts);

  if (isConsumerUser(viewer)) {
    if (!replyTarget?.recipientId) return EMPTY_RECIPIENTS;
    const entry = directory.find((item) => item.id === replyTarget.recipientId);
    if (!entry || entry.id === viewer.id || entry.isConsumer) return EMPTY_RECIPIENTS;
    return {
      entries: [entry],
      ids: [entry.id],
      count: 1,
      groupLabel: '',
      labels: [entry.displayName],
      replyLocked: true,
    };
  }

  let entries = [];
  let groupLabel = '';

  if (draft.mode === 'group' && draft.groupId) {
    const group = buildGroups(directory, viewer).find((item) => item.id === draft.groupId);
    if (group) {
      const allowed = new Set(group.allowedIds);
      entries = directory.filter((entry) => allowed.has(entry.id));
      groupLabel = group.displayLabel;
    }
  } else {
    const selected = new Set(draft.selectedIds || []);
    entries = directory.filter((entry) => selected.has(entry.id) && canMessage(viewer, entry));
  }

  entries.sort((a, b) => a.displayName.localeCompare(b.displayName));

  return {
    entries,
    ids: entries.map((entry) => entry.id),
    count: entries.length,
    groupLabel,
    labels: entries.map((entry) => entry.displayName),
    replyLocked: false,
  };
};

/** Returns the directory entry that a reply from `viewer` should go to, or null. */
export const findReplyRecipient = (viewer, accounts = [], notification = {}) => {
  if (!viewer || !notification) return null;
  const directory = buildDirectory(accounts);
  const sender = directory.find((entry) => entry.id === notification.senderId);
  if (!sender || sender.id === viewer.id) return null;
  if (isConsumerUser(viewer)) return sender.isConsumer ? null : sender;
  return canMessage(viewer, sender) ? sender : null;
};

// --- Seed inbox -------------------------------------------------------------

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const pickSeedSender = (userId, preferredId, fallback = 'USR-001') => {
  if (userId !== preferredId) return preferredId;
  return fallback !== userId ? fallback : 'USR-002';
};

export const buildSeedNotifications = (user, now = Date.now()) => {
  if (!user) return [];
  const meta = getRoleMeta(user.role);
  const timestamp = (offset) => new Date(now - offset).toISOString();
  const firstName = cleanAccountName(user.fullName).split(' ')[0] || 'there';

  const base = {
    seed: true,
    userId: user.id,
    read: false,
    senderId: 'SYSTEM',
    senderName: 'Smart Utility Management System',
    senderRole: 'system',
  };

  const items = [
    {
      ...base,
      title: `Welcome, ${firstName}`,
      message: `${meta.label} workspace is ready. ${WELCOME_PHRASE}`,
      type: 'info',
      priority: 'information',
      department: 'Grid/Technical',
      createdAt: timestamp(30 * 1000),
    },
    {
      ...base,
      title: 'Demo session active',
      message:
        'Records are stored locally in this browser. Password changes and profile edits persist across reloads.',
      type: 'info',
      priority: 'information',
      department: 'Grid/Technical',
      createdAt: timestamp(5 * MINUTE),
    },
    {
      ...base,
      senderId: pickSeedSender(user.id, 'USR-002'),
      senderName: 'Grid Control Desk',
      title: 'Transformer overload warning — North Grid',
      message:
        'Feeder 3 load crossed 95% of its rated capacity. Avoid switching heavy loads until the load is balanced. This alert stays pinned until you acknowledge it.',
      type: 'error',
      priority: 'emergency',
      department: 'Grid/Technical',
      createdAt: timestamp(12 * MINUTE),
    },
    {
      ...base,
      senderId: pickSeedSender(user.id, 'USR-001', 'USR-004'),
      senderName: 'Billing Desk',
      title: 'Payment reminder for November bill',
      message:
        'Your November electricity bill is due in 5 days. Please pay through the Consumer portal to avoid late payment charges.',
      type: 'warning',
      priority: 'important',
      department: 'Billing',
      createdAt: timestamp(2 * HOUR),
    },
    {
      ...base,
      senderId: pickSeedSender(user.id, 'USR-004'),
      senderName: 'Field Operations Desk',
      title: 'Crew dispatched to Sector 7',
      message:
        'A maintenance crew has been dispatched to Sector 7 to inspect the low-voltage complaint reported this morning.',
      type: 'info',
      priority: 'information',
      department: 'Field Operations',
      createdAt: timestamp(4 * HOUR),
    },
    {
      ...base,
      senderId: pickSeedSender(user.id, 'USR-005'),
      senderName: 'Grievance Desk',
      title: 'Complaint TKT-0007 awaiting confirmation',
      message:
        'The field worker marked complaint TKT-0007 as resolved. Please confirm the resolution so the ticket can be closed.',
      type: 'warning',
      priority: 'important',
      department: 'Grievance',
      createdAt: timestamp(1 * DAY),
    },
    {
      ...base,
      senderId: pickSeedSender(user.id, 'USR-002'),
      senderName: 'Metering Cell',
      title: 'Smart meter firmware update completed',
      message:
        'The overnight firmware update for smart meters in your area completed successfully. No action is needed.',
      type: 'info',
      priority: 'information',
      department: 'Metering',
      createdAt: timestamp(2 * DAY),
    },
  ];

  return items.map((item) => normalizeNotification({ ...item, id: makeId('NTF') }));
};

// --- Inbox mutations --------------------------------------------------------

export const markNotificationRead = (items = [], id, userId) => {
  const readAt = new Date().toISOString();
  return items.map((item) =>
    item.id === id && (item.userId === userId || item.userId === 'all') && !item.read
      ? { ...item, read: true, readAt }
      : item
  );
};

export const markAllReadForUser = (items = [], userId) => {
  const readAt = new Date().toISOString();
  return items.map((item) =>
    (item.userId === userId || item.userId === 'all') && !item.read ? { ...item, read: true, readAt } : item
  );
};

export const deleteNotificationForUser = (items = [], id, userId) => {
  const target = items.find((item) => item.id === id && (item.userId === userId || item.userId === 'all'));
  if (!target) return { items, deleted: false, blocked: false };
  if (isPinnedEmergency(target)) return { items, deleted: false, blocked: true };
  return { items: items.filter((item) => item.id !== id), deleted: true, blocked: false };
};

export const clearReadNotifications = (items = [], userId) =>
  items.filter(
    (item) =>
      !(
        item.read &&
        (item.userId === userId || item.userId === 'all') &&
        !isPinnedEmergency(item)
      )
  );

export const applyReadTracking = (messages = [], messageIds = [], userId) => {
  const pending = new Set(messageIds.filter(Boolean));
  if (!pending.size) return messages;
  return messages.map((message) =>
    pending.has(message.id) && !message.readBy.includes(userId)
      ? { ...message, readBy: [...message.readBy, userId] }
      : message
  );
};

// --- Sending ----------------------------------------------------------------

export const sendCommunication = ({
  sender,
  accounts = [],
  recipientIds = [],
  groupLabel = '',
  subject,
  body,
  priority = 'information',
  templateId = null,
  isReply = false,
  replyToUserId = null,
  replyToNotificationId = null,
}) => {
  if (!sender?.id) throw new Error('Sign in to send messages.');

  const cleanSubject = String(subject || '').trim();
  const cleanBody = String(body || '').trim();
  if (!cleanSubject) throw new Error('Enter a subject.');
  if (!cleanBody) throw new Error('Write a message.');

  const cleanPriority = PRIORITIES[priority] ? priority : 'information';
  const ids = [...new Set((recipientIds || []).filter(Boolean))];
  if (!ids.length) throw new Error('Select at least one recipient.');

  const directory = buildDirectory(accounts);
  const senderEntry = directory.find((entry) => entry.id === sender.id) || toDirectoryEntry(sender);
  const recipients = ids.map((id) => directory.find((entry) => entry.id === id)).filter(Boolean);
  if (recipients.length !== ids.length) {
    throw new Error('One or more recipients could not be found.');
  }

  if (isConsumerUser(sender)) {
    if (!isReply || ids.length !== 1 || ids[0] !== replyToUserId) {
      throw new Error('Consumers can only receive messages and reply.');
    }
    const original = directory.find((entry) => entry.id === replyToUserId);
    if (!original || original.isConsumer) {
      throw new Error('Replies can only be sent to the original sender.');
    }
  } else {
    const invalid = recipients.find((recipient) => !canMessage(sender, recipient));
    if (invalid) {
      throw new Error('You can only message your own department or team, and Authority.');
    }
  }

  const now = new Date().toISOString();
  const messageId = makeId('MSG');
  const senderName = senderEntry.displayName;
  const senderDepartment = sender.department || senderEntry.department;
  const recipientLabels = recipients.map((recipient) => ({
    id: recipient.id,
    label: recipient.displayName,
    role: recipient.role,
  }));

  const message = normalizeMessage({
    id: messageId,
    subject: cleanSubject,
    body: cleanBody,
    priority: cleanPriority,
    senderId: sender.id,
    senderName,
    senderRole: sender.role,
    senderDepartment,
    recipientIds: ids,
    recipientLabels,
    groupLabel: groupLabel || '',
    templateId: templateId || null,
    isReply: Boolean(isReply),
    replyToNotificationId: replyToNotificationId || null,
    readBy: [],
    createdAt: now,
  });

  // Each recipient gets an isolated inbox entry with sender metadata only —
  // never the recipient list or other recipients' details.
  const notifications = recipients.map((recipient) =>
    normalizeNotification({
      id: makeId('NTF'),
      userId: recipient.id,
      messageId,
      title: cleanSubject,
      message: cleanBody,
      type: priorityToType(cleanPriority),
      priority: cleanPriority,
      department: senderDepartment,
      senderId: sender.id,
      senderName,
      senderRole: sender.role,
      read: false,
      createdAt: now,
    })
  );

  return {
    message,
    notifications,
    recipientCount: ids.length,
    recipientLabels,
  };
};

export const sentMessagesForUser = (messages = [], userId) => {
  if (!userId) return [];
  return messages
    .filter((message) => message.senderId === userId)
    .map((message) => {
      const recipientSet = new Set(message.recipientIds);
      const readCount = message.readBy.filter((id) => recipientSet.has(id)).length;
      return {
        ...message,
        recipientCount: message.recipientIds.length,
        readCount,
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

export const resetCommunicationDemoData = () => {
  const storage = resolveStorage();
  try {
    storage?.removeItem(COMM_KEYS.messages);
    storage?.removeItem(COMM_KEYS.seededUsers);
  } catch {
    // ignore
  }
};

export default {
  COMM_KEYS,
  COMM_DEPARTMENTS,
  PRIORITIES,
  PRIORITY_ORDER,
  NOTIFICATION_CATEGORIES,
  MESSAGE_TEMPLATES,
  buildDirectory,
  buildGroups,
  buildSeedNotifications,
  canMessage,
  dedupeNotifications,
  findReplyRecipient,
  getDirectoryAccounts,
  importLegacyConsumerNotifications,
  normalizeLegacyConsumerNotifications,
  readStoredMessages,
  readStoredNotifications,
  resolveRecipients,
  sendCommunication,
  sentMessagesForUser,
  writeStoredMessages,
  writeStoredNotifications,
};
