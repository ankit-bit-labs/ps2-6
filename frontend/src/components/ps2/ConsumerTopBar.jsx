import { MenuIcon, BellIcon, GlobeIcon } from './ConsumerIcons.jsx';
import { SUPPORTED_LANGUAGES } from '../../services/consumerTranslations.js';
import { getInitials } from '../../utils/consumerBilling.js';
import ThemeToggle from '../ui/ThemeToggle.jsx';

export default function TopBar({
  activePage,
  onNavigate,
  onOpenMobileMenu,
  unreadCount,
  language,
  profile,
  t,
}) {
  const pageTitleMap = {
    home: t.nav.home,
    consumption: t.nav.consumption,
    notifications: t.nav.notifications,
    account: t.nav.account,
    support: t.nav.support,
    language: t.nav.language,
  };

  const currentLangObj =
    SUPPORTED_LANGUAGES.find((item) => item.code === language) || SUPPORTED_LANGUAGES[0];

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label={t.menuLabel}
        >
          <MenuIcon size={20} />
        </button>
        <div className="topbar-title-group">
          <div className="topbar-breadcrumb">{t.brandSubtitle}</div>
          <h1 className="topbar-title">{pageTitleMap[activePage] || t.nav.home}</h1>
        </div>
      </div>

      <div className="topbar-right">
        <button
          type="button"
          className="topbar-icon-btn"
          onClick={() => onNavigate('language')}
          title={t.nav.language}
        >
          <GlobeIcon size={17} />
          <span className="topbar-lang-text">{currentLangObj.nativeName}</span>
        </button>

        <ThemeToggle userId={profile?.id} />
        <button
          type="button"
          className="topbar-icon-btn"
          onClick={() => onNavigate('notifications')}
          aria-label={`${t.nav.notifications} (${unreadCount})`}
        >
          <BellIcon size={17} />
          {unreadCount > 0 && <span className="topbar-badge-num">{unreadCount}</span>}
        </button>

        <button
          type="button"
          className="topbar-profile-btn"
          onClick={() => onNavigate('account')}
          title={t.nav.account}
        >
          <span className="topbar-avatar">{getInitials(profile.fullName)}</span>
          <span className="topbar-profile-name">{profile.fullName.split(' ')[0]}</span>
        </button>
      </div>
    </header>
  );
}
