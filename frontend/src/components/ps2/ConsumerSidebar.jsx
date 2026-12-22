import {
  BoltIcon,
  HomeIcon,
  ChartIcon,
  BellIcon,
  UserIcon,
  HelpIcon,
  GlobeIcon,
  LogoutIcon,
  CloseIcon,
} from './ConsumerIcons.jsx';
import { getInitials } from '../../utils/consumerBilling.js';

export default function Sidebar({
  activePage,
  onNavigate,
  onRequestLogout,
  unreadCount,
  profile,
  t,
  mobileOpen,
  onCloseMobile,
}) {
  const mainItems = [
    { id: 'home', label: t.nav.home, Icon: HomeIcon },
    { id: 'consumption', label: t.nav.consumption, Icon: ChartIcon },
    {
      id: 'notifications',
      label: t.nav.notifications,
      Icon: BellIcon,
      badge: unreadCount > 0 ? unreadCount : null,
    },
    { id: 'account', label: t.nav.account, Icon: UserIcon },
    { id: 'support', label: t.nav.support, Icon: HelpIcon },
    { id: 'language', label: t.nav.language, Icon: GlobeIcon },
  ];

  const handleNavClick = (pageId) => {
    onNavigate(pageId);
    onCloseMobile();
  };

  return (
    <>
      <div
        className={`sidebar-backdrop ${mobileOpen ? 'open' : ''}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Main navigation">
        <div className="sidebar-brand">
          <div className="brand-mark">
            <BoltIcon size={21} />
          </div>
          <div className="brand-text">
            <div className="brand-title">{t.brandTitle}</div>
            <div className="brand-subtitle">{t.brandSubtitle}</div>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {mainItems.map(({ id, label, Icon, badge }) => (
            <button
              key={id}
              type="button"
              className={`nav-item ${activePage === id ? 'active' : ''}`}
              onClick={() => handleNavClick(id)}
              aria-current={activePage === id ? 'page' : undefined}
            >
              <Icon size={19} />
              <span className="nav-item-label">{label}</span>
              {badge !== null && <span className="nav-count">{badge}</span>}
            </button>
          ))}

          <div className="sidebar-divider" />

          <button
            type="button"
            className="nav-item nav-logout"
            onClick={() => {
              onCloseMobile();
              onRequestLogout();
            }}
          >
            <LogoutIcon size={19} />
            <span className="nav-item-label">{t.nav.logout}</span>
          </button>
        </nav>

        <div className="sidebar-consumer">
          <div className="sidebar-avatar">{getInitials(profile.fullName)}</div>
          <div className="sidebar-consumer-meta">
            <div className="sidebar-consumer-name">{profile.fullName}</div>
            <div className="sidebar-consumer-id">{profile.consumerId}</div>
          </div>
        </div>
      </aside>
    </>
  );
}
