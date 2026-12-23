import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Globe } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage.js';
import { SUPPORTED_LANGUAGES } from '../../services/consumerTranslations.js';

const optionLabel = (lang) =>
  lang.code === 'en' ? lang.nativeName : `${lang.nativeName} (${lang.englishName})`;

/** Globe language switcher. Keyboard accessible, aria-labelled, applies immediately. */
export default function LanguageSwitcher({ className = '' }) {
  const { language, setLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const itemRefs = useRef([]);

  const closeMenu = useCallback((focusTrigger = false) => {
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const handlePointer = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') closeMenu(true);
    };
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open, closeMenu]);

  const focusItem = (index) => {
    const items = itemRefs.current.filter(Boolean);
    if (!items.length) return;
    const next = (index + items.length) % items.length;
    items[next].focus();
  };

  const handleTriggerKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      const activeIndex = Math.max(
        SUPPORTED_LANGUAGES.findIndex((lang) => lang.code === language),
        0
      );
      window.requestAnimationFrame(() => focusItem(activeIndex));
    }
  };

  const handleMenuKeyDown = (event) => {
    const items = itemRefs.current.filter(Boolean);
    const currentIndex = items.indexOf(document.activeElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu(true);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      focusItem(currentIndex + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      focusItem(currentIndex - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusItem(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusItem(items.length - 1);
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  const current =
    SUPPORTED_LANGUAGES.find((lang) => lang.code === language) || SUPPORTED_LANGUAGES[0];

  return (
    <div className={`ui-lang-switcher ${className}`.trim()} ref={rootRef}>
      <button
        type="button"
        ref={triggerRef}
        className="ui-theme-toggle ui-lang-trigger"
        aria-label="Change language"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="ui-lang-menu"
        title={`Language: ${current.nativeName}`}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleTriggerKeyDown}
      >
        <Globe size={18} aria-hidden />
      </button>

      {open ? (
        <div
          id="ui-lang-menu"
          className="ui-lang-menu"
          role="menu"
          aria-label="Select language"
          onKeyDown={handleMenuKeyDown}
        >
          {SUPPORTED_LANGUAGES.map((lang, index) => {
            const active = lang.code === language;
            return (
              <button
                key={lang.code}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                ref={(node) => {
                  itemRefs.current[index] = node;
                }}
                className={`ui-lang-item${active ? ' is-active' : ''}`}
                onClick={() => {
                  setLanguage(lang.code);
                  closeMenu(true);
                }}
              >
                <span className="ui-lang-item-label">{optionLabel(lang)}</span>
                {active ? <Check size={16} aria-hidden className="ui-lang-check" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
