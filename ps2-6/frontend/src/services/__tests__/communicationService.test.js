import { beforeEach, describe, expect, it } from 'vitest';
import {
  COMM_KEYS,
  CONSUMER_PORTAL_SOURCE,
  CONSUMER_PORTAL_STORAGE_KEY,
  LEGACY_WELCOME_PHRASE,
  MESSAGE_TEMPLATES,
  NOTIFICATION_CATEGORIES,
  PRIORITIES,
  WELCOME_PHRASE,
  applyReadTracking,
  buildDirectory,
  buildGroups,
  buildSeedNotifications,
  canMessage,
  clearReadNotifications,
  consumerAlias,
  dedupeNotifications,
  deleteNotificationForUser,
  findReplyRecipient,
  importLegacyConsumerNotifications,
  isPinnedEmergency,
  markAllReadForUser,
  markNotificationRead,
  migrateWelcomeMessage,
  normalizeLegacyConsumerNotifications,
  normalizeNotification,
  priorityFromSeverity,
  readStoredMessages,
  readStoredNotifications,
  resolveRecipients,
  sendCommunication,
  sentMessagesForUser,
  sortInbox,
  writeStoredMessages,
  writeStoredNotifications,
} from '../communicationService.js';
import { ROLES } from '../../utils/constants.js';

const ACCOUNTS = [
  {
    id: 'USR-001',
    fullName: 'A. Pattnaik (Demo)',
    role: ROLES.AUTHORITY,
    department: 'Directorate of Power Operations',
    division: 'Headquarters',
  },
  {
    id: 'USR-002',
    fullName: 'Arjun Deshmukh',
    role: ROLES.ANALYTICS,
    department: 'Grid Analytics & Monitoring Cell',
    division: 'North Metro',
  },
  {
    id: 'USR-003',
    fullName: 'Arjun Kumar Mohanty',
    role: ROLES.CONSUMER,
    employeeId: 'CON-1001',
    department: 'Bhubaneswar Central Division',
    division: 'Bhubaneswar Central Division',
  },
  {
    id: 'USR-004',
    fullName: 'Rajesh Kumar Sharma',
    role: ROLES.FIELD_WORKER,
    employeeId: 'PM-4082',
    department: 'Distribution Operations & Maintenance',
    division: 'North Grid',
  },
  {
    id: 'USR-005',
    fullName: 'Gopal Mishra (Demo)',
    role: ROLES.GRIEVANCE_AGENT,
    employeeId: 'PM-AGT-204',
    department: 'Consumer Grievance Cell',
    division: 'Central Grievance Zone',
  },
];

const byId = (id) => ACCOUNTS.find((account) => account.id === id);
const ADMIN = byId('USR-001');
const ANALYTICS = byId('USR-002');
const CONSUMER = byId('USR-003');
const WORKER = byId('USR-004');
const GRIEVANCE = byId('USR-005');

const createFakeStorage = () => {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
};

beforeEach(() => {
  globalThis.localStorage = createFakeStorage();
});

describe('priorities and welcome copy migration', () => {
  it('defines the three priorities with text labels', () => {
    expect(PRIORITIES.emergency.label).toBe('Emergency');
    expect(PRIORITIES.important.label).toBe('Important');
    expect(PRIORITIES.information.label).toBe('Information');
  });

  it('migrates the legacy welcome phrase and saved notifications', () => {
    expect(migrateWelcomeMessage(`Consumer workspace is ready. ${LEGACY_WELCOME_PHRASE}`)).toBe(
      `Consumer workspace is ready. ${WELCOME_PHRASE}`
    );
    const legacy = normalizeNotification({
      id: 'NTF-1',
      userId: 'USR-001',
      title: 'Welcome',
      message: `workspace is ready. ${LEGACY_WELCOME_PHRASE}`,
      type: 'info',
    });
    expect(legacy.message).toContain(WELCOME_PHRASE);
    expect(legacy.message).not.toContain(LEGACY_WELCOME_PHRASE);
    expect(legacy.priority).toBe('information');
    expect(legacy.read).toBe(false);
  });

  it('derives a priority for legacy notifications without one', () => {
    expect(normalizeNotification({ type: 'error' }).priority).toBe('emergency');
    expect(normalizeNotification({ type: 'warning' }).priority).toBe('important');
    expect(normalizeNotification({ type: 'success' }).priority).toBe('information');
  });
});

