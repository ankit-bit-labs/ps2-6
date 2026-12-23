// Theme service: dark (default) / light. Persisted per user
// ("pm:theme:<userId>") and globally for the login page ("pm:theme:last").

const LAST_KEY = 'pm:theme:last';
const userKey = (userId) => `pm:theme:${userId}`;
const EVENT = 'pm-theme-changed';

export const getTheme = () =>
  document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';

const apply = (theme) => {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? 'var(--pm-sidebar-text-active)' : 'var(--pm-bg)');
  window.dispatchEvent(new Event(EVENT));
};

export const setTheme = (theme, userId = null) => {
  if (theme !== 'light' && theme !== 'dark') theme = 'dark';
  try {
    localStorage.setItem(LAST_KEY, theme);
    if (userId) localStorage.setItem(userKey(userId), theme);
  } catch {}
  apply(theme);
};

export const toggleTheme = (userId = null) => setTheme(getTheme() === 'dark' ? 'light' : 'dark', userId);

// Called after login: restore that user's saved theme (falls back to last).
export const applyThemeForUser = (userId) => {
  let theme = null;
  try { theme = userId ? localStorage.getItem(userKey(userId)) : null; } catch {}
  if (theme !== 'light' && theme !== 'dark') {
    try { theme = localStorage.getItem(LAST_KEY); } catch {}
  }
  apply(theme === 'light' ? 'light' : 'dark');
};

export const onThemeChange = (fn) => {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
};
