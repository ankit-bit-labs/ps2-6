import React from "react";
import {
  LayoutDashboard,
  BarChart3,
  Layers,
  Activity,
  ShieldAlert,
  Cpu,
  CloudSun,
  Send,
  Settings,
  LogOut,
  Zap,
} from "lucide-react";
import { SafeAvatar } from "./AnalyticsUI.jsx";

export const NAV_ITEMS = [
  { id: "home", label: "Home Dashboard", shortLabel: "Home", icon: LayoutDashboard, group: "Analytics" },
  { id: "consumption", label: "Consumption Analytics", shortLabel: "Usage", icon: BarChart3, group: "Analytics" },
  { id: "deep", label: "Deep Analysis", shortLabel: "Deep", icon: Layers, group: "Analytics" },
  { id: "peak", label: "Peak Demand Analysis", shortLabel: "Peak", icon: Activity, group: "Analytics" },
  { id: "fraud", label: "Fraud & Abnormal Analysis", shortLabel: "Alerts", icon: ShieldAlert, group: "Monitoring" },
  { id: "transformers", label: "Transformer Monitoring", shortLabel: "Grid", icon: Cpu, group: "Monitoring" },
  { id: "weather", label: "Weather Monitoring", shortLabel: "Weather", icon: CloudSun, group: "Monitoring" },
  { id: "transfer", label: "Networking / File Transfer", shortLabel: "Transfer", icon: Send, group: "Operations" },
  { id: "settings", label: "Account & Settings", shortLabel: "Settings", icon: Settings, group: "Operations" },
];

export function Sidebar({ activePage, onNavigate, profile, onLogout }) {
  const groups = ["Analytics", "Monitoring", "Operations"];

  return (
    <aside className="sidebar" aria-label="Primary navigation">
      <div className="sidebar-brand">
        <div className="brand-mark">
          <img src="/logo.png" alt="Smart Utility Management System logo" />
        </div>
        <div className="brand-text">
          <span className="brand-name">Smart Utility Management System</span>
          <span className="brand-sub">Analytics Portal</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        {groups.map((grp) => (
          <div key={grp} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <div className="sidebar-group-label">{grp}</div>
            {NAV_ITEMS.filter((item) => item.group === grp).map((item) => {
              const Icon = item.icon;
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${active ? "active" : ""}`}
                  onClick={() => onNavigate(item.id)}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon size={18} className="nav-icon" />
                  <span className="nav-label">{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-user">
          <SafeAvatar src={profile.avatar} name={profile.name} size={36} />
          <div className="sidebar-user-meta">
            <span className="sidebar-user-name">{profile.name}</span>
            <span className="sidebar-user-role">{profile.employeeId}</span>
          </div>
        </div>
        <button type="button" className="nav-item logout-btn" onClick={onLogout}>
          <LogOut size={17} className="nav-icon" />
          <span className="nav-label">Logout</span>
        </button>
      </div>
    </aside>
  );
}