describe('unified model and legacy consumer mapping', () => {
  const legacyBill = {
    id: 'NTF-101',
    consumerId: 'CON-1001',
    divisionId: 'DIV-BBSR-01',
    category: 'bills',
    severity: 'urgent',
    title: 'Your electricity bill has been generated',
    message: 'Statement ready for review.',
    timestamp: '2026-12-19T09:15:00',
    read: false,
  };

  it('maps legacy severities onto the unified priorities consistently', () => {
    expect(priorityFromSeverity('urgent')).toBe('emergency');
    expect(priorityFromSeverity('warning')).toBe('important');
    expect(priorityFromSeverity('normal')).toBe('information');
    expect(priorityFromSeverity('info')).toBe('information');

    const mapped = normalizeNotification(legacyBill);
    expect(mapped.priority).toBe('emergency');
    expect(mapped.type).toBe('error');
    expect(mapped.category).toBe('bills');
    expect(mapped.department).toBe('Billing');
    expect(mapped.createdAt).toBe('2026-12-19T09:15:00');
    expect(mapped).not.toHaveProperty('severity');
    expect(mapped).not.toHaveProperty('timestamp');
    expect(mapped).not.toHaveProperty('consumerId');
    expect(mapped).not.toHaveProperty('divisionId');
    expect(isPinnedEmergency(mapped)).toBe(true);

    expect(normalizeNotification({ ...legacyBill, severity: 'warning' }).priority).toBe('important');
    expect(normalizeNotification({ ...legacyBill, severity: 'normal' }).priority).toBe('information');
  });

  it('derives inbox categories for unified notifications without one', () => {
    expect(normalizeNotification({ userId: ADMIN.id, department: 'Billing' }).category).toBe('bills');
    expect(normalizeNotification({ userId: ADMIN.id, department: 'Metering' }).category).toBe('meter');
    expect(normalizeNotification({ userId: ADMIN.id, department: 'Field Operations' }).category).toBe(
      'maintenance'
    );
    expect(
      normalizeNotification({ userId: ADMIN.id, priority: 'important', department: 'Grievance' }).category
    ).toBe('important');
    expect(
      normalizeNotification({ userId: ADMIN.id, priority: 'information', department: 'Grid/Technical' })
        .category
    ).toBe('announcements');
    const categoryIds = NOTIFICATION_CATEGORIES.map((item) => item.id);
    expect(categoryIds).toEqual(['all', 'important', 'bills', 'meter', 'maintenance', 'announcements']);
  });

  it('removes only true duplicates by id or by user, title, message and time', () => {
    const base = {
      userId: CONSUMER.id,
      title: 'Bill ready',
      message: 'Due Dec 30',
      createdAt: '2026-12-19T09:15:00.000Z',
    };
    const items = [
      normalizeNotification({ ...base, id: 'A' }),
      normalizeNotification({ ...base, id: 'B', title: '  BILL ready ', message: 'Due   Dec 30' }),
      normalizeNotification({ ...base, id: 'C', createdAt: '2026-12-20T09:15:00.000Z' }),
      normalizeNotification({ ...base, id: 'D', userId: WORKER.id }),
      normalizeNotification({ ...base, id: 'A', title: 'Different title' }),
      normalizeNotification({ ...base, id: 'E', title: 'Different title' }),
    ];
    expect(dedupeNotifications(items).map((item) => item.id)).toEqual(['A', 'C', 'D', 'E']);
  });
});

