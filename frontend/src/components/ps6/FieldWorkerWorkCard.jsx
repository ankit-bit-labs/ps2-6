import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Play,
  ThumbsUp,
  Eye,
  ShieldCheck,
} from 'lucide-react';
import {
  formatDateTime,
  getPriorityMeta,
  getStatusMeta,
  getTimeRemainingLabel,
  isWorkOverdue,
  isWorkApproaching,
} from '../../utils/fieldWorkerWorkUtils.js';

export function PriorityText({ priority }) {
  const meta = getPriorityMeta(priority);
  const Icon =
    priority === 'URGENT'
      ? AlertOctagon
      : priority === 'HIGH'
      ? AlertTriangle
      : CheckCircle2;
  return (
    <span className={`state-text ${meta.className}`}>
      <Icon size={14} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function StatusText({ status }) {
  const meta = getStatusMeta(status);
  return <span className={`state-text ${meta.className}`}>{meta.label}</span>;
}

export default function WorkCard({
  work,
  onViewDetails,
  onAccept,
  onStart,
  onConfirm,
  onViewLocation,
}) {
  const overdue = isWorkOverdue(work);
  const approaching = isWorkApproaching(work);
  const remaining = getTimeRemainingLabel(work.deadline, work.status);

  return (
    <article
      className={`work-card ${work.priority === 'URGENT' && work.status !== 'Completed' ? 'urgent' : ''} ${
        overdue ? 'overdue' : ''
      }`}
    >
      <div className="work-card-head">
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="meta-row" style={{ marginBottom: 4 }}>
            <span className="mono" style={{ color: 'var(--pm-text-soft)', fontWeight: 600 }}>
              {work.id}
            </span>
            <span className="meta-sep">·</span>
            <span className="mono">{work.complaintId}</span>
            <span className="meta-sep">·</span>
            <span>{work.consumerRegNo}</span>
          </div>
          <h3 className="work-card-title">{work.category}</h3>
        </div>
        <PriorityText priority={work.priority} />
      </div>

      <p className="work-card-desc">{work.description}</p>

      <div className="work-kv-grid">
        <div>
          <div className="work-kv-label">Consumer</div>
          <div className="work-kv-value">{work.consumerName}</div>
        </div>
        <div>
          <div className="work-kv-label">Contact</div>
          <div className="work-kv-value mono">
            <a href={`tel:${work.consumerContact}`} style={{ color: 'var(--pm-info)' }}>
              <Phone size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
              {work.consumerContact}
            </a>
          </div>
        </div>
        <div>
          <div className="work-kv-label">Location</div>
          <div className="work-kv-value">{work.location}</div>
        </div>
        <div>
          <div className="work-kv-label">Status</div>
          <div className="work-kv-value">
            <StatusText status={work.status} />
          </div>
        </div>
        <div>
          <div className="work-kv-label">Assigned Date</div>
          <div className="work-kv-value tabular">{formatDateTime(work.assignedDate)}</div>
        </div>
        <div>
          <div className="work-kv-label">Deadline</div>
          <div
            className="work-kv-value tabular"
            style={{
              color: overdue ? 'var(--pm-danger)' : approaching ? 'var(--pm-warning)' : 'var(--pm-sidebar-text-active)',
            }}
          >
            {formatDateTime(work.deadline)}
            <div style={{ fontSize: 12, fontWeight: 600, marginTop: 2 }}>
              <Clock size={11} style={{ verticalAlign: '-1px', marginRight: 4 }} />
              {remaining}
            </div>
          </div>
        </div>
      </div>

      <div className="work-card-actions">
        {work.status === 'Assigned' && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onAccept(work.id)}
          >
            <ThumbsUp size={15} />
            Accept Work
          </button>
        )}

        {work.status === 'Accepted' && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onStart(work.id)}
          >
            <Play size={15} />
            Start Work
          </button>
        )}

        {(work.status === 'In Progress' || work.status === 'Accepted') && (
          <button
            type="button"
            className="btn btn-success btn-sm"
            onClick={() => onConfirm(work.id)}
          >
            <ShieldCheck size={15} />
            Confirm Done
          </button>
        )}

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onViewLocation(work.id)}
        >
          <MapPin size={15} />
          Location
        </button>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onViewDetails(work.id)}
        >
          <Eye size={15} />
          Details
        </button>
      </div>
    </article>
  );
}
