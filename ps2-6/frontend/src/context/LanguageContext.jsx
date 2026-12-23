import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from '../services/consumerTranslations.js';
import { apiAdapter } from '../services/consumerApiAdapter.js';

const LanguageContext = createContext(null);

// Same portal store the consumer adapter persists `language` in.
const STORAGE_KEY = 'pm_portal_v2_store';
const DEFAULT_LANGUAGE = 'en';

const normalizeLanguage = (code) =>
  SUPPORTED_LANGUAGES.some((lang) => lang.code === code) ? code : DEFAULT_LANGUAGE;

const readStoredLanguage = () => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LANGUAGE;
    const parsed = JSON.parse(raw);
    return normalizeLanguage(parsed?.language);
  } catch {
    return DEFAULT_LANGUAGE;
  }
};

/**
 * Shared language preference for every role. Hydrates from the existing
 * consumer portal store, applies document.documentElement.lang, and persists
 * changes through the existing apiAdapter.saveLanguagePreference.
 */
export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(readStoredLanguage);
  const languageRef = useRef(language);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((code) => {
    const next = normalizeLanguage(code);
    if (next === languageRef.current) return next;
    languageRef.current = next;
    setLanguageState(next);
    Promise.resolve(apiAdapter.saveLanguagePreference(next)).catch(() => {});
    return next;
  }, []);

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      t: TRANSLATIONS[language] || TRANSLATIONS.en,
    }),
    [language, setLanguage]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguageContext() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguageContext must be used within LanguageProvider');
  return context;
}