describe('legacy consumer notification migration', () => {
  const legacyItems = [
    {
      id: 'NTF-101',
      consumerId: 'CON-1001',
      divisionId: 'DIV-BBSR-01',
      category: 'bills',
      severity: 'urgent',
      title: 'Your electricity bill has been generated',
      message: 'Statement ready for review.',
      timestamp: '2026-12-19T09:15:00',
      read: false,
    },
    {
      id: 'NTF-104',
      consumerId: 'CON-1001',
      divisionId: 'DIV-BBSR-01',
      category: 'meter',
      severity: 'normal',
      title: 'Meter reading updated',
      message: 'Reading recorded.',
      timestamp: '2026-12-16T08:05:00',
      read: true,
    },
  ];

  it('re-keys consumer portal notifications onto the login account', () => {
    const mapped = normalizeLegacyConsumerNotifications(legacyItems, ACCOUNTS);
    expect(mapped).toHaveLength(2);
    expect(mapped.every((item) => item.userId === CONSUMER.id)).toBe(true);
    expect(mapped.every((item) => item.source === CONSUMER_PORTAL_SOURCE)).toBe(true);
    expect(mapped.find((item) => item.id === 'NTF-101').priority).toBe('emergency');
    expect(mapped.find((item) => item.id === 'NTF-101').department).toBe('Billing');
    expect(mapped.find((item) => item.id === 'NTF-104').read).toBe(true);
    expect(mapped.find((item) => item.id === 'NTF-104').category).toBe('meter');
  });

  it('imports once from the legacy portal store, preserves read state and clears the old copy', () => {
    globalThis.localStorage.setItem(
      CONSUMER_PORTAL_STORAGE_KEY,
      JSON.stringify({ activeConsumerId: 'CON-1001', notifications: legacyItems })
    );
    const first = importLegacyConsumerNotifications({ accounts: ACCOUNTS });
    expect(first.imported).toBe(2);
    expect(first.items).toHaveLength(2);
    expect(first.items.filter((item) => !item.read)).toHaveLength(1);

    const portal = JSON.parse(globalThis.localStorage.getItem(CONSUMER_PORTAL_STORAGE_KEY));
    expect(portal.notifications).toEqual([]);
    expect(portal.activeConsumerId).toBe('CON-1001');

    // Even if legacy data reappears, the one-time marker prevents duplicates.
    globalThis.localStorage.setItem(
      CONSUMER_PORTAL_STORAGE_KEY,
      JSON.stringify({ activeConsumerId: 'CON-1001', notifications: legacyItems })
    );
    const second = importLegacyConsumerNotifications({ accounts: ACCOUNTS });
    expect(second.imported).toBe(0);
    expect(second.items).toHaveLength(2);
  });

  it('falls back to the canonical list when no portal store exists yet', () => {
    const first = importLegacyConsumerNotifications({ accounts: ACCOUNTS });
    expect(first.imported).toBe(5);
    expect(first.items).toHaveLength(5);
    expect(first.items.filter((item) => !item.read)).toHaveLength(3);
    expect(first.items.every((item) => item.userId === CONSUMER.id)).toBe(true);
    expect(globalThis.localStorage.getItem(CONSUMER_PORTAL_STORAGE_KEY)).toBe(null);

    const second = importLegacyConsumerNotifications({ accounts: ACCOUNTS });
    expect(second.imported).toBe(0);
    expect(second.items).toHaveLength(5);
  });

  it('does not re-import when the portal store exists but notifications were cleared', () => {
    globalThis.localStorage.setItem(
      CONSUMER_PORTAL_STORAGE_KEY,
      JSON.stringify({ activeConsumerId: 'CON-1001', notifications: [] })
    );
    const result = importLegacyConsumerNotifications({ accounts: ACCOUNTS });
    expect(result.imported).toBe(0);
    expect(result.items).toHaveLength(0);
  });

  it('merges into an existing unified store without duplicating identical notifications', () => {
    globalThis.localStorage.setItem(
      CONSUMER_PORTAL_STORAGE_KEY,
      JSON.stringify({ activeConsumerId: 'CON-1001', notifications: [legacyItems[0]] })
    );
    writeStoredNotifications([
      normalizeNotification({ ...legacyItems[0], userId: CONSUMER.id }),
      ...buildSeedNotifications(CONSUMER, Date.parse('2026-12-23T10:00:00.000Z')),
    ]);
    const result = importLegacyConsumerNotifications({ accounts: ACCOUNTS });
    expect(result.imported).toBe(0);
    expect(result.items.filter((item) => item.id === 'NTF-101')).toHaveLength(1);
    expect(result.items).toHaveLength(8);
  });
});

