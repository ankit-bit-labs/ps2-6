import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  LifeBuoy,
  MapPin,
  Megaphone,
  ShieldCheck,
} from 'lucide-react';
import { HERO_SUBSTATION_URL, DEFAULT_AVATAR_URL } from '../../services/fieldWorkerSeedData.js';
import {
  calculateWorkSummary,
  formatDateTime,
  formatTodayLabel,
  getTimeRemainingLabel,
  isWorkOpen,
  isWorkOverdue,
} from '../../utils/fieldWorkerWorkUtils.js';
import { PriorityText } from '../../components/ps6/FieldWorkerWorkCard.jsx';

export default function HomePage({
  profile,
  workOrders,
  messages,
  onNavigate,
  onViewWorkDetails,
  onViewLocation,
  onAcceptWork,
  onStartWork,
  onOpenConfirm,
}) {
  const summary = calculateWorkSummary(workOrders);
  const urgentTasks = workOrders
    .filter((w) => (w.priority === 'URGENT' || isWorkOverdue(w)) && isWorkOpen(w))
    .slice(0, 4);
  const recentMessages = messages.slice(0, 4);
  const unreadMessages = messages.filter((m) => !m.read).length;

  return (
    <>
      {/* Welcome Hero Banner */}
      <section className="hero-banner" aria-label="Worker welcome panel">
        <img
          src={HERO_SUBSTATION_URL}
          alt="Electrical distribution substation at twilight"
          className="hero-banner-img"
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
        <div className="hero-banner-scrim" aria-hidden="true" />
        <div className="hero-banner-body">
          <div className="hero-worker-row">
            <img
              src={profile.profilePhoto || DEFAULT_AVATAR_URL}
              alt={profile.fullName}
              className="hero-avatar"
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.src = DEFAULT_AVATAR_URL;
              }}
            />
            <div>
              <p className="hero-date">{formatTodayLabel()}</p>
              <h1 className="hero-greeting">Welcome back, {profile.fullName}</h1>
              <div className="meta-row" style={{ marginTop: 6, color: 'var(--pm-text)' }}>
                <span className="mono">{profile.employeeId}</span>
                <span className="meta-sep">·</span>
                <span>{profile.designation}</span>
                <span className="meta-sep">·</span>
                <span>{profile.assignedDivision}</span>
                <span className="meta-sep">·</span>
                <span>{profile.workArea}</span>
              </div>
            </div>
          </div>

          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate('work', { filter: 'All Work' })}
            >
              View Assigned Work
              <ArrowRight size={16} />
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onNavigate('report')}
            >
              Inform Department
            </button>
          </div>
        </div>
      </section>

      {/* Auto-Calculated Work Summary Cards */}
      <section aria-label="Work summary metrics">
        <div className="kpi-grid">
          <button
            type="button"
            className="kpi-card"
            onClick={() => onNavigate('work', { filter: 'All Work' })}
          >
            <div className="kpi-top">
              <span>Total Assigned Work</span>
              <ClipboardList size={18} color="var(--pm-info)" aria-hidden="true" />
            </div>
            <div className="kpi-value" style={{ color: 'var(--pm-sidebar-text-active)' }}>
              {summary.total}
            </div>
            <div className="kpi-foot">{summary.assigned} awaiting acceptance</div>
          </button>

          <button
            type="button"
            className="kpi-card"
            onClick={() => onNavigate('work', { filter: 'Completed' })}
          >
            <div className="kpi-top">
              <span>Completed Work</span>
              <CheckCircle2 size={18} color="var(--pm-success)" aria-hidden="true" />
            </div>
            <div className="kpi-value" style={{ color: 'var(--pm-success)' }}>
              {summary.completed}
            </div>
            <div className="kpi-foot">Confirmed by field staff</div>
          </button>

          <button
            type="button"
            className="kpi-card"
            onClick={() => onNavigate('work', { filter: 'Pending' })}
          >
            <div className="kpi-top">
              <span>Pending Work</span>
              <Clock size={18} color="var(--pm-warning)" aria-hidden="true" />
            </div>
            <div className="kpi-value" style={{ color: 'var(--pm-warning)' }}>
              {summary.pending}
            </div>
            <div className="kpi-foot">{summary.inProgress} currently in progress</div>
          </button>

          <button
            type="button"
            className="kpi-card"
            onClick={() => onNavigate('work', { filter: 'Urgent' })}
          >
            <div className="kpi-top">
              <span>Urgent Work</span>
              <AlertOctagon size={18} color="var(--pm-danger)" aria-hidden="true" />
            </div>
            <div className="kpi-value" style={{ color: 'var(--pm-danger)' }}>
              {summary.urgent}
            </div>
            <div className="kpi-foot">{summary.overdue} overdue alert(s)</div>
          </button>
        </div>
      </section>

      {/* Urgency Priority Levels Reference */}
      <section className="surface" aria-label="Priority levels overview">
        <div className="section-header" style={{ marginBottom: 12 }}>
          <div>
            <h2 className="section-title">Work Priority Levels</h2>
            <p className="section-subtitle">
              Automatic overdue tracking based on current local date and time
            </p>
          </div>
          <button
            type="button"
            className="btn-text"
            onClick={() => onNavigate('work', { viewMode: 'urgency' })}
          >
            Open Deadline Monitor
          </button>
        </div>
        <div className="priority-legend">
          <div className="priority-item">
            <span className="state-text state-urgent">
              <AlertOctagon size={15} />
              Red – Urgent
            </span>
            <p>Immediate attention required. Safety or major supply impact.</p>
          </div>
          <div className="priority-item">
            <span className="state-text state-high">
              <AlertTriangle size={15} />
              Yellow – High Priority
            </span>
            <p>Complete strictly within the specified department deadline.</p>
          </div>
          <div className="priority-item">
            <span className="state-text state-normal">
              <CheckCircle2 size={15} />
              Green – Normal
            </span>
            <p>Regular scheduled maintenance or standard consumer complaint.</p>
          </div>
        </div>
      </section>

      {/* Main Split: Urgent Work & Important Messages */}
      <section className="home-split">
        <div className="surface">
          <div className="section-header">
            <div>
              <h2 className="section-title">Urgent & Overdue Work</h2>
              <p className="section-subtitle">
                Requires immediate field action before other tasks
              </p>
            </div>
            <button
              type="button"
              className="btn-text"
              onClick={() => onNavigate('work', { filter: 'Urgent' })}
            >
              See all urgent
            </button>
          </div>

          {urgentTasks.length === 0 ? (
            <div className="empty-state">
              <CheckCircle2 size={26} color="var(--pm-success)" />
              <h3>No urgent complaints open</h3>
              <p>All high-risk or overdue tasks are resolved.</p>
            </div>
          ) : (
            <div className="divider-list">
              {urgentTasks.map((work) => {
                const overdue = isWorkOverdue(work);
                return (
                  <div key={work.id} className="divider-item">
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        gap: 8,
                        marginBottom: 4,
                      }}
                    >
                      <div className="meta-row">
                        <span className="mono" style={{ color: 'var(--pm-text)', fontWeight: 600 }}>
                          {work.id}
                        </span>
                        <span className="meta-sep">·</span>
                        <span>{work.areaName}</span>
                      </div>
                      <PriorityText priority={work.priority} />
                    </div>

                    <h3 style={{ fontSize: 15, marginBottom: 4 }}>{work.category}</h3>
                    <p style={{ fontSize: 13, color: 'var(--pm-text-soft)', marginBottom: 8 }}>
                      {work.consumerName} · {work.location}
                    </p>

                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
                      <span
                        className="tabular"
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: overdue ? 'var(--pm-danger)' : 'var(--pm-warning)',
                        }}
                      >
                        <Clock size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
                        {getTimeRemainingLabel(work.deadline, work.status)} · {work.status}
                      </span>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {work.status === 'Assigned' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onAcceptWork(work.id)}
                          >
                            Accept
                          </button>
                        )}
                        {work.status === 'Accepted' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onStartWork(work.id)}
                          >
                            Start
                          </button>
                        )}
                        {work.status === 'In Progress' && (
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            onClick={() => onOpenConfirm(work.id)}
                          >
                            Confirm
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onViewLocation(work.id)}
                        >
                          Map
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onViewWorkDetails(work.id)}
                        >
                          Details
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Important Messages Preview */}
        <div className="surface">
          <div className="section-header">
            <div>
              <h2 className="section-title">Important Messages</h2>
              <p className="section-subtitle">
                {unreadMessages} unread department{' '}
                {unreadMessages === 1 ? 'announcement' : 'announcements'}
              </p>
            </div>
            <button
              type="button"
              className="btn-text"
              onClick={() => onNavigate('messages')}
            >
              All messages
            </button>
          </div>

          <div className="divider-list">
            {recentMessages.map((msg) => (
              <button
                key={msg.id}
                type="button"
                onClick={() => onNavigate('messages')}
                className={`divider-item ${!msg.read ? 'unread-row' : ''}`}
                style={{ width: '100%', textAlign: 'left', display: 'block' }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    gap: 6,
                    marginBottom: 4,
                  }}
                >
                  <PriorityText priority={msg.priority} />
                  <span className="tabular" style={{ fontSize: 12, color: 'var(--pm-muted)' }}>
                    {formatDateTime(msg.timestamp)}
                  </span>
                </div>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--pm-sidebar-text-active)', marginBottom: 3 }}>
                  {msg.title}
                </div>
                <div className="meta-row">
                  <span>{msg.category}</span>
                  {!msg.read && (
                    <>
                      <span className="meta-sep">·</span>
                      <span style={{ color: 'var(--pm-info)', fontWeight: 600 }}>Unread</span>
                    </>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Quick Outdoor Actions */}
      <section aria-label="Quick field actions">
        <div className="quick-grid">
          <button
            type="button"
            className="quick-tile"
            onClick={() => onNavigate('location')}
          >
            <MapPin size={18} color="var(--pm-info)" />
            Complaint Locations
          </button>
          <button
            type="button"
            className="quick-tile"
            onClick={() => onNavigate('confirm')}
          >
            <ShieldCheck size={18} color="var(--pm-success)" />
            Confirm Completed
          </button>
          <button
            type="button"
            className="quick-tile"
            onClick={() => onNavigate('report')}
          >
            <Megaphone size={18} color="var(--pm-warning)" />
            Inform Department
          </button>
          <button
            type="button"
            className="quick-tile"
            onClick={() => onNavigate('support')}
          >
            <LifeBuoy size={18} color="var(--pm-border)" />
            Help & Support
          </button>
        </div>
      </section>
    </>
  );
}
