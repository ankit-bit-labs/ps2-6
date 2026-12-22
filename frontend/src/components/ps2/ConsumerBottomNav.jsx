import {
  HomeIcon,
  ChartIcon,
  BellIcon,
  UserIcon,
  MenuIcon,
} from './ConsumerIcons.jsx';

export default function BottomNav({
  activePage,
  onNavigate,
  onOpenMoreMenu,
  unreadCount,
  t,
}) {
  const items = [
    { id: 'home', label: t.bottomNav.home, Icon: HomeIcon },
    { id: 'consumption', label: t.bottomNav.consumption, Icon: ChartIcon },
    {
      id: 'notifications',
      label: t.bottomNav.notifications,
      Icon: BellIcon,
      badge: unreadCount > 0 ? unreadCount : null,
    },
    { id: 'account', label: t.bottomNav.account, Icon: UserIcon },
  ];

  const isMoreActive = activePage === 'support' || activePage === 'language';

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      {items.map(({ id, label, Icon, badge }) => {
        const isActive = activePage === id;
        return (
          <button
            key={id}
            type="button"
            className={`bottom-nav-item ${isActive ? 'active' : ''}`}
            onClick={() => onNavigate(id)}
            aria-current={isActive ? 'page' : undefined}
          >
            <span className="bottom-nav-icon-wrap">
              <Icon size={20} />
              {badge !== null && (
                <span className="bottom-nav-badge">{badge > 99 ? '99+' : badge}</span>
              )}
            </span>
            <span className="bottom-nav-label">{label}</span>
          </button>
        );
      })}

      <button
        type="button"
        className={`bottom-nav-item ${isMoreActive ? 'active' : ''}`}
        onClick={onOpenMoreMenu}
        aria-label={t.bottomNav.more}
      >
        <span className="bottom-nav-icon-wrap">
          <MenuIcon size={20} />
        </span>
        <span className="bottom-nav-label">{t.bottomNav.more}</span>
      </button>
    </nav>
  );
}