describe('pinned emergency handling', () => {
  const base = { userId: 'USR-001', createdAt: '2026-12-20T10:00:00.000Z' };
  const emergency = normalizeNotification({
    ...base,
    id: 'E1',
    title: 'Hazard',
    priority: 'emergency',
    createdAt: '2026-12-19T10:00:00.000Z',
  });
  const info = normalizeNotification({ ...base, id: 'I1', title: 'Info', priority: 'information' });
  const important = normalizeNotification({
    ...base,
    id: 'W1',
    title: 'Reminder',
    priority: 'important',
  });

  it('pins unacknowledged emergencies to the top', () => {
    const sorted = sortInbox([info, important, emergency]);
    expect(sorted.map((item) => item.id)).toEqual(['E1', 'I1', 'W1']);
    expect(isPinnedEmergency(emergency)).toBe(true);
  });

  it('blocks deleting an unacknowledged emergency', () => {
    const result = deleteNotificationForUser([emergency, info], 'E1', 'USR-001');
    expect(result.deleted).toBe(false);
    expect(result.blocked).toBe(true);
    expect(result.items).toHaveLength(2);
  });

  it('allows deleting once acknowledged and never clears unread emergencies', () => {
    const items = [emergency, { ...info, read: true }];
    expect(clearReadNotifications(items, 'USR-001').map((item) => item.id)).toEqual(['E1']);
    const acknowledged = markNotificationRead(items, 'E1', 'USR-001');
    expect(isPinnedEmergency(acknowledged[0])).toBe(false);
    const deleted = deleteNotificationForUser(acknowledged, 'E1', 'USR-001');
    expect(deleted.deleted).toBe(true);
    expect(deleted.items.map((item) => item.id)).toEqual(['I1']);
  });

  it('marks all notifications read for the user only', () => {
    const other = normalizeNotification({ ...base, id: 'O1', userId: 'USR-002', title: 'Other' });
    const next = markAllReadForUser([emergency, info, other], 'USR-001');
    expect(next.filter((item) => item.userId === 'USR-001').every((item) => item.read)).toBe(true);
    expect(next.find((item) => item.id === 'O1').read).toBe(false);
  });
});

describe('directory, consumer aliases and sending rules', () => {
  it('shows consumers only by meter alias', () => {
    expect(consumerAlias(CONSUMER)).toBe('Meter 001');
    expect(consumerAlias({ employeeId: 'CON-1042' })).toBe('Meter 042');
    const directory = buildDirectory(ACCOUNTS);
    const consumerEntry = directory.find((entry) => entry.id === 'USR-003');
    expect(consumerEntry.displayName).toBe('Meter 001');
    expect(JSON.stringify(directory).includes('Arjun Kumar Mohanty')).toBe(false);
  });

  it('applies role-based sending rules', () => {
    const directory = buildDirectory(ACCOUNTS);
    const admin = directory.find((entry) => entry.id === ADMIN.id);
    const worker = directory.find((entry) => entry.id === WORKER.id);
    const analytics = directory.find((entry) => entry.id === ANALYTICS.id);
    const consumer = directory.find((entry) => entry.id === CONSUMER.id);
    const grievance = directory.find((entry) => entry.id === GRIEVANCE.id);

    // Authority can message anyone except themselves, including consumers.
    expect(directory.filter((entry) => canMessage(admin, entry)).length).toBe(directory.length - 1);
    // Staff can message Authority and their own department / role team only.
    expect(canMessage(worker, admin)).toBe(true);
    expect(canMessage(worker, worker)).toBe(false);
    expect(canMessage(worker, analytics)).toBe(false);
    expect(canMessage(worker, consumer)).toBe(false);
    expect(canMessage(analytics, admin)).toBe(true);
    expect(canMessage(analytics, worker)).toBe(false);
    expect(canMessage(grievance, worker)).toBe(false);
    // Consumers can never initiate messages.
    directory.forEach((entry) => {
      expect(canMessage(consumer, entry)).toBe(false);
    });
  });

  it('limits groups to allowed recipients for staff', () => {
    const directory = buildDirectory(ACCOUNTS);
    const worker = directory.find((entry) => entry.id === WORKER.id);
    const groups = buildGroups(directory, worker).filter((group) => group.count > 0);
    const allowedIds = groups.flatMap((group) => group.allowedIds);
    expect(allowedIds).toContain(ADMIN.id);
    expect(allowedIds).not.toContain(CONSUMER.id);
    expect(allowedIds).not.toContain(ANALYTICS.id);
    expect(groups.some((group) => group.type === 'role')).toBe(true);
    expect(groups.some((group) => group.type === 'department')).toBe(true);
    expect(groups.some((group) => group.type === 'division')).toBe(true);
  });
});

