import {
  IconBolt,
  IconDashboard,
  IconActivity,
  IconClipboard,
  IconMap,
  IconBuilding,
  IconUsers,
  IconFileSpreadsheet,
  IconShield,
  IconSettings,
  IconLogout,
  IconLock,
  IconPlus,
} from './Icons.jsx';
import { getInitials } from '../../utils/authority/calculations.js';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: IconDashboard, group: 'Monitor' },
  { id: 'smartmeters', label: 'Smart Meters', icon: IconBolt, group: 'Monitor', perm: 'viewAnalytics' },
  { id: 'analytics', label: 'Consumption Analytics', icon: IconActivity, group: 'Monitor', perm: 'viewAnalytics' },
  { id: 'complaints', label: 'Complaint Management', icon: IconClipboard, group: 'Operations' },
  { id: 'submit', label: 'Consumer Form', icon: IconPlus, group: 'Operations', perm: 'submitComplaints' },
  { id: 'map', label: 'Geographic Monitoring', icon: IconMap, group: 'Operations', perm: 'viewMap' },
  { id: 'divisions', label: 'Division Management', icon: IconBuilding, group: 'Operations' },
  { id: 'consumers', label: 'Consumer Management', icon: IconUsers, group: 'Directory' },
  { id: 'reports', label: 'Reports & Excel Export', icon: IconFileSpreadsheet, group: 'Admin', perm: 'exportReports' },
  { id: 'roles', label: 'Access & Roles', icon: IconShield, group: 'Admin', perm: 'manageUsers' },
  { id: 'account', label: 'Account & Settings', icon: IconSettings, group: 'System' },
];

export function Sidebar({
  activeTab,
  onNavigate,
  onLogout,
  currentUser,
  roleName,
  permissions,
  riskCount,
}) {
  const groups = ['Monitor', 'Operations', 'Directory', 'Admin', 'System'];

  return (
    <aside className="sidebar" aria-label="Primary navigation">
      <div className="sidebar-brand">
        <div className="brand-mark">
          <img src="/logo.png" alt="Smart Utility Management System logo" />
        </div>
        <div className="brand-text">
          <span className="brand-title">Smart Utility Management System</span>
          <span className="brand-subtitle">Authority Portal</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        {groups.map((group) => {
          const items = NAV_ITEMS.filter((i) => i.group === group);
          return (
            <div key={group}>
              <div className="nav-section-label">{group}</div>
              {items.map((item) => {
                const Icon = item.icon;
                const isAllowed = !item.perm || permissions[item.perm];
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`nav-item ${isActive ? 'active' : ''} ${!isAllowed ? 'nav-item-locked' : ''}`}
                    onClick={() => onNavigate(item.id)}
                    title={!isAllowed ? 'Restricted for current role' : item.label}
                  >
                    <Icon size={17} />
                    <span className="nav-item-label">{item.label}</span>
                    {!isAllowed && <IconLock size={13} />}
                    {item.id === 'complaints' && riskCount > 0 && isAllowed && (
                      <span className="nav-count" title={`${riskCount} may exceed target time (rule)`}>
                        {riskCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}

        <div style={{ marginTop: 'auto', paddingTop: 10 }}>
          <button type="button" className="nav-item danger" onClick={onLogout}>
            <IconLogout size={17} />
            <span className="nav-item-label">Logout</span>
          </button>
        </div>
      </nav>

      <div className="sidebar-footer">
        <button
          type="button"
          className="sidebar-user-card"
          onClick={() => onNavigate('account')}
          style={{ border: '1px solid var(--border-subtle)', textAlign: 'left', width: '100%' }}
        >
          <div className="user-avatar-sm">{getInitials(currentUser.fullName)}</div>
          <div className="sidebar-user-info">
            <div className="sidebar-user-name">{currentUser.fullName}</div>
            <div className="sidebar-user-role">{roleName}</div>
          </div>
        </button>
      </div>
    </aside>
  );
}
