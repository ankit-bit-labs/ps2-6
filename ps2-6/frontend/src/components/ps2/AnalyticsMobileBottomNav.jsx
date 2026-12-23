import React, { useState } from "react";
import { LayoutDashboard, BarChart3, Activity, ShieldAlert, Menu, LogOut } from "lucide-react";
import { NAV_ITEMS } from "./AnalyticsSidebar.jsx";

// Bottom navigation bar shown on mobile viewports (< 900px)
export function MobileBottomNav({ activePage, onNavigate, onLogout }) {
  const [sheetOpen, setSheetOpen] = useState(false);

  const primaryTabs = [
    { id: "home", label: "Home", icon: LayoutDashboard },
    { id: "consumption", label: "Usage", icon: BarChart3 },
    { id: "peak", label: "Peak", icon: Activity },
    { id: "fraud", label: "Alerts", icon: ShieldAlert },
  ];

  const secondaryIds = ["deep", "transformers", "weather", "transfer", "settings"];
  const isMoreActive = secondaryIds.includes(activePage);

  const handleSelect = (id) => {
    setSheetOpen(false);
    onNavigate(id);
  };

  return (
    <>
      <nav className="mobile-bottom-nav" aria-label="Mobile bottom navigation">
        {primaryTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activePage === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`mobile-tab ${active ? "active" : ""}`}
              onClick={() => handleSelect(tab.id)}
              aria-current={active ? "page" : undefined}
            >
              <Icon size={20} />
              <span>{tab.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          className={`mobile-tab ${isMoreActive || sheetOpen ? "active" : ""}`}
          onClick={() => setSheetOpen(true)}
          aria-expanded={sheetOpen}
          aria-label="Open all navigation sections"
        >
          <Menu size={20} />
          <span>More</span>
        </button>
      </nav>

      {sheetOpen && (
        <div
          className="mobile-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setSheetOpen(false)}
        >
          <div className="mobile-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-sheet-handle" />
            <div className="mobile-sheet-title">All Portal Sections</div>
            <div className="mobile-sheet-grid">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`mobile-sheet-item ${active ? "active" : ""}`}
                    onClick={() => handleSelect(item.id)}
                  >
                    <Icon size={18} />
                    <span>{item.shortLabel === "Home" ? "Home" : item.label.replace(" Analysis", "").replace(" Monitoring", "")}</span>
                  </button>
                );
              })}
              <button
                type="button"
                className="mobile-sheet-item danger"
                onClick={() => {
                  setSheetOpen(false);
                  onLogout();
                }}
              >
                <LogOut size={18} />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
