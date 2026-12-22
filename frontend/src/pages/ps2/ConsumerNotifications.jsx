import { useState, useMemo } from 'react';
import {
  BellIcon,
  SearchIcon,
  CheckIcon,
  TrashIcon,
  AlertTriangleIcon,
  InfoIcon,
  ReceiptIcon,
  MeterIcon,
  WrenchIcon,
} from '../../components/ps2/ConsumerIcons.jsx';
import { formatDateTime } from '../../utils/consumerBilling.js';

export default function NotificationsPage({
  notifications,
  language,
  onMarkReadToggle,
  onMarkAllRead,
  onDeleteNotification,
  t,
}) {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [query, setQuery] = useState('');

  const categories = [
    { id: 'all', label: t.notifications.all },
    { id: 'important', label: t.notifications.categories.important },
    { id: 'bills', label: t.notifications.categories.bills },
    { id: 'meter', label: t.notifications.categories.meter },
    { id: 'maintenance', label: t.notifications.categories.maintenance },
    { id: 'announcements', label: t.notifications.categories.announcements },
  ];

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notifications.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (onlyUnread && item.read) return false;
      if (q) {
        const hay = `${item.title} ${item.message}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notifications, selectedCategory, onlyUnread, query]);

  const getCategoryIcon = (category, severity) => {
    if (severity === 'urgent') return AlertTriangleIcon;
    switch (category) {
      case 'bills':
        return ReceiptIcon;
      case 'meter':
        return MeterIcon;
      case 'maintenance':
        return WrenchIcon;
      case 'important':
        return AlertTriangleIcon;
      default:
        return InfoIcon;
    }
  };

  return (
    <div className="page-stack animate-page">
      <section className="notif-toolbar">
        <div>
          <h2 className="section-title" style={{ fontSize: '1.35rem' }}>
            {t.notifications.title}
          </h2>
          <p className="section-desc">
            {t.notifications.subtitle} ·{' '}
            <strong style={{ color: 'var(--pm-accent-strong)' }}>{unreadCount}</strong> {t.notifications.unread}
          </p>
        </div>

        <div className="notif-toolbar-right">
          <div className="search-input-wrap">
            <SearchIcon size={15} />
            <input
              type="search"
              className="form-input"
              placeholder={t.notifications.searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <button
            type="button"
            className={`btn btn-sm ${onlyUnread ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setOnlyUnread((prev) => !prev)}
          >
            {t.notifications.unreadOnly}
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onMarkAllRead}
            disabled={unreadCount === 0}
          >
            <CheckIcon size={15} />
            <span>{t.notifications.markAllRead}</span>
          </button>
        </div>
      </section>

      {/* Category Filter Tabs */}
      <div className="segmented-control" role="tablist" aria-label="Notification categories">
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={selectedCategory === cat.id}
            className={`segment-btn ${selectedCategory === cat.id ? 'active' : ''}`}
            onClick={() => setSelectedCategory(cat.id)}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Notifications List */}
      <section className="glass-card">
        {filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <BellIcon size={24} />
            </div>
            <h3 className="empty-state-title">{t.notifications.emptyTitle}</h3>
            <p className="empty-state-text">{t.notifications.emptyText}</p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ marginTop: '6px' }}
              onClick={() => {
                setSelectedCategory('all');
                setOnlyUnread(false);
                setQuery('');
              }}
            >
              {t.notifications.clearFilters}
            </button>
          </div>
        ) : (
          <div className="notif-list">
            {filtered.map((item) => {
              const Icon = getCategoryIcon(item.category, item.severity);
              const iconBoxClass =
                item.severity === 'urgent'
                  ? 'urgent'
                  : item.severity === 'warning'
                    ? 'warning'
                    : 'normal';

              const severityLabel =
                item.severity === 'urgent'
                  ? t.notifications.urgent
                  : item.severity === 'warning'
                    ? t.notifications.categories.important
                    : t.notifications.normal;

              const statusColorClass =
                item.severity === 'urgent'
                  ? 'critical'
                  : item.severity === 'warning'
                    ? 'warning'
                    : 'info';

              return (
                <article
                  key={item.id}
                  className={`notif-item ${item.read ? 'read' : 'unread'}`}
                >
                  <div className="notif-item-left">
                    <div className={`notif-icon-box ${iconBoxClass}`}>
                      <Icon size={18} />
                    </div>
                    <div className="notif-body">
                      <h3 className="notif-title">{item.title}</h3>
                      <p className="notif-message">{item.message}</p>
                      <div className="meta-line">
                        <span className={`status-inline ${statusColorClass}`} style={{ fontSize: '0.78rem' }}>
                          {severityLabel}
                        </span>
                        <span className="meta-sep" aria-hidden="true">·</span>
                        <span>{t.notifications.categories[item.category] || item.category}</span>
                        <span className="meta-sep" aria-hidden="true">·</span>
                        <span className="tabular">{formatDateTime(item.timestamp, language)}</span>
                        <span className="meta-sep" aria-hidden="true">·</span>
                        <span style={{ color: item.read ? 'var(--text-muted)' : 'var(--pm-accent-strong)', fontWeight: 600 }}>
                          {item.read ? t.notifications.read : t.notifications.unread}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="notif-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onMarkReadToggle(item.id)}
                    >
                      <CheckIcon size={15} />
                      <span>{item.read ? t.notifications.markUnread : t.notifications.markRead}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: 'var(--pm-danger)' }}
                      onClick={() => onDeleteNotification(item.id)}
                      aria-label={`${t.notifications.delete}: ${item.title}`}
                    >
                      <TrashIcon size={15} />
                      <span>{t.notifications.delete}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
