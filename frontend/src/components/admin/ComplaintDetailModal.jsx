import { useState, useEffect } from 'react';
import { IconClose, IconCheckCircle, IconUsers, IconAlertTriangle } from './Icons.jsx';
import { SourceBadge } from './SourceBadge.jsx';
import { COMPLAINT_CATEGORIES, OFFICER_ROSTER } from '../../services/authorityDemoData.js';
import {
  evaluateDeadlineInfo,
  formatDateTime,
} from '../../utils/authority/calculations.js';

export function ComplaintDetailModal({
  complaint,
  divisions,
  slaConfig,
  permissions,
  onClose,
  onOverrideComplaint,
  onFieldWorkDone,
  onConsumerFeedback,
  onOfficerReview,
  onViewConsumer,
}) {
  const [ovType, setOvType] = useState('');
  const [ovPriority, setOvPriority] = useState('High');
  const [ovOffice, setOvOffice] = useState('');
  const [ovHours, setOvHours] = useState('');
  const [ovReason, setOvReason] = useState('');
  const [ovError, setOvError] = useState('');

  const [reviewOfficerId, setReviewOfficerId] = useState('EMP-003');
  const [reviewNote, setReviewNote] = useState('');

  useEffect(() => {
    if (complaint) {
      setOvType(complaint.prediction?.predictedType || complaint.uiCategory);
      setOvPriority(complaint.priority);
      setOvOffice(complaint.prediction?.assignedOffice || complaint.subDivision);
      setOvHours(String(complaint.expectedHours ?? ''));
      setOvReason('');
      setOvError('');
      setReviewOfficerId(complaint.assignedOfficerId || 'EMP-003');
      setReviewNote('');
    }
  }, [complaint]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!complaint) return null;

  const pred = complaint.prediction || {};
  const deadlineInfo = evaluateDeadlineInfo(complaint, slaConfig);
  const statusTone =
    complaint.status === 'Resolved'
      ? 'green'
      : complaint.status === 'Under Review'
      ? 'yellow'
      : complaint.priority === 'Critical' || pred.safetyLane
      ? 'red'
      : 'yellow';

  const handleOverride = async (e) => {
    e.preventDefault();
    if (!ovReason.trim()) {
      setOvError('A reason is required to override the model estimate.');
      return;
    }
    setOvError('');
    try {
      await onOverrideComplaint(complaint.id, {
        predictedType: ovType,
        priority: ovPriority,
        assignedOffice: ovOffice,
        expectedHours: Number(ovHours) || complaint.expectedHours,
        reason: ovReason.trim(),
      });
      setOvReason('');
    } catch (err) {
      setOvError(err.message || 'Override failed.');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Complaint triage details">
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="mono" style={{ fontSize: 12, color: 'var(--accent-blue)', fontWeight: 700 }}>
                {complaint.id}
              </span>
              <span className={`status-text ${statusTone}`}>
                <span className={`status-square ${statusTone}`} />
                {complaint.status}
              </span>
              {pred.safetyLane && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 6,
                    background: 'color-mix(in srgb, var(--pm-danger) 20%, transparent)',
                    border: '1px solid var(--pm-danger)',
                    color: 'var(--pm-text)',
                  }}
                >
                  Safety-lane
                </span>
              )}
              {pred.clusterCount >= 3 && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    padding: '2px 8px',
                    borderRadius: 6,
                    background: 'color-mix(in srgb, var(--pm-warning) 16%, transparent)',
                    border: '1px solid var(--status-yellow-border)',
                    color: 'var(--pm-accent-2)',
                  }}
                >
                  Possible outage cluster ({pred.clusterCount})
                </span>
              )}
              <SourceBadge source={pred.source || 'mock'} compact />
            </div>

            <h2 style={{ fontSize: 19, marginTop: 6 }}>{pred.predictedType || complaint.uiCategory}</h2>
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
              {complaint.consumerAlias} · {complaint.divisionName} · {complaint.transformerId} · Channel: {complaint.channel || 'Web/App'}
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-icon" onClick={onClose} aria-label="Close">
            <IconClose size={16} />
          </button>
        </div>

        <div className="modal-body">
          {/* Prediction & Rule Metrics */}
          <div className="kv-grid">
            <div>
              <div className="kv-label">Model Confidence</div>
              <div className="kv-value mono">
                {pred.confidence != null ? `${Math.round(pred.confidence * 100)}%` : '—'}
              </div>
            </div>
            <div>
              <div className="kv-label">Assigned Office</div>
              <div className="kv-value">{pred.assignedOffice || complaint.subDivision}</div>
            </div>
            <div>
              <div className="kv-label">Priority Score / Tier</div>
              <div className="kv-value mono" style={{ color: complaint.priority === 'Critical' ? 'var(--pm-danger)' : 'var(--accent-blue)' }}>
                {complaint.priorityScore} · {complaint.priority}
              </div>
            </div>
            <div>
              <div className="kv-label">Expected vs Target Time</div>
              <div className="kv-value mono">
                {complaint.expectedHours}h / {complaint.targetHours}h
              </div>
            </div>
            <div>
              <div className="kv-label">Predicted Impact</div>
              <div className="kv-value mono">{pred.predictedImpactMeters || 1} meters</div>
            </div>
            <div>
              <div className="kv-label">Target Rule Check</div>
              <div className="kv-value" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span className={`status-text ${deadlineInfo.mayExceedTarget ? 'red' : 'green'}`}>
                  {deadlineInfo.mayExceedTarget ? 'may exceed target time' : deadlineInfo.label}
                </span>
                <SourceBadge source="rule" compact />
              </div>
            </div>
          </div>

          <div style={{ padding: 13, borderRadius: 11, background: 'color-mix(in srgb, var(--pm-sidebar-bg) 55%, transparent)', border: '1px solid var(--border-divider)', marginBottom: 16 }}>
            <div className="kv-label" style={{ marginBottom: 4 }}>Description & Critical Facility</div>
            <p style={{ fontSize: 13.5, color: 'var(--text-primary)' }}>{complaint.description}</p>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 6 }}>
              Critical Facility: <strong>{complaint.criticalFacility || 'None'}</strong> · Area: {complaint.areaType} · Tariff: {complaint.tariffCategory}
            </div>
          </div>

          {/* Top Reasons */}
          <div style={{ marginBottom: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <h3 style={{ fontSize: 14 }}>Top Reasons</h3>
              <SourceBadge source={pred.source || 'mock'} compact />
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 4 }}>
              {(pred.topReasons || []).map((reason, idx) => (
                <li key={idx}>{reason}</li>
              ))}
            </ul>
          </div>

          {/* Dual Confirmation Closure Panel */}
          <div style={{ padding: 14, borderRadius: 12, background: 'color-mix(in srgb, var(--pm-sidebar-bg) 65%, transparent)', border: '1px solid var(--border-strong)', marginBottom: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
              <div>
                <h3 style={{ fontSize: 14.5 }}>Dual-Confirmation Closure</h3>
                <p style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                  Status becomes <strong>Resolved</strong> only when BOTH Field Worker &amp; Consumer confirm.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 12, fontSize: 12 }}>
                <span className={`status-text ${complaint.fieldWorkerConfirmed ? 'green' : 'muted'}`}>
                  Field: {complaint.fieldWorkerConfirmed ? 'Work done' : 'Pending'}
                </span>
                <span className={`status-text ${complaint.consumerConfirmed ? 'green' : 'muted'}`}>
                  Consumer: {complaint.consumerConfirmed ? 'Solved' : 'Pending'}
                </span>
              </div>
            </div>

            {complaint.status !== 'Resolved' && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {permissions.fieldWorkDone && !complaint.fieldWorkerConfirmed && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onFieldWorkDone(complaint.id)}
                  >
                    <IconCheckCircle size={14} />
                    Field Worker: Work done
                  </button>
                )}
                {permissions.consumerConfirm && !complaint.consumerConfirmed && (
                  <>
                    <button
                      type="button"
                      className="btn btn-success btn-sm"
                      onClick={() => onConsumerFeedback(complaint.id, 'solved')}
                    >
                      Consumer: Solved
                    </button>
                    <button
                      type="button"
                      className="btn btn-warning btn-sm"
                      onClick={() => onConsumerFeedback(complaint.id, 'not_fixed')}
                    >
                      <IconAlertTriangle size={13} />
                      Consumer: Not fixed
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Officer Review Actions when Under Review */}
            {complaint.status === 'Under Review' && permissions.manageComplaints && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border-divider)' }}>
                <div className="kv-label" style={{ marginBottom: 6 }}>Officer Decision (Under Review)</div>
                <div className="form-grid" style={{ marginBottom: 8 }}>
                  <div className="form-field">
                    <select
                      className="select"
                      value={reviewOfficerId}
                      onChange={(e) => setReviewOfficerId(e.target.value)}
                      aria-label="Select officer to reassign"
                    >
                      {Object.entries(OFFICER_ROSTER).map(([id, name]) => (
                        <option key={id} value={id}>{name} ({id})</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <input
                      className="input"
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="Review note (optional)"
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-success btn-sm"
                    onClick={() => onOfficerReview(complaint.id, { action: 'accept', reason: reviewNote })}
                  >
                    Accept &amp; Close
                  </button>
                  <button
                    type="button"
                    className="btn btn-warning btn-sm"
                    onClick={() => onOfficerReview(complaint.id, { action: 'reopen', reason: reviewNote })}
                  >
                    Reopen
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      onOfficerReview(complaint.id, {
                        action: 'reassign',
                        assignedOfficerId: reviewOfficerId,
                        reason: reviewNote,
                      })
                    }
                  >
                    Reassign
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Override Model Estimate (Reason REQUIRED) */}
          {permissions.overridePredictions && (
            <form onSubmit={handleOverride} style={{ marginBottom: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <h3 style={{ fontSize: 14.5 }}>Override Estimate (Reason Required)</h3>
                <SourceBadge source="rule" compact />
              </div>

              <div className="form-grid">
                <div className="form-field">
                  <label className="form-label" htmlFor="ov-type">Predicted Type</label>
                  <select id="ov-type" className="select" value={ovType} onChange={(e) => setOvType(e.target.value)}>
                    {[ovType, ...COMPLAINT_CATEGORIES]
                      .filter((v, i, a) => v && a.indexOf(v) === i)
                      .map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="ov-pri">Priority Tier</label>
                  <select id="ov-pri" className="select" value={ovPriority} onChange={(e) => setOvPriority(e.target.value)}>
                    {['Critical', 'High', 'Medium', 'Low'].map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="ov-office">Assigned Office</label>
                  <select id="ov-office" className="select" value={ovOffice} onChange={(e) => setOvOffice(e.target.value)}>
                    {divisions.map((d) => (
                      <option key={d.id} value={d.subDivision}>{d.subDivision}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="ov-hours">Expected Hours</label>
                  <input
                    id="ov-hours"
                    type="number"
                    step="0.5"
                    min="0.5"
                    className="input mono"
                    value={ovHours}
                    onChange={(e) => setOvHours(e.target.value)}
                  />
                </div>
                <div className="form-field full">
                  <label className="form-label" htmlFor="ov-reason">Override Reason (required)</label>
                  <input
                    id="ov-reason"
                    className="input"
                    value={ovReason}
                    onChange={(e) => setOvReason(e.target.value)}
                    placeholder="Explain why a human officer is overriding this estimate..."
                  />
                  {ovError && (
                    <span style={{ fontSize: 12, color: 'var(--pm-danger)' }} role="alert">{ovError}</span>
                  )}
                </div>
              </div>
              <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm">Apply Override</button>
              </div>
            </form>
          )}

          {/* Override History */}
          {(complaint.overrideHistory || []).length > 0 && (
            <div style={{ marginBottom: 18 }}>
              <h3 style={{ fontSize: 14, marginBottom: 8 }}>Override History</h3>
              <div className="alert-list">
                {complaint.overrideHistory.map((ov, idx) => (
                  <div key={idx} className="alert-row">
                    <div className="alert-row-main">
                      <div className="alert-row-title">
                        {ov.previousPriority} → {ov.newPriority} · {ov.previousExpectedHours}h → {ov.newExpectedHours}h
                      </div>
                      <div className="alert-row-sub">
                        {formatDateTime(ov.timestamp)} · {ov.actor} · Reason: {ov.reason}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* History Timeline */}
          <div>
            <h3 style={{ fontSize: 14, marginBottom: 10 }}>Audit Timeline</h3>
            <div className="timeline">
              {(complaint.history || []).map((entry, idx) => (
                <div key={idx} className="timeline-item">
                  <div className="timeline-title">{entry.action}</div>
                  <div className="timeline-meta">
                    {formatDateTime(entry.timestamp)} · {entry.actor}
                  </div>
                  {entry.note && <div className="timeline-note">{entry.note}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onViewConsumer(complaint.consumerId)}
          >
            <IconUsers size={15} />
            View {complaint.consumerAlias}
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
