import { useMemo, useState, useEffect } from 'react';
import {
  Search,
  AlertOctagon,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Lock,
  ClipboardList,
} from 'lucide-react';
import WorkCard, { PriorityText, StatusText } from '../../components/ps6/FieldWorkerWorkCard.jsx';
import {
  calculateWorkSummary,
  formatDateTime,
  getTimeRemainingLabel,
  isWorkApproaching,
  isWorkOpen,
  isWorkOverdue,
  isWorkPending,
} from '../../utils/fieldWorkerWorkUtils.js';

const FILTERS = [
  { key: 'All Work', label: 'All Work' },
  { key: 'Assigned', label: 'Assigned' },
  { key: 'Accepted', label: 'Accepted' },
  { key: 'In Progress', label: 'In Progress' },
  { key: 'Pending', label: 'Pending' },
  { key: 'Urgent', label: 'Urgent' },
  { key: 'Overdue', label: 'Overdue' },
  { key: 'Completed', label: 'Completed' },
];

export default function AssignedWorkPage({
  workOrders,
  initialFilter = 'All Work',
  initialViewMode = 'list',
  onViewDetails,
  onAccept,
  onStart,
  onConfirm,
  onViewLocation,
}) {
  const [filter, setFilter] = useState(initialFilter);
  const [viewMode, setViewMode] = useState(initialViewMode);
  const [query, setQuery] = useState('');

  useEffect(() => {
    setFilter(initialFilter || 'All Work');
  }, [initialFilter]);

  useEffect(() => {
    setViewMode(initialViewMode || 'list');
  }, [initialViewMode]);

  const summary = useMemo(() => calculateWorkSummary(workOrders), [workOrders]);

  const filteredWork = useMemo(() => {
    const q = query.trim().toLowerCase();
    return workOrders.filter((w) => {
      let matchFilter = true;
      if (filter === 'Assigned') matchFilter = w.status === 'Assigned';
      else if (filter === 'Accepted') matchFilter = w.status === 'Accepted';
      else if (filter === 'In Progress') matchFilter = w.status === 'In Progress';
      else if (filter === 'Completed') matchFilter = w.status === 'Completed';
      else if (filter === 'Pending') matchFilter = isWorkPending(w);
      else if (filter === 'Urgent') matchFilter = w.priority === 'URGENT' && isWorkOpen(w);
      else if (filter === 'Overdue') matchFilter = isWorkOverdue(w);

      if (!matchFilter) return false;
      if (!q) return true;

      return (
        w.id.toLowerCase().includes(q) ||
        w.complaintId.toLowerCase().includes(q) ||
        w.consumerName.toLowerCase().includes(q) ||
        w.consumerRegNo.toLowerCase().includes(q) ||
        w.category.toLowerCase().includes(q) ||
        w.location.toLowerCase().includes(q) ||
        w.areaName.toLowerCase().includes(q)
      );
    });
  }, [workOrders, filter, query]);

  const overdueList = useMemo(
    () => workOrders.filter((w) => isWorkOverdue(w)),
    [workOrders]
  );
  const approachingList = useMemo(
    () => workOrders.filter((w) => isWorkApproaching(w)),
    [workOrders]
  );
  const urgentList = useMemo(
    () => workOrders.filter((w) => w.priority === 'URGENT' && isWorkOpen(w)),
    [workOrders]
  );
  const highList = useMemo(
    () => workOrders.filter((w) => w.priority === 'HIGH' && isWorkOpen(w)),
    [workOrders]
  );
  const normalList = useMemo(
    () => workOrders.filter((w) => w.priority === 'NORMAL' && isWorkOpen(w)),
    [workOrders]
  );

  const renderBucket = (title, subtitle, items, tone) => (
    <div className="surface" key={title}>
      <div className="section-header" style={{ marginBottom: 8 }}>
        <div>
          <h3 className="section-title" style={{ fontSize: 16 }}>
            {title} ({items.length})
          </h3>
          <p className="section-subtitle">{subtitle}</p>
        </div>
        {tone === 'red' && <AlertOctagon size={18} color="var(--pm-danger)" />}
        {tone === 'yellow' && <AlertTriangle size={18} color="var(--pm-warning)" />}
        {tone === 'green' && <CheckCircle2 size={18} color="var(--pm-success)" />}
      </div>
      {items.length === 0 ? (
        <p className="form-hint">No complaints currently in this group.</p>
      ) : (
        <div className="divider-list">
          {items.map((w) => (
            <div key={w.id} className="urgency-row">
              <div style={{ minWidth: 220, flex: 1 }}>
                <div className="meta-row" style={{ marginBottom: 3 }}>
                  <span className="mono" style={{ color: 'var(--pm-text)', fontWeight: 600 }}>
                    {w.id}
                  </span>
                  <span className="meta-sep">·</span>
                  <span>{w.complaintId}</span>
                  <span className="meta-sep">·</span>
                  <span>{w.areaName}</span>
                </div>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--pm-sidebar-text-active)' }}>
                  {w.category} — {w.consumerName}
                </div>
                <div className="meta-row" style={{ marginTop: 3 }}>
                  <PriorityText priority={w.priority} />
                  <span className="meta-sep">·</span>
                  <StatusText status={w.status} />
                  <span className="meta-sep">·</span>
                  <span className="tabular">Due {formatDateTime(w.deadline)}</span>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <span
                  className="tabular"
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: isWorkOverdue(w)
                      ? 'var(--pm-danger)'
                      : isWorkApproaching(w)
                      ? 'var(--pm-warning)'
                      : 'var(--pm-text-soft)',
                  }}
                >
                  <Clock size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
                  {getTimeRemainingLabel(w.deadline, w.status)}
                </span>
                {w.status === 'Assigned' && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onAccept(w.id)}
                  >
                    Accept
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onViewDetails(w.id)}
                >
                  Details
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <>
      <div className="section-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="section-title" style={{ fontSize: 22 }}>
            My Assigned Work
          </h1>
          <p className="section-subtitle">
            Accept new assignments, update progress, and monitor deadlines
          </p>
        </div>

        <div className="filter-bar">
          <button
            type="button"
            className={`filter-btn ${viewMode === 'list' ? 'active' : ''}`}
            onClick={() => setViewMode('list')}
          >
            <ClipboardList size={15} />
            Work List
          </button>
          <button
            type="button"
            className={`filter-btn ${viewMode === 'urgency' ? 'active-red' : ''}`}
            onClick={() => setViewMode('urgency')}
          >
            <AlertOctagon size={15} />
            Urgency & Deadlines
          </button>
        </div>
      </div>

      {/* Officer-only allocation notice */}
      <div className="notice-banner blue">
        <Lock size={16} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          Work allocation is controlled solely by authorized department officers. Field workers can
          accept assigned jobs, start work, add remarks, and report completion or site issues, but
          cannot reassign jobs to other employees.
        </span>
      </div>

      {viewMode === 'urgency' ? (
        <>
          <div className="urgency-summary-grid">
            <div className="surface surface-compact">
              <div className="info-label">Overdue</div>
              <div className="kpi-value" style={{ color: 'var(--pm-danger)', fontSize: 26 }}>
                {summary.overdue}
              </div>
            </div>
            <div className="surface surface-compact">
              <div className="info-label">Due in 6 Hours</div>
              <div className="kpi-value" style={{ color: 'var(--pm-warning)', fontSize: 26 }}>
                {summary.approaching}
              </div>
            </div>
            <div className="surface surface-compact">
              <div className="info-label">Urgent (Open)</div>
              <div className="kpi-value" style={{ color: 'var(--pm-danger)', fontSize: 26 }}>
                {urgentList.length}
              </div>
            </div>
            <div className="surface surface-compact">
              <div className="info-label">High Priority</div>
              <div className="kpi-value" style={{ color: 'var(--pm-warning)', fontSize: 26 }}>
                {highList.length}
              </div>
            </div>
            <div className="surface surface-compact">
              <div className="info-label">Normal (Open)</div>
              <div className="kpi-value" style={{ color: 'var(--pm-success)', fontSize: 26 }}>
                {normalList.length}
              </div>
            </div>
          </div>

          {renderBucket(
            'Overdue Work Alerts',
            'Deadline has already passed compared to current local time',
            overdueList,
            'red'
          )}
          {renderBucket(
            'Approaching Deadlines',
            'Scheduled to finish within the next 6 hours',
            approachingList,
            'yellow'
          )}
          {renderBucket(
            'Urgent Priority Queue',
            'Immediate field attention required',
            urgentList,
            'red'
          )}
          {renderBucket(
            'High Priority Queue',
            'Complete within specified shift deadline',
            highList,
            'yellow'
          )}
          {renderBucket(
            'Normal Priority Queue',
            'Routine maintenance and regular complaints',
            normalList,
            'green'
          )}
        </>
      ) : (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <div className="search-wrap">
              <Search size={16} />
              <input
                type="search"
                className="form-input"
                placeholder="Search Work ID, Complaint ID, consumer, or area..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search assigned work"
              />
            </div>
          </div>

          <div className="filter-scroll" role="tablist" aria-label="Work status filters">
            {FILTERS.map((f) => {
              const activeClass =
                filter === f.key
                  ? f.key === 'Urgent' || f.key === 'Overdue'
                    ? 'active-red'
                    : f.key === 'Pending' || f.key === 'Accepted'
                    ? 'active-yellow'
                    : f.key === 'Completed'
                    ? 'active-green'
                    : 'active'
                  : '';
              return (
                <button
                  key={f.key}
                  type="button"
                  role="tab"
                  aria-selected={filter === f.key}
                  className={`filter-btn ${activeClass}`}
                  onClick={() => setFilter(f.key)}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {filteredWork.length === 0 ? (
            <div className="empty-state">
              <ClipboardList size={28} />
              <h3>No matching work orders</h3>
              <p>Try clearing your search term or selecting a different filter.</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setFilter('All Work');
                  setQuery('');
                }}
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="work-grid">
              {filteredWork.map((work) => (
                <WorkCard
                  key={work.id}
                  work={work}
                  onViewDetails={onViewDetails}
                  onAccept={onAccept}
                  onStart={onStart}
                  onConfirm={onConfirm}
                  onViewLocation={onViewLocation}
                />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
