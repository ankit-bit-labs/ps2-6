import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuthContext } from './AuthContext.jsx';
import { ToastViewport } from '../components/common/Notification.jsx';
import authService from '../services/authService.js';
import {
  COMM_KEYS,
  CONSUMER_PORTAL_SOURCE,
  MAX_INBOX_ITEMS,
  MAX_STORED_MESSAGES,
  MAX_STORED_NOTIFICATIONS,
  applyReadTracking,
  buildSeedNotifications,
  clearReadNotifications,
  defaultPriorityForType,
  dedupeNotifications,
  deleteNotificationForUser,
  importLegacyConsumerNotifications,
  makeId,
  markAllReadForUser,
  markNotificationRead,
  normalizeNotification,
  priorityToType,
  readSeededUsers,
  readStoredMessages,
  readStoredNotifications,
  sendCommunication,
  sentMessagesForUser,
  sortInbox,
  writeSeededUsers,
  writeStoredMessages,
  writeStoredNotifications,
} from '../services/communicationService.js';

export const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user } = useAuthContext();
  // Migrate legacy consumer portal notifications into the one unified store
  // before the first read, so both old pages share one inbox and unread count.
  const [all, setAll] = useState(() => {
    const { items } = importLegacyConsumerNotifications();
    return dedupeNotifications(items);
  });
  const [messages, setMessages] = useState(() => readStoredMessages());
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  useEffect(() => {
    writeStoredNotifications(all);
  }, [all]);

  useEffect(() => {
    writeStoredMessages(messages);
  }, [messages]);

  // Keep tabs in sync: signing in as another demo user in a second tab shows
  // messages sent from the first tab without a reload.
  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === COMM_KEYS.notifications) setAll(readStoredNotifications());
      else if (event.key === COMM_KEYS.messages) setMessages(readStoredMessages());
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Seed a short welcome + department inbox for each account the first time it opens.
  // A per-account marker keeps seeds from re-appearing after the user clears the inbox.
  useEffect(() => {
    if (!user) return;
    const seeded = readSeededUsers();
    if (seeded.includes(user.id)) return;
    writeSeededUsers([...seeded, user.id]);
    setAll((prev) => {
      // Accounts from an older build already own system notifications (welcome /
      // demo alerts). Messages delivered by another user are not a seed, so an
      // inbox that only contains a newly received message still gets its seeds.
      // Migrated consumer-portal items are also ignored here: they never
      // counted as this account's unified seed.
      const hasOwnSeed = prev.some(
        (item) =>
          item.userId === user.id &&
          item.senderId === 'SYSTEM' &&
          item.source !== CONSUMER_PORTAL_SOURCE
      );
      if (hasOwnSeed) return prev;
      return dedupeNotifications(
        [...buildSeedNotifications(user), ...prev].slice(0, MAX_STORED_NOTIFICATIONS)
      );
    });
  }, [user]);

  const notifications = useMemo(() => {
    if (!user) return [];
    return sortInbox(all.filter((item) => item.userId === user.id || item.userId === 'all')).slice(
      0,
      MAX_INBOX_ITEMS
    );
  }, [all, user]);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.read).length,
    [notifications]
  );

  const sentMessages = useMemo(() => sentMessagesForUser(messages, user?.id), [messages, user?.id]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (message, type = 'success', options = {}) => {
      const id = makeId('TST');
      const entry = {
        id,
        message: typeof message === 'string' ? message : options.title,
        title: options.title || '',
        type,
      };
      setToasts((prev) => [...prev.slice(-3), entry]);
      const timer = setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
        timersRef.current.delete(id);
      }, options.duration || 3800);
      timersRef.current.set(id, timer);
      return id;
    },
    []
  );

  useEffect(
    () => () => {
      timersRef.current.forEach((timer) => clearTimeout(timer));
      timersRef.current.clear();
    },
    []
  );

  const addNotification = useCallback((payload) => {
    const priority = payload.priority || defaultPriorityForType(payload.type);
    const entry = normalizeNotification({
      id: makeId('NTF'),
      userId: payload.userId || 'all',
      title: payload.title || 'Notification',
      message: payload.message || '',
      type: payload.type || priorityToType(priority),
      priority,
      category: payload.category,
      department: payload.department || (payload.type === 'success' ? 'Billing' : 'Grid/Technical'),
      senderId: payload.senderId || 'SYSTEM',
      senderName: payload.senderName || 'Smart Utility Management System',
      senderRole: payload.senderRole || '',
      link: payload.link || '',
      read: false,
      createdAt: new Date().toISOString(),
    });
    setAll((prev) => dedupeNotifications([entry, ...prev]).slice(0, MAX_STORED_NOTIFICATIONS));
  }, []);

  const markRead = useCallback(
    (id) => {
      if (!user) return;
      const target = all.find(
        (item) => item.id === id && (item.userId === user.id || item.userId === 'all')
      );
      if (!target) return;
      setAll((prev) => markNotificationRead(prev, id, user.id));
      if (target.messageId) {
        setMessages((prev) => applyReadTracking(prev, [target.messageId], user.id));
      }
    },
    [all, user]
  );

  const markAllRead = useCallback(() => {
    if (!user) return;
    const messageIds = all
      .filter(
        (item) => (item.userId === user.id || item.userId === 'all') && !item.read && item.messageId
      )
      .map((item) => item.messageId);
    setAll((prev) => markAllReadForUser(prev, user.id));
    if (messageIds.length) {
      setMessages((prev) => applyReadTracking(prev, messageIds, user.id));
    }
  }, [all, user]);

  const deleteNotification = useCallback(
    (id) => {
      if (!user) return false;
      const result = deleteNotificationForUser(all, id, user.id);
      if (!result.deleted) return false;
      setAll(result.items);
      return true;
    },
    [all, user]
  );

  const clearRead = useCallback(() => {
    if (!user) return;
    setAll((prev) => clearReadNotifications(prev, user.id));
  }, [user]);

  /**
   * Demo delivery: stores the sent message (for the Sent tab and read
   * receipts) and creates one isolated Inbox notification per recipient.
   */
  const sendMessage = useCallback(
    (payload) => {
      if (!user) throw new Error('Sign in to send messages.');
      const result = sendCommunication({
        sender: user,
        accounts: authService.getAccounts(),
        ...payload,
      });
      setMessages((prev) => [result.message, ...prev].slice(0, MAX_STORED_MESSAGES));
      setAll((prev) =>
        dedupeNotifications([...result.notifications, ...prev]).slice(0, MAX_STORED_NOTIFICATIONS)
      );
      return result;
    },
    [user]
  );

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      sentMessages,
      toasts,
      addNotification,
      sendMessage,
      markRead,
      markAllRead,
      deleteNotification,
      clearRead,
      toast,
      dismissToast,
    }),
    [
      notifications,
      unreadCount,
      sentMessages,
      toasts,
      addNotification,
      sendMessage,
      markRead,
      markAllRead,
      deleteNotification,
      clearRead,
      toast,
      dismissToast,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
      <ToastViewport />
    </NotificationContext.Provider>
  );
}

export const useNotificationContext = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotificationContext must be used inside NotificationProvider.');
  return context;
};