describe('recipient resolution', () => {
  it('resolves selected people and groups', () => {
    const people = resolveRecipients({
      viewer: ADMIN,
      accounts: ACCOUNTS,
      draft: { mode: 'people', selectedIds: ['USR-003', 'USR-004'] },
    });
    expect(people.count).toBe(2);
    expect(people.labels).toEqual(['Meter 001', 'Rajesh Kumar Sharma']);

    const group = resolveRecipients({
      viewer: ADMIN,
      accounts: ACCOUNTS,
      draft: { mode: 'group', groupId: 'role:field_worker' },
    });
    expect(group.count).toBe(1);
    expect(group.groupLabel).toBe('Role · Field Worker');
    expect(group.labels).toEqual(['Rajesh Kumar Sharma']);
  });

  it('ignores selected people the viewer is not allowed to message', () => {
    const info = resolveRecipients({
      viewer: WORKER,
      accounts: ACCOUNTS,
      draft: { mode: 'people', selectedIds: ['USR-001', 'USR-002', 'USR-003', 'USR-005'] },
    });
    expect(info.ids).toEqual([ADMIN.id]);
  });

  it('locks consumer replies to the original sender', () => {
    const notification = {
      id: 'NTF-9',
      title: 'Payment reminder',
      senderId: ADMIN.id,
      senderName: 'A. Pattnaik',
    };
    const target = findReplyRecipient(CONSUMER, ACCOUNTS, notification);
    expect(target.id).toBe(ADMIN.id);
    const info = resolveRecipients({
      viewer: CONSUMER,
      accounts: ACCOUNTS,
      replyTarget: { recipientId: target.id },
    });
    expect(info.replyLocked).toBe(true);
    expect(info.ids).toEqual([ADMIN.id]);
    // Consumers cannot start a message without a reply target.
    expect(resolveRecipients({ viewer: CONSUMER, accounts: ACCOUNTS }).count).toBe(0);
  });
});

describe('sending, delivery isolation and read receipts', () => {
  it('delivers an isolated inbox entry per recipient with no other recipients exposed', () => {
    const result = sendCommunication({
      sender: ADMIN,
      accounts: ACCOUNTS,
      recipientIds: ['USR-003', 'USR-004', 'USR-005'],
      subject: 'Planned outage',
      body: 'Power will be off from 10:00 to 12:00.',
      priority: 'important',
      groupLabel: 'Department · Test',
    });

    expect(result.recipientCount).toBe(3);
    expect(result.notifications).toHaveLength(3);
    expect(result.message.recipientLabels.map((item) => item.label)).toEqual([
      'Meter 001',
      'Rajesh Kumar Sharma',
      'Gopal Mishra',
    ]);

    result.notifications.forEach((notification) => {
      expect(notification.senderId).toBe(ADMIN.id);
      expect(notification.senderName).toBe('A. Pattnaik');
      expect(notification.priority).toBe('important');
      expect(notification.department).toBe('Directorate of Power Operations');
      const serialized = JSON.stringify(notification);
      result.notifications
        .filter((other) => other.userId !== notification.userId)
        .forEach((other) => expect(serialized).not.toContain(other.userId));
      expect(serialized).not.toContain('Gopal Mishra');
      expect(serialized).not.toContain('Rajesh Kumar Sharma');
      expect(serialized).not.toContain('Arjun Kumar Mohanty');
      expect(serialized).not.toContain('Meter 001');
      expect(serialized).not.toContain('recipientIds');
    });

    const consumerNotification = result.notifications.find((item) => item.userId === CONSUMER.id);
    expect(consumerNotification).toBeTruthy();
    expect(consumerNotification.messageId).toBe(result.message.id);
  });

  it('rejects invalid sends from staff and consumers', () => {
    expect(() =>
      sendCommunication({
        sender: WORKER,
        accounts: ACCOUNTS,
        recipientIds: [ANALYTICS.id],
        subject: 'Hi',
        body: 'Hello',
        priority: 'information',
      })
    ).toThrow(/own department or team, and Authority/);

    expect(() =>
      sendCommunication({
        sender: CONSUMER,
        accounts: ACCOUNTS,
        recipientIds: [ADMIN.id],
        subject: 'Hi',
        body: 'Hello',
        priority: 'information',
      })
    ).toThrow(/Consumers can only receive messages and reply/);

    expect(() =>
      sendCommunication({
        sender: ADMIN,
        accounts: ACCOUNTS,
        recipientIds: [],
        subject: 'Hi',
        body: 'Hello',
        priority: 'information',
      })
    ).toThrow(/at least one recipient/);
  });

  it('lets consumers reply only to the original sender and shows the alias to the recipient', () => {
    const reply = sendCommunication({
      sender: CONSUMER,
      accounts: ACCOUNTS,
      recipientIds: [ADMIN.id],
      subject: 'Re: Payment reminder',
      body: 'I will pay tomorrow.',
      priority: 'information',
      isReply: true,
      replyToUserId: ADMIN.id,
      replyToNotificationId: 'NTF-1',
    });
    expect(reply.notifications).toHaveLength(1);
    expect(reply.notifications[0].userId).toBe(ADMIN.id);
    expect(reply.notifications[0].senderId).toBe(CONSUMER.id);
    expect(reply.notifications[0].senderName).toBe('Meter 001');
    expect(reply.message.isReply).toBe(true);

    expect(() =>
      sendCommunication({
        sender: CONSUMER,
        accounts: ACCOUNTS,
        recipientIds: [ANALYTICS.id],
        subject: 'Re: Something',
        body: 'Hello',
        priority: 'information',
        isReply: true,
        replyToUserId: ADMIN.id,
      })
    ).toThrow(/Consumers can only receive messages and reply/);
  });

  it('tracks read receipts per recipient for the Sent tab', () => {
    const result = sendCommunication({
      sender: ADMIN,
      accounts: ACCOUNTS,
      recipientIds: ['USR-003', 'USR-004', 'USR-005'],
      subject: 'Read receipt test',
      body: 'Please acknowledge.',
      priority: 'information',
    });

    let messages = [result.message];
    let sent = sentMessagesForUser(messages, ADMIN.id);
    expect(sent[0].recipientCount).toBe(3);
    expect(sent[0].readCount).toBe(0);

    // The consumer acknowledges the notification in their Inbox.
    const consumerNotification = result.notifications.find((item) => item.userId === CONSUMER.id);
    messages = applyReadTracking(messages, [consumerNotification.messageId], CONSUMER.id);
    sent = sentMessagesForUser(messages, ADMIN.id);
    expect(sent[0].readCount).toBe(1);
    expect(sent[0].readCount).toBeLessThan(sent[0].recipientCount);

    // Another recipient acknowledges too; duplicate reads from the same user do not double count.
    const workerNotification = result.notifications.find((item) => item.userId === WORKER.id);
    messages = applyReadTracking(
      messages,
      [workerNotification.messageId, consumerNotification.messageId],
      WORKER.id
    );
    messages = applyReadTracking(messages, [workerNotification.messageId], WORKER.id);
    sent = sentMessagesForUser(messages, ADMIN.id);
    expect(sent[0].readCount).toBe(2);
    expect(sentMessagesForUser(messages, WORKER.id)).toHaveLength(0);
  });
});

