import { useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { getIcon } from '../../utils/iconMap.js';

/**
 * Shell search used in the top navigation bar. Results are supplied by the
 * caller as [{ id, label, subtitle, group, icon, path }]. Selecting a result
 * invokes onSelect(result).
 */
export default function SearchBar({
  value,
  onChange,
  onSelect,
  results = [],
  placeholder = 'Search dashboards, pages and actions…',
  onClear,
  className = '',
  id = 'pm-global-search',
}) {
  const [focused, setFocused] = useState(false);
  const blurTimer = useRef(null);

  const handleFocus = () => {
    if (blurTimer.current) clearTimeout(blurTimer.current);
    setFocused(true);
  };

  const handleBlur = () => {
    blurTimer.current = setTimeout(() => setFocused(false), 140);
  };

  const showResults = focused && Boolean(String(value || '').trim());

  const clear = () => {
    if (onClear) onClear();
    else onChange?.('');
  };

  return (
    <div className={`pm-searchbar ${className}`.trim()}>
      <Search size={16} className="pm-searchbar-icon" aria-hidden="true" />
      <input
        id={id}
        type="search"
        role="combobox"
        aria-expanded={showResults}
        aria-controls={`${id}-results`}
        aria-autocomplete="list"
        autoComplete="off"
        className="pm-searchbar-input"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.currentTarget.blur();
            setFocused(false);
          }
        }}
      />
      {value ? (
        <button
          type="button"
          className="pm-searchbar-clear"
          aria-label="Clear search"
          onMouseDown={(event) => event.preventDefault()}
          onClick={clear}
        >
          <X size={14} />
        </button>
      ) : null}

      {showResults ? (
        <div className="pm-searchbar-results" id={`${id}-results`} role="listbox">
          {results.length ? (
            results.map((result) => {
              const Icon = result.iconComponent || getIcon(result.icon);
              return (
                <button
                  key={result.id || `${result.path}-${result.label}`}
                  type="button"
                  role="option"
                  aria-selected="false"
                  className="pm-searchbar-result"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    onSelect?.(result);
                    setFocused(false);
                  }}
                >
                  <span className="pm-searchbar-result-icon">
                    <Icon size={15} />
                  </span>
                  <span className="pm-searchbar-result-copy">
                    <strong>{result.label}</strong>
                    {result.subtitle ? <small>{result.subtitle}</small> : null}
                  </span>
                  {result.group ? <span className="pm-searchbar-result-group">{result.group}</span> : null}
                </button>
              );
            })
          ) : (
            <div className="pm-searchbar-empty">No dashboards or pages match “{value}”.</div>
          )}
        </div>
      ) : null}
    </div>
  );
}
