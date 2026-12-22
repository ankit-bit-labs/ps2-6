import { useState } from 'react';
import {
  X,
  Phone,
  MapPin,
  Play,
  ThumbsUp,
  ShieldCheck,
  MessageSquarePlus,
  Send,
  UserCheck,
} from 'lucide-react';
import {
  formatDateTime,
  getTimeRemainingLabel,
  isWorkOverdue,
  isWorkApproaching,
} from '../../utils/fieldWorkerWorkUtils.js';
import { PriorityText, StatusText } from './FieldWorkerWorkCard.jsx';

export default function WorkDetailModal({
  work,
  onClose,
  onAccept,
  onStart,
  onAddRemark,
  onConfirm,
  onViewLocation,
  onInformDepartment,
}) {
  const [remarkText, setRemarkText] = useState('');

  if (!work) return null;

  const overdue = isWorkOverdue(work);
  const approaching = isWorkApproaching(work);

  const handleSubmitRemark = (e) => {
    e.preventDefault();
    const cleaned = remarkText.trim();
    if (!cleaned) return;
    onAddRemark(work.id, cleaned);
    setRemarkText('');
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="work-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="sheet-handle" />
        <div className="modal-header">
          <div>
            <div className="meta-row" style={{ marginBottom: 2 }}>
              <span className="mono" style={{ color: 'var(--pm-info)', fontWeight: 600 }}>
                {work.id}
              </span>
              <span className="meta-sep">·</span>
              <span className="mono">{work.complaintId}</span>
            </div>
            <h2 id="work-detail-title" style={{ fontSize: 18 }}>
              {work.category}
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn icon-btn-bordered"
            onClick={onClose}
            aria-label="Close work details"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              gap: 10,
              alignItems: 'center',
            }}
          >
            <PriorityText priority={work.priority} />
            <StatusText status={work.status} />
            <span
              className="tabular"
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: overdue ? 'var(--pm-danger)' : approaching ? 'var(--pm-warning)' : 'var(--pm-border)',
              }}
            >
              {getTimeRemainingLabel(work.deadline, work.status)}
            </span>
          </div>

          <p style={{ color: 'var(--pm-text)', lineHeight: 1.6 }}>{work.description}</p>

          <div className="notice-banner blue">
            <UserCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong style={{ display: 'block', marginBottom: 3, color: 'var(--pm-sidebar-text-active)' }}>
                Supervisor Instructions · {work.assignedOfficer}
              </strong>
              <span>{work.instructions}</span>
            </div>
          </div>

          <div className="info-grid">
            <div className="info-item">
              <div className="info-label">Consumer Name</div>
              <div className="info-value">{work.consumerName}</div>
            </div>
            <div className="info-item">
              <div className="info-label">Consumer Registration No.</div>
              <div className="info-value mono">{work.consumerRegNo}</div>
            </div>
            <div className="info-item">
              <div className="info-label">Consumer Contact</div>
              <div className="info-value mono">
                <a href={`tel:${work.consumerContact}`} style={{ color: 'var(--pm-info)' }}>
                  <Phone size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                  {work.consumerContact}
                </a>
              </div>
            </div>
            <div className="info-item">
              <div className="info-label">Complaint Location</div>
              <div className="info-value">
                {work.location} ({work.areaName})
              </div>
            </div>
            <div className="info-item">
              <div className="info-label">Division / Subdivision</div>
              <div className="info-value">
                {work.division} · {work.subdivision}
              </div>
            </div>
            <div className="info-item">
              <div className="info-label">Deadline</div>
              <div className="info-value tabular">{formatDateTime(work.deadline)}</div>
            </div>
          </div>

          {work.completion && (
            <div className="confirm-banner">
              <strong style={{ color: 'var(--pm-success)' }}>
                {work.status === 'Completed'
                  ? 'Work Completion Confirmed'
                  : 'Unable to Complete Report'}
              </strong>
              <span style={{ fontSize: 13, color: 'var(--pm-text)' }}>
                Recorded: {formatDateTime(work.completion.completedAt)}
              </span>
              {work.completion.workPerformed && (
                <p style={{ fontSize: 13, color: 'var(--pm-sidebar-text-active)' }}>
                  <strong>Action:</strong> {work.completion.workPerformed}
                </p>
              )}
              {work.completion.unableReason && (
                <p style={{ fontSize: 13, color: 'var(--pm-text)' }}>
                  <strong>Reason:</strong> {work.completion.unableReason}
                </p>
              )}
              {work.completion.remarks && (
                <p style={{ fontSize: 13, color: 'var(--pm-text-soft)' }}>
                  <strong>Remarks:</strong> {work.completion.remarks}
                </p>
              )}
              {(work.completion.beforePhoto || work.completion.afterPhoto) && (
                <div className="record-thumbs">
                  {work.completion.beforePhoto && (
                    <img
                      src={work.completion.beforePhoto}
                      alt="Before work site"
                      className="record-thumb"
                    />
                  )}
                  {work.completion.afterPhoto && (
                    <img
                      src={work.completion.afterPhoto}
                      alt="After work site"
                      className="record-thumb"
                    />
                  )}
                </div>
              )}
            </div>
          )}

          {/* Remarks & Progress Updates */}
          <div>
            <h3 style={{ fontSize: 15, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
              <MessageSquarePlus size={16} color="var(--pm-info)" />
              Work Remarks & Updates ({work.remarks.length})
            </h3>
            {work.remarks.length === 0 ? (
              <p className="form-hint" style={{ marginBottom: 12 }}>
                No remarks recorded yet. Add a progress note below.
              </p>
            ) : (
              <div className="divider-list" style={{ marginBottom: 12 }}>
                {work.remarks.map((rmk) => (
                  <div key={rmk.id} className="divider-item">
                    <div className="meta-row" style={{ marginBottom: 3 }}>
                      <strong style={{ color: 'var(--pm-sidebar-text-active)', fontSize: 13 }}>{rmk.author}</strong>
                      <span className="meta-sep">·</span>
                      <span className="tabular">{formatDateTime(rmk.time)}</span>
                    </div>
                    <p style={{ fontSize: 13, color: 'var(--pm-text-soft)' }}>{rmk.text}</p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmitRemark} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="text"
                className="form-input"
                style={{ flex: 1, minWidth: 200 }}
                placeholder="Add field remark or progress note..."
                value={remarkText}
                onChange={(e) => setRemarkText(e.target.value)}
                aria-label="Add work remark"
              />
              <button type="submit" className="btn btn-secondary">
                <Send size={15} />
                Add Note
              </button>
            </form>
          </div>
        </div>

        <div className="modal-footer">
          {work.status === 'Assigned' && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onAccept(work.id)}
            >
              <ThumbsUp size={15} />
              Accept Assignment
            </button>
          )}
          {work.status === 'Accepted' && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onStart(work.id)}
            >
              <Play size={15} />
              Start Work
            </button>
          )}
          {work.status !== 'Completed' && (
            <button
              type="button"
              className="btn btn-success"
              onClick={() => {
                onClose();
                onConfirm(work.id);
              }}
            >
              <ShieldCheck size={15} />
              Confirm Completion
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              onClose();
              onViewLocation(work.id);
            }}
          >
            <MapPin size={15} />
            Open Map
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              onClose();
              onInformDepartment(work.id);
            }}
          >
            Inform Dept
          </button>
        </div>
      </div>
    </div>
  );
}
