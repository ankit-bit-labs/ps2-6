import { useState } from 'react';
import {
  IconDashboard,
  IconClipboard,
  IconMap,
  IconBolt,
  IconMenu,
  IconClose,
  IconLogout,
  IconLock,
} from './Icons.jsx';
import { NAV_ITEMS } from './Sidebar.jsx';

export function MobileBottomNav({
  activeTab,
  onNavigate,
  onLogout,
  permissions,
  riskCount,
  currentUser,
  roleName,
}) {
  const [sheetOpen, setSheetOpen] = useState(false);

  const primaryTabs = [
    { id: 'dashboard', label: 'Home', icon: IconDashboard },
    { id: 'complaints', label: 'Complaints', icon: IconClipboard, badge: riskCount },
    { id: 'map', label: 'Map', icon: IconMap },
    { id: 'smartmeters', label: 'Meters', icon: IconBolt },
  ];

  const isSecondaryActive = !primaryTabs.some((t) => t.id === activeTab);

  const handleSelect = (id) => {
    setSheetOpen(false);
    onNavigate(id);
  };

  return (
    <>
      <nav className="mobile-bottom-nav" aria-label="Mobile bottom navigation">
        {primaryTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`mobile-tab-btn ${isActive ? 'active' : ''}`}
              onClick={() => handleSelect(tab.id)}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon size={20} />
              <span>{tab.label}</span>
              {tab.badge > 0 && <span className="mobile-tab-badge">{tab.badge}</span>}
            </button>
          );
        })}

        <button
          type="button"
          className={`mobile-tab-btn ${sheetOpen || isSecondaryActive ? 'active' : ''}`}
          onClick={() => setSheetOpen(true)}
          aria-expanded={sheetOpen}
          aria-label="Open more navigation items"
        >
          <IconMenu size={20} />
          <span>More</span>
        </button>
      </nav>

      {sheetOpen && (
        <div
          className="mobile-sheet-backdrop"
          onClick={() => setSheetOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="All navigation sections"
        >
          <div className="mobile-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-header">
              <div>
                <h3 style={{ fontSize: 16 }}>All Portal Sections</h3>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  {currentUser.fullName} · {roleName}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={() => setSheetOpen(false)}
                aria-label="Close menu"
              >
                <IconClose size={16} />
              </button>
            </div>

            <div className="sheet-nav-grid">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isAllowed = !item.perm || permissions[item.perm];
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`sheet-nav-item ${isActive ? 'active' : ''}`}
                    style={{ opacity: isAllowed ? 1 : 0.5 }}
                    onClick={() => handleSelect(item.id)}
                  >
                    <Icon size={18} />
                    <span style={{ flex: 1 }}>{item.label}</span>
                    {!isAllowed && <IconLock size={13} />}
                  </button>
                );
              })}

              <button
                type="button"
                className="sheet-nav-item danger"
                onClick={() => {
                  setSheetOpen(false);
                  onLogout();
                }}
              >
                <IconLogout size={18} />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
