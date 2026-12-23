import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { getTheme, onThemeChange, toggleTheme } from '../../services/theme.js';

/** Sun/moon theme toggle. Keyboard accessible, aria-labelled. */
export default function ThemeToggle({ userId = null, className = '' }) {
  const [theme, setThemeState] = useState(getTheme);
  useEffect(() => onThemeChange(() => setThemeState(getTheme())), []);
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      className={`ui-theme-toggle ${className}`.trim()}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      onClick={() => toggleTheme(userId)}
    >
      {theme === 'dark' ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
    </button>
  );
}
