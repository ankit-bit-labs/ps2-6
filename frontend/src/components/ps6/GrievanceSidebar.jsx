import React from "react";
import {
  Zap,
  LayoutDashboard,
  FileWarning,
  Cpu,
  Building2,
  MapPin,
  Users,
  UserCheck,
  Send,
  FolderKanban,
  Settings,
  LogOut,
} from "lucide-react";

export const NAV_ITEMS = [
  { id: "dashboard", label: "Home / Dashboard", shortLabel: "Home", icon: LayoutDashboard, group: "Operations" },
  { id: "complaints", label: "Complaint Management", shortLabel: "Complaints", icon: FileWarning, group: "Operations" },
  { id: "transformers", label: "Transformer Complaints", shortLabel: "Transformers", icon: Cpu, group: "Operations" },
  { id: "divisions", label: "Division-Wise Complaints", shortLabel: "Divisions", icon: Building2, group: "Operations" },
  { id: "map", label: "Complaint Location Map", shortLabel: "Map", icon: MapPin, group: "Operations" },
  { id: "employees", label: "Ground Level Employees", shortLabel: "Employees", icon: Users, group: "Dispatch" },
  { id: "assign", label: "Assign Employees", shortLabel: "Assign", icon: UserCheck, group: "Dispatch" },
  { id: "transfers", label: "Network / Dept Transfer", shortLabel: "Transfer", icon: Send, group: "Dispatch" },
  { id: "reports", label: "Reports & File Mgmt", shortLabel: "Reports", icon: FolderKanban, group: "System" },
  { id: "settings", label: "Account & Settings", shortLabel: "Settings", icon: Settings, group: "System" },
  { id: "logout", label: "Logout", shortLabel: "Logout", icon: LogOut, group: "System" },
];

export function Sidebar({ activePage, onNavigate, counts, agentName, badgeId }) {
  const initials = (agentName || "GA")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const groups = ["Operations", "Dispatch", "System"];

  return (
    <aside className="sidebar" aria-label="Main navigation">
      <div className="sidebar-brand">
        <div className="brand-mark" aria-hidden="true">
          <img src="/logo.png" alt="" />
        </div>
        <div className="brand-text">
          <span className="brand-title">Smart Utility Management System</span>
          <span className="brand-sub">Grievance Agent Portal</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        {groups.map((group) => (
          <div key={group}>
            <div className="sidebar-section-label">{group}</div>
            {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              const isLogout = item.id === "logout";
              const countVal = counts[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`nav-item ${isActive ? "active" : ""} ${isLogout ? "nav-item-logout" : ""}`}
                >
                  <Icon size={17} />
                  <span className="nav-item-label">{item.label}</span>
                  {typeof countVal === "number" && (
                    <span className="nav-item-count">{countVal}</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="agent-chip">
          <div className="agent-avatar">{initials}</div>
          <div className="agent-meta">
            <span className="agent-name">{agentName}</span>
            <span className="agent-role mono">{badgeId}</span>
          </div>
        </div>
      </div>
    </aside>
  );
}

// Fixed bottom navigation bar rendered on mobile viewports showing ALL 11 items
export function MobileBottomNav({ activePage, onNavigate }) {
  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      <div className="mobile-bottom-track">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          const isLogout = item.id === "logout";
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`mobile-nav-btn ${isActive ? "active" : ""} ${isLogout ? "logout" : ""}`}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon size={18} />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
