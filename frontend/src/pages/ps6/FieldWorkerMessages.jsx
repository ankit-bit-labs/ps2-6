import { useState, useMemo } from 'react';
import { CheckCheck, MailOpen, Mail } from 'lucide-react';
import { formatDateTime } from '../../utils/fieldWorkerWorkUtils.js';
import { PriorityText } from '../../components/ps6/FieldWorkerWorkCard.jsx';

const PRIORITY_FILTERS = ['All', 'URGENT', 'HIGH', 'NORMAL', 'Unread'];

export default function MessagesPage({ messages, onMarkRead, onMarkAllRead }) {
  const [filter, setFilter] = useState('All');
  const [expandedId, setExpandedId] = useState(messages[0]?.id || null);

  const unreadCount = useMemo(() => messages.filter((m) => !m.read).length, [messages]);

  const filtered = useMemo(() => {
    return messages.filter((m) => {
      if (filter === 'Unread') return !m.read;
      if (filter === 'All') return true;
      return m.priority === filter;
    });
  }, [messages, filter]);

  const handleSelect = (msg) => {
    setExpandedId((prev) => (prev === msg.id ? null : msg.id));
    if (!msg.read) onMarkRead(msg.id);
  };

  return (
    <>
      <div className="section-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="section-title" style={{ fontSize: 22 }}>
            Important Messages
          </h1>
          <p className="section-subtitle">
            Department notices, safety alerts, shutdown schedules, and assignment updates ({unreadCount}{' '}
            unread)
          </p>
        </div>

        {unreadCount > 0 && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onMarkAllRead}>
            <CheckCheck size={15} />
            Mark All Read
          </button>
        )}
      </div>

      <div className="filter-scroll">
        {PRIORITY_FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            className={`filter-btn ${
              filter === f
                ? f === 'URGENT'
                  ? 'active-red'
                  : f === 'HIGH'
                  ? 'active-yellow'
                  : f === 'NORMAL'
                  ? 'active-green'
                  : 'active'
                : ''
            }`}
            onClick={() => setFilter(f)}
          >
            {f === 'URGENT'
              ? 'Urgent'
              : f === 'HIGH'
              ? 'High Priority'
              : f === 'NORMAL'
              ? 'Normal'
              : f}
          </button>
        ))}
      </div>

      <div className="surface">
        {filtered.length === 0 ? (
          <div className="empty-state">
            <MailOpen size={28} />
            <h3>No messages in this filter</h3>
            <p>All department announcements matching your selection are shown here.</p>
          </div>
        ) : (
          <div className="divider-list">
            {filtered.map((msg) => {
              const isOpen = expandedId === msg.id;
              return (
                <article
                  key={msg.id}
                  className={`divider-item ${!msg.read ? 'unread-row' : ''}`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelect(msg)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        width: '100%',
                      }}
                    >
                      <div className="meta-row">
                        <PriorityText priority={msg.priority} />
                        <span className="meta-sep">·</span>
                        <span>{msg.category}</span>
                        {!msg.read && (
                          <>
                            <span className="meta-sep">·</span>
                            <span style={{ color: 'var(--pm-info)', fontWeight: 600 }}>
                              <Mail size={12} style={{ verticalAlign: '-1px', marginRight: 3 }} />
                              Unread
                            </span>
                          </>
                        )}
                      </div>
                      <span className="tabular" style={{ fontSize: 12, color: 'var(--pm-muted)' }}>
                        {formatDateTime(msg.timestamp)}
                      </span>
                    </div>

                    <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--pm-sidebar-text-active)' }}>
                      {msg.title}
                    </h2>
                    <div className="meta-row">
                      <span>From: {msg.sender}</span>
                      <span className="meta-sep">·</span>
                      <span className="mono">{msg.id}</span>
                    </div>
                  </button>

                  {isOpen && (
                    <div
                      style={{
                        marginTop: 10,
                        paddingTop: 10,
                        borderTop: '1px solid color-mix(in srgb, var(--pm-border) 14%, transparent)',
                        color: 'var(--pm-text)',
                        fontSize: 14,
                        lineHeight: 1.65,
                      }}
                    >
                      {msg.body}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
