import { useMemo, useState } from 'react';
import { BellRing, CheckCheck, Eraser, Inbox, RotateCcw } from 'lucide-react';
import Button from '../common/Button.jsx';
import { NotificationItem } from '../common/Notification.jsx';
import {
  COMM_DEPARTMENTS,
  PRIORITIES,
  PRIORITY_ORDER,
} from '../../services/communicationService.js';

/**
 * Inbox tab: department notifications with department / priority / unread
 * filters. Unacknowledged Emergency items are pinned to the top by the
 * context's sort order and cannot be deleted or cleared.
 */
export default function InboxPanel({
  notifications,
  unreadCount,
  onMarkRead,
  onMarkAllRead,
  onDelete,
  onClearRead,
  onReply,
  canReply,
}) {
  const [department, setDepartment] = useState('all');
  const [priority, setPriority] = useState('all');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const departments = useMemo(() => {
    const present = new Set(notifications.map((item) => item.department).filter(Boolean));
    const extras = [...present].filter((dept) => !COMM_DEPARTMENTS.includes(dept)).sort();
    return [...COMM_DEPARTMENTS, ...extras].filter((dept) => present.has(dept));
  }, [notifications]);

  const filtered = useMemo(
    () =>
      notifications.filter((item) => {
        if (department !== 'all' && item.department !== department) return false;
        if (priority !== 'all' && item.priority !== priority) return false;
        if (unreadOnly && item.read) return false;
        return true;
      }),
    [notifications, department, priority, unreadOnly]
  );

  const readCount = notifications.length - unreadCount;
  const hasFilters = department !== 'all' || priority !== 'all' || unreadOnly;

  const resetFilters = () => {
    setDepartment('all');
    setPriority('all');
    setUnreadOnly(false);
  };

  return (
    <div className="pm-card">
      <div className="pm-notif-summary">
        <div className="pm-comm-filters" role="group" aria-label="Filter inbox">
          <select
            id="comm-filter-department"
            className="pm-toolbar-select"
            aria-label="Filter by department"
            value={department}
            onChange={(event) => setDepartment(event.target.value)}
          >
            <option value="all">All departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <select
            id="comm-filter-priority"
            className="pm-toolbar-select"
            aria-label="Filter by priority"
            value={priority}
            onChange={(event) => setPriority(event.target.value)}
          >
            <option value="all">All priorities</option>
            {PRIORITY_ORDER.map((id) => (
              <option key={id} value={id}>
                {PRIORITIES[id].label}
              </option>
            ))}
          </select>

          <label className="pm-comm-check">
            <input
              type="checkbox"
              className="pm-checkbox"
              checked={unreadOnly}
              onChange={(event) => setUnreadOnly(event.target.checked)}
            />
            <span>Unread only</span>
          </label>
        </div>

        <div className="pm-comm-inbox-actions">
          <span className="pm-toolbar-count">
            {unreadCount} unread · {notifications.length} total
          </span>
          <Button variant="ghost" size="sm" icon={Eraser} onClick={onClearRead} disabled={!readCount}>
            Clear read
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={CheckCheck}
            onClick={onMarkAllRead}
            disabled={!unreadCount}
          >
            Mark all read
          </Button>
        </div>
      </div>

      {hasFilters ? (
        <div className="pm-comm-filter-note">
          <span className="pm-toolbar-count">
            Showing {filtered.length} of {notifications.length}
          </span>
          <button type="button" className="pm-link-btn" onClick={resetFilters}>
            <RotateCcw size={12} aria-hidden="true" /> Reset filters
          </button>
        </div>
      ) : null}

      <div className="pm-notif-list" style={{ marginTop: 14 }}>
        {filtered.length ? (
          filtered.map((item) => (
            <NotificationItem
              key={item.id}
              notification={item}
              onMarkRead={onMarkRead}
              onDelete={onDelete}
              onReply={canReply(item) ? onReply : undefined}
            />
          ))
        ) : (
          <div className="pm-empty">
            <span className="pm-empty-icon">
              {hasFilters ? <BellRing size={22} /> : <Inbox size={22} />}
            </span>
            <strong>{hasFilters ? 'No notifications match these filters' : 'Your inbox is empty'}</strong>
            <p>
              {hasFilters
                ? 'Try another department or priority, or reset the filters.'
                : 'New alerts from Billing, Field Operations, Grievance, Grid/Technical and Metering will appear here.'}
            </p>
            {hasFilters ? (
              <Button variant="secondary" size="sm" icon={RotateCcw} onClick={resetFilters}>
                Reset filters
              </Button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
