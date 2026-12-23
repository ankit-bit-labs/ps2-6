import React, { useMemo, useState } from "react";
import { Search, X, Zap } from "lucide-react";
import { NAV_ITEMS } from "./AnalyticsSidebar.jsx";
import ThemeToggle from '../ui/ThemeToggle.jsx';

export function TopBar({
  activePage,
  now,
  areas,
  consumers,
  transformers,
  transfers,
  onJumpToResult,
}) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);

  const currentNav = NAV_ITEMS.find((n) => n.id === activePage) || NAV_ITEMS[0];

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const matches = [];

    areas.forEach((a) => {
      if (
        a.name.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q) ||
        a.division.toLowerCase().includes(q)
      ) {
        matches.push({
          key: `area-${a.id}`,
          title: a.name,
          subtitle: `${a.division} · ${a.consumers.toLocaleString("en-IN")} consumers`,
          type: "Area",
          targetPage: "deep",
          payload: { areaId: a.id },
        });
      }
    });

    transformers.forEach((t) => {
      if (
        t.id.toLowerCase().includes(q) ||
        t.location.toLowerCase().includes(q) ||
        t.division.toLowerCase().includes(q)
      ) {
        matches.push({
          key: `trf-${t.id}`,
          title: t.id,
          subtitle: `${t.location} · ${t.division}`,
          type: "Transformer",
          targetPage: "transformers",
          payload: { transformerId: t.id },
        });
      }
    });

    consumers.forEach((c) => {
      if (
        c.id.toLowerCase().includes(q) ||
        c.meterId.toLowerCase().includes(q) ||
        c.regNo.toLowerCase().includes(q) ||
        c.area.toLowerCase().includes(q) ||
        c.division.toLowerCase().includes(q)
      ) {
        matches.push({
          key: `con-${c.id}`,
          title: `${c.id} · ${c.meterId}`,
          subtitle: `${c.area} · ${c.regNo}`,
          type: "Consumer / Meter",
          targetPage: "fraud",
          payload: { search: c.id },
        });
      }
    });

    transfers.forEach((r) => {
      if (
        r.id.toLowerCase().includes(q) ||
        r.fileName.toLowerCase().includes(q) ||
        r.subject.toLowerCase().includes(q)
      ) {
        matches.push({
          key: `rpt-${r.id}`,
          title: r.id,
          subtitle: r.subject,
          type: "Report",
          targetPage: "transfer",
          payload: { search: r.id },
        });
      }
    });

    return matches.slice(0, 10);
  }, [query, areas, consumers, transformers, transfers]);

  const timeStr = now.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  const dateStr = now.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const handleSelect = (item) => {
    setQuery("");
    setFocused(false);
    onJumpToResult(item.targetPage, item.payload);
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="mobile-brand-dot" aria-hidden="true">
          <img src="/logo.png" alt="" />
        </div>
        <div className="topbar-title-wrap">
          <h1 className="topbar-title">{currentNav.label}</h1>
          <span className="topbar-breadcrumb">
            Smart Utility Management System / {currentNav.group} / {currentNav.shortLabel}
          </span>
        </div>
      </div>

      <div className="topbar-search topbar-search-wrap">
        <div className="search-box">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            className="input search-input"
            placeholder="Search area, division, consumer, transformer, meter, report..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 180)}
            aria-label="Global search"
          />
          {query && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setQuery("")}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {focused && query.trim() && (
          <div className="search-results" role="listbox">
            {results.length > 0 ? (
              results.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className="search-result-item"
                  onMouseDown={() => handleSelect(item)}
                >
                  <span className="search-result-main">
                    <span className="search-result-title">{item.title}</span>
                    <span className="search-result-sub">{item.subtitle}</span>
                  </span>
                  <span className="search-result-type">{item.type}</span>
                </button>
              ))
            ) : (
              <div style={{ padding: "14px 12px", fontSize: 12.5, color: "var(--text-muted)" }}>
                No matches for "{query}".
              </div>
            )}
          </div>
        )}
      </div>

      <div className="topbar-right">
        <ThemeToggle />
        <div className="topbar-clock">
          <span className="topbar-clock-time tabular">{timeStr}</span>
          <span className="topbar-clock-date">{dateStr}</span>
        </div>
      </div>
    </header>
  );
}
