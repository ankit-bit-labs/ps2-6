import React, { useMemo, useRef, useState, useEffect } from "react";
import { Search, X, Plus, Zap } from "lucide-react";
import { NAV_ITEMS } from "./GrievanceSidebar.jsx";
import { StatusText } from "./GrievanceSharedUI.jsx";
import { priorityTone } from "../../utils/grievanceStorage.js";
import ThemeToggle from '../ui/ThemeToggle.jsx';

export function TopBar({
  activePage,
  complaints,
  employees,
  divisions,
  onSelectComplaint,
  onSelectEmployee,
  onSelectDivision,
  onNewComplaint,
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  const currentNav = NAV_ITEMS.find((n) => n.id === activePage) || NAV_ITEMS[0];

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { complaints: [], employees: [], divisions: [] };

    const matchedComplaints = complaints
      .filter((c) => {
        const divName = divisions.find((d) => d.id === c.divisionId)?.name || "";
        return [
          c.id,
          c.regNumber,
          c.consumerName,
          c.transformerId,
          c.category,
          c.area,
          divName,
        ].some((field) => String(field || "").toLowerCase().includes(q));
      })
      .slice(0, 6);

    const matchedEmployees = employees
      .filter((e) => {
        const divName = divisions.find((d) => d.id === e.divisionId)?.name || "";
        return [e.id, e.name, e.designation, e.mobile, divName].some((field) =>
          String(field || "").toLowerCase().includes(q)
        );
      })
      .slice(0, 4);

    const matchedDivisions = divisions
      .filter((d) =>
        [d.id, d.name, d.shortName, ...(d.subdivisions || [])].some((field) =>
          String(field || "").toLowerCase().includes(q)
        )
      )
      .slice(0, 3);

    return {
      complaints: matchedComplaints,
      employees: matchedEmployees,
      divisions: matchedDivisions,
    };
  }, [query, complaints, employees, divisions]);

  const totalMatches =
    results.complaints.length + results.employees.length + results.divisions.length;

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="mobile-brand-mark" aria-hidden="true">
          <img src="/logo.png" alt="" />
        </div>
        <div className="topbar-title-group">
          <div className="topbar-breadcrumb">Smart Utility Management System / {currentNav.group}</div>
          <h1 className="topbar-title">{currentNav.label}</h1>
        </div>
      </div>

      <div className="topbar-search-wrap" ref={wrapRef}>
        <Search size={15} className="topbar-search-icon" />
        <input
          type="search"
          className="topbar-search-input"
          placeholder="Search ID, Reg No, Consumer, TX ID, Division, Employee..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          aria-label="Global search"
        />
        {query && (
          <button
            type="button"
            className="topbar-search-clear"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              setOpen(false);
            }}
          >
            <X size={14} />
          </button>
        )}

        {open && query.trim() && (
          <div className="search-dropdown" role="listbox">
            {totalMatches === 0 ? (
              <div style={{ padding: "18px 12px", textAlign: "center", color: "var(--pm-muted)", fontSize: 13 }}>
                No matching records for &ldquo;{query}&rdquo;.
              </div>
            ) : (
              <>
                {results.complaints.length > 0 && (
                  <div>
                    <div className="search-group-label">Complaints &amp; Transformers</div>
                    {results.complaints.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className="search-result-btn"
                        onClick={() => {
                          onSelectComplaint(c.id);
                          setOpen(false);
                          setQuery("");
                        }}
                      >
                        <div className="search-result-main">
                          <span className="search-result-title">
                            <span className="mono">{c.id}</span> · {c.consumerName}
                          </span>
                          <span className="search-result-sub">
                            {c.regNumber} · {c.category}
                            {c.transformerId ? ` · ${c.transformerId}` : ""}
                          </span>
                        </div>
                        <StatusText label={c.priority} tone={priorityTone(c.priority)} />
                      </button>
                    ))}
                  </div>
                )}

                {results.employees.length > 0 && (
                  <div>
                    <div className="search-group-label">Ground Level Employees</div>
                    {results.employees.map((e) => (
                      <button
                        key={e.id}
                        type="button"
                        className="search-result-btn"
                        onClick={() => {
                          onSelectEmployee(e.id);
                          setOpen(false);
                          setQuery("");
                        }}
                      >
                        <div className="search-result-main">
                          <span className="search-result-title">
                            <span className="mono">{e.id}</span> · {e.name}
                          </span>
                          <span className="search-result-sub">
                            {e.designation} · {e.subdivision}
                          </span>
                        </div>
                        <span style={{ fontSize: 12, color: "var(--pm-muted)" }}>{e.availability}</span>
                      </button>
                    ))}
                  </div>
                )}

                {results.divisions.length > 0 && (
                  <div>
                    <div className="search-group-label">Divisions</div>
                    {results.divisions.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        className="search-result-btn"
                        onClick={() => {
                          onSelectDivision(d.id);
                          setOpen(false);
                          setQuery("");
                        }}
                      >
                        <div className="search-result-main">
                          <span className="search-result-title">
                            <span className="mono">{d.id}</span> · {d.name}
                          </span>
                          <span className="search-result-sub">
                            {(d.subdivisions || []).join(", ")}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <div className="topbar-actions">
        <ThemeToggle />
        <button type="button" className="btn btn-primary btn-sm" onClick={onNewComplaint}>
          <Plus size={15} />
          <span>Log Complaint</span>
        </button>
      </div>
    </header>
  );
}
