import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuthContext } from './AuthContext.jsx';
import { ToastViewport } from '../components/common/Notification.jsx';
import { getRoleMeta } from '../utils/constants.js';

export const NotificationContext = createContext(null);

const STORAGE_KEY = 'pm_unified_notifications_v1';
const MAX_NOTIFICATIONS = 60;

const readStored = () => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const makeId = (prefix = 'NTF') =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const welcomeFor = (user) => {
  const meta = getRoleMeta(user.role);
  const now = Date.now();
  return [
    {
      id: makeId(),
      userId: user.id,
      title: `Welcome, ${user.fullName.split(' ')[0]}`,
      message: `${meta.label} workspace is ready. Use the sidebar to open your assigned dashboards.`,
      type: 'success',
      read: false,
      createdAt: new Date(now - 30 * 1000).toISOString(),
    },
    {
      id: makeId(),
      userId: user.id,
      title: 'Demo session active',
      message:
        'Records are stored locally in this browser. Password changes and profile edits persist across reloads.',
      type: 'info',
      read: false,
      createdAt: new Date(now - 5 * 60 * 1000).toISOString(),
    },
  ];
};

export function NotificationProvider({ children }) {
  const { user } = useAuthContext();
  const [all, setAll] = useState(readStored);
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all.slice(0, 200)));
    } catch {
      // ignore storage quota errors
    }
  }, [all]);

  // Seed a short welcome inbox for each account the first time it opens.
  useEffect(() => {
    if (!user) return;
    setAll((prev) => {
      const hasAny = prev.some((item) => item.userId === user.id);
      if (hasAny) return prev;
      return [...welcomeFor(user), ...prev].slice(0, 200);
    });
  }, [user]);

  const notifications = useMemo(() => {
    if (!user) return [];
    return all
      .filter((item) => item.userId === user.id || item.userId === 'all')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, MAX_NOTIFICATIONS);
  }, [all, user]);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.read).length,
    [notifications]
  );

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
    setAll((prev) => {
      const entry = {
        id: makeId(),
        userId: payload.userId || 'all',
        title: payload.title || 'Notification',
        message: payload.message || '',
        type: payload.type || 'info',
        link: payload.link || '',
        read: false,
        createdAt: new Date().toISOString(),
      };
      return [entry, ...prev].slice(0, 200);
    });
  }, []);

  const markRead = useCallback((id) => {
    setAll((prev) => prev.map((item) => (item.id === id ? { ...item, read: true } : item)));
  }, []);

  const markAllRead = useCallback(() => {
    if (!user) return;
    setAll((prev) =>
      prev.map((item) => (item.userId === user.id || item.userId === 'all' ? { ...item, read: true } : item))
    );
  }, [user]);

  const deleteNotification = useCallback((id) => {
    setAll((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearRead = useCallback(() => {
    if (!user) return;
    setAll((prev) =>
      prev.filter((item) => !(item.read && (item.userId === user.id || item.userId === 'all')))
    );
  }, [user]);

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      toasts,
      addNotification,
      markRead,
      markAllRead,
      deleteNotification,
      clearRead,
      toast,
      dismissToast,
    }),
    [notifications, unreadCount, toasts, addNotification, markRead, markAllRead, deleteNotification, clearRead, toast, dismissToast]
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
