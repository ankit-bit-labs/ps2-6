import { useState, useMemo } from 'react';
import { IconAlertTriangle, IconCheckCircle, IconBolt, IconClock } from '../../components/admin/Icons.jsx';
import { SourceBadge } from '../../components/admin/SourceBadge.jsx';
import {
  COMPLAINT_CATEGORIES,
  CRITICAL_FACILITY_OPTIONS,
} from '../../services/authorityDemoData.js';
import { formatDateTime } from '../../utils/authority/calculations.js';

const TRACKER_STEPS = [
  'Pending',
  'Verified',
  'Assigned',
  'In Progress',
  'Awaiting Confirmation',
  'Resolved',
];

export function ComplaintSubmitView({
  consumers,
  complaints,
  currentUser,
  onCreateComplaint,
  onConsumerFeedback,
  onOpenComplaint,
}) {
  const defaultConsumerId = currentUser?.consumerId || consumers[0]?.id || 'MTR-001';
  const [consumerId, setConsumerId] = useState(defaultConsumerId);
  const [uiCategory, setUiCategory] = useState(COMPLAINT_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [isFallenWireDanger, setIsFallenWireDanger] = useState(false);
  const [criticalFacility, setCriticalFacility] = useState('None');
  const [submitting, setSubmitting] = useState(false);
  const [lastSubmitted, setLastSubmitted] = useState(null);

  const selectedConsumer = useMemo(
    () => consumers.find((c) => c.id === consumerId) || consumers[0],
    [consumers, consumerId]
  );

  const myComplaints = useMemo(
    () => complaints.filter((c) => c.consumerId === selectedConsumer?.id),
    [complaints, selectedConsumer]
  );

  const submitPayload = async (isEmergency) => {
    setSubmitting(true);
    try {
      const record = await onCreateComplaint({
        consumerId: selectedConsumer.id,
        uiCategory: isEmergency ? 'Fallen Wire / Safety Danger' : uiCategory,
        description:
          description.trim() ||
          (isEmergency
            ? 'Emergency safety alert: fallen wire / immediate electrical danger reported (Demo).'
            : `${uiCategory} reported via Web/App channel.`),
        isFallenWireDanger: isEmergency || isFallenWireDanger,
        isEmergency,
        criticalFacility:
          criticalFacility !== 'None'
            ? criticalFacility
            : selectedConsumer.criticalFacility || 'None',
        channel: 'Web/App',
      });
      if (record) {
        setLastSubmitted(record);
        setDescription('');
        setIsFallenWireDanger(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitPayload(false);
  };

  const activeTrackerRecord = lastSubmitted
    ? complaints.find((c) => c.id === lastSubmitted.id) || lastSubmitted
    : null;

  return (
    <div className="animate-view">
      <div className="page-header">
        <div>
          <h1>Consumer Complaint Portal (Alias View)</h1>
          <p>
            Submit supply or safety complaints using your meter alias. Channel preset to <strong>Web/App</strong>.
          </p>
        </div>
        <button
          type="button"
          className="btn"
          style={{
            background: 'var(--pm-danger)',
            color: 'var(--pm-on-solid)',
            border: '1px solid var(--pm-danger)',
            boxShadow: '0 0 22px color-mix(in srgb, var(--pm-danger) 35%, transparent)',
            fontWeight: 700,
          }}
          disabled={submitting || !selectedConsumer}
          onClick={() => submitPayload(true)}
          data-testid="emergency-btn"
        >
          <IconAlertTriangle size={17} />
          Emergency: Fallen Wire / Danger
        </button>
      </div>

      <section className="grid-asymmetric">
        {/* Complaint Submission Form */}
        <form className="glass-card" onSubmit={handleSubmit}>
          <div className="card-header">
            <div>
              <h2 className="card-title">Submit a Complaint</h2>
              <p className="card-subtitle">Profile fields below are prefilled from your smart meter record (read-only)</p>
            </div>
            <span className="status-text blue">Channel: Web/App</span>
          </div>

          <div className="form-grid">
            <div className="form-field full">
              <label className="form-label" htmlFor="cform-meter">Meter Alias</label>
              <select
                id="cform-meter"
                className="select"
                value={consumerId}
                onChange={(e) => {
                  setConsumerId(e.target.value);
                  const found = consumers.find((c) => c.id === e.target.value);
                  setCriticalFacility(found?.criticalFacility || 'None');
                }}
              >
                {consumers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.alias} ({c.registrationNo}) — {c.divisionName}
                  </option>
                ))}
              </select>
            </div>

            {/* Prefilled read-only profile fields */}
            <div className="form-field">
              <label className="form-label">Circle (read-only)</label>
              <input className="input" value={selectedConsumer?.circle || ''} readOnly />
            </div>
            <div className="form-field">
              <label className="form-label">Division (read-only)</label>
              <input className="input" value={selectedConsumer?.divisionName || ''} readOnly />
            </div>
            <div className="form-field">
              <label className="form-label">Sub-Division (read-only)</label>
              <input className="input" value={selectedConsumer?.subDivision || ''} readOnly />
            </div>
            <div className="form-field">
              <label className="form-label">Section (read-only)</label>
              <input className="input" value={selectedConsumer?.section || ''} readOnly />
            </div>
            <div className="form-field">
              <label className="form-label">Rural / Urban (read-only)</label>
              <input className="input" value={selectedConsumer?.areaType || ''} readOnly />
            </div>
            <div className="form-field">
              <label className="form-label">Tariff Category (read-only)</label>
              <input className="input" value={selectedConsumer?.tariffCategory || ''} readOnly />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="cform-category">UI Category (10 options)</label>
              <select
                id="cform-category"
                className="select"
                value={uiCategory}
                onChange={(e) => setUiCategory(e.target.value)}
              >
                {COMPLAINT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="cform-critical">Critical Facility Flag (Demo registry)</label>
              <select
                id="cform-critical"
                className="select"
                value={criticalFacility}
                onChange={(e) => setCriticalFacility(e.target.value)}
              >
                {CRITICAL_FACILITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>

            <div className="form-field full">
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '11px 13px',
                  borderRadius: 10,
                  border: isFallenWireDanger ? '1px solid var(--pm-danger)' : '1px solid var(--border-subtle)',
                  background: isFallenWireDanger ? 'color-mix(in srgb, var(--pm-danger) 14%, transparent)' : 'color-mix(in srgb, var(--pm-sidebar-bg) 50%, transparent)',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: 600,
                  color: isFallenWireDanger ? 'var(--pm-text)' : 'var(--text-primary)',
                }}
              >
                <input
                  type="checkbox"
                  checked={isFallenWireDanger}
                  onChange={(e) => setIsFallenWireDanger(e.target.checked)}
                  style={{ width: 17, height: 17, accentColor: 'var(--pm-danger)' }}
                />
                <span>Urgent: Fallen wire / danger (routes to Safety lane immediately)</span>
              </label>
            </div>

            <div className="form-field full">
              <label className="form-label" htmlFor="cform-desc">Complaint Description (free text)</label>
              <textarea
                id="cform-desc"
                className="textarea"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe power outage, voltage issue, meter fault, or safety hazard..."
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <IconBolt size={15} />
              {submitting ? 'Submitting...' : 'Submit Complaint'}
            </button>
          </div>
        </form>

        {/* Live Post-Submit Triage Summary & Status Tracker */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {activeTrackerRecord ? (
            <div className="glass-card" style={{ borderColor: 'var(--border-strong)' }}>
              <div className="card-header" style={{ marginBottom: 12 }}>
                <div>
                  <div className="mono" style={{ fontSize: 11.5, color: 'var(--accent-blue)', fontWeight: 600 }}>
                    SUBMITTED · {activeTrackerRecord.id}
                  </div>
                  <h2 className="card-title" style={{ marginTop: 3 }}>
                    {activeTrackerRecord.prediction?.predictedType || activeTrackerRecord.uiCategory}
                  </h2>
                </div>
                <SourceBadge source={activeTrackerRecord.prediction?.source || 'mock'} compact />
              </div>

              <div className="kv-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                <div>
                  <div className="kv-label">Assigned Office</div>
                  <div className="kv-value">{activeTrackerRecord.prediction?.assignedOffice || activeTrackerRecord.subDivision}</div>
                </div>
                <div>
                  <div className="kv-label">Expected Time</div>
                  <div className="kv-value mono">{activeTrackerRecord.expectedHours} hours</div>
                </div>
                <div>
                  <div className="kv-label">Priority Tier</div>
                  <div className="kv-value" style={{ color: activeTrackerRecord.priority === 'Critical' ? 'var(--pm-danger)' : 'var(--accent-blue)' }}>
                    {activeTrackerRecord.priority} (score {activeTrackerRecord.priorityScore})
                  </div>
                </div>
                <div>
                  <div className="kv-label">Lane</div>
                  <div className="kv-value">
                    {activeTrackerRecord.prediction?.safetyLane ? 'Safety-lane (Urgent)' : 'Standard queue'}
                  </div>
                </div>
              </div>

              <div style={{ marginBottom: 14 }}>
                <div className="kv-label" style={{ marginBottom: 6 }}>Status Tracker</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {TRACKER_STEPS.map((st, idx) => {
                    const currentIdx = TRACKER_STEPS.indexOf(activeTrackerRecord.status);
                    const reached = activeTrackerRecord.status === 'Under Review' ? idx === 0 : idx <= currentIdx;
                    return (
                      <span
                        key={st}
                        style={{
                          fontSize: 11,
                          padding: '4px 8px',
                          borderRadius: 6,
                          border: `1px solid ${reached ? 'color-mix(in srgb, var(--pm-info) 45%, transparent)' : 'var(--border-divider)'}`,
                          background: reached ? 'color-mix(in srgb, var(--pm-info) 16%, transparent)' : 'color-mix(in srgb, var(--pm-sidebar-bg) 50%, transparent)',
                          color: reached ? 'var(--pm-on-solid)' : 'var(--text-muted)',
                          fontWeight: reached ? 600 : 400,
                        }}
                      >
                        {st}
                      </span>
                    );
                  })}
                  {activeTrackerRecord.status === 'Under Review' && (
                    <span
                      style={{
                        fontSize: 11,
                        padding: '4px 8px',
                        borderRadius: 6,
                        border: '1px solid var(--status-yellow-border)',
                        background: 'var(--status-yellow-soft)',
                        color: 'var(--pm-accent-2)',
                        fontWeight: 600,
                      }}
                    >
                      Under Review
                    </span>
                  )}
                </div>
              </div>

              <div>
                <div className="kv-label" style={{ marginBottom: 6 }}>Top Reasons</div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {(activeTrackerRecord.prediction?.topReasons || []).map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="glass-card empty-state" style={{ padding: 28 }}>
              <IconClock size={26} />
              <h3>Ready to Submit</h3>
              <p>After submitting, predicted type, office, expected time, status tracker, and top reasons appear here.</p>
            </div>
          )}

          {/* Consumer Dual-Closure List */}
          <div className="glass-card">
            <div className="card-header" style={{ marginBottom: 12 }}>
              <div>
                <h2 className="card-title">My Complaints ({myComplaints.length})</h2>
                <p className="card-subtitle">Confirm &ldquo;Solved&rdquo; or &ldquo;Not fixed&rdquo; (Resolved requires both field & consumer confirmation)</p>
              </div>
            </div>

            {myComplaints.length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No complaints logged yet for {selectedConsumer?.alias}.</div>
            ) : (
              <div className="alert-list">
                {myComplaints.map((cmp) => (
                  <div key={cmp.id} className="alert-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                      <div className="alert-row-main">
                        <div className="alert-row-title">
                          <span className="mono">{cmp.id}</span> · {cmp.uiCategory}
                        </div>
                        <div className="alert-row-sub">
                          {formatDateTime(cmp.submissionDate)} · Field: {cmp.fieldWorkerConfirmed ? 'Work done' : 'Pending'} · Consumer: {cmp.consumerConfirmed ? 'Solved' : 'Pending'}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onOpenComplaint(cmp)}
                      >
                        {cmp.status}
                      </button>
                    </div>

                    {cmp.status !== 'Resolved' && (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          onClick={() => onConsumerFeedback(cmp.id, 'solved', selectedConsumer?.alias)}
                        >
                          <IconCheckCircle size={13} />
                          Solved
                        </button>
                        <button
                          type="button"
                          className="btn btn-warning btn-sm"
                          onClick={() => onConsumerFeedback(cmp.id, 'not_fixed', selectedConsumer?.alias)}
                        >
                          Not fixed
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