describe('seed inbox and persistence', () => {
  it('seeds a welcome notification with the updated copy plus all five departments', () => {
    const seeds = buildSeedNotifications(ADMIN, Date.parse('2026-12-23T10:00:00.000Z'));
    const welcome = seeds.find((item) => item.title.startsWith('Welcome'));
    expect(welcome.message).toContain(WELCOME_PHRASE);
    expect(welcome.message).not.toContain(LEGACY_WELCOME_PHRASE);
    const departments = new Set(seeds.map((item) => item.department));
    ['Billing', 'Field Operations', 'Grievance', 'Grid/Technical', 'Metering'].forEach((dept) => {
      expect(departments.has(dept)).toBe(true);
    });
    expect(seeds.some((item) => isPinnedEmergency(item))).toBe(true);
    expect(seeds.every((item) => item.userId === ADMIN.id && !item.read)).toBe(true);
  });

  it('persists notifications and messages through localStorage', () => {
    const seeds = buildSeedNotifications(CONSUMER);
    writeStoredNotifications(seeds);
    const storedNotifications = readStoredNotifications();
    expect(storedNotifications).toHaveLength(seeds.length);
    expect(JSON.parse(globalThis.localStorage.getItem(COMM_KEYS.notifications))).toHaveLength(
      seeds.length
    );

    const result = sendCommunication({
      sender: ADMIN,
      accounts: ACCOUNTS,
      recipientIds: [CONSUMER.id],
      subject: 'Persisted message',
      body: 'Still here after reload.',
      priority: 'emergency',
    });
    writeStoredMessages([result.message]);
    const storedMessages = readStoredMessages();
    expect(storedMessages).toHaveLength(1);
    expect(storedMessages[0].subject).toBe('Persisted message');
    expect(storedMessages[0].readBy).toEqual([]);
  });

  it('ships the four required templates', () => {
    expect(MESSAGE_TEMPLATES.map((item) => item.id)).toEqual([
      'planned-outage',
      'payment-reminder',
      'safety-warning',
      'task-assignment',
    ]);
    expect(MESSAGE_TEMPLATES.find((item) => item.id === 'safety-warning').priority).toBe('emergency');
  });
});
