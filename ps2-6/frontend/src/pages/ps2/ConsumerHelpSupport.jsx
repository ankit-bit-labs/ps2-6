import { useState, useRef, useMemo } from 'react';
import {
  UploadIcon,
  ChevronDownIcon,
  PhoneIcon,
  MailIcon,
  ClockIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  InfoIcon,
  HelpIcon,
  TrashIcon,
  EditIcon,
  WrenchIcon,
  ShieldIcon,
} from '../../components/ps2/ConsumerIcons.jsx';
import { FAQ_ITEMS, DEMO_CONTACTS } from '../../services/consumerInitialData.js';
import { formatDate } from '../../utils/consumerBilling.js';

const PRIORITY_OPTIONS = ['P1 - Critical', 'P2 - High', 'P3 - Normal', 'P4 - Low'];
const RISK_OPTIONS = ['High', 'Medium', 'Low'];
const SLA_OPTIONS = ['1 hr (Emergency SLA)', '4 hrs', '12 hrs', '16 hrs', '24 hrs', '36 hrs', '48 hrs'];

export default function HelpSupportPage({
  profile,
  divisions,
  transformers,
  employees,
  channels,
  tariffCategories,
  complaints,
  language,
  onSubmitComplaint,
  onOverrideTriage,
  onWorkerMarkDone,
  onConsumerSolved,
  onConsumerNotFixed,
  t,
}) {
  const [roleView, setRoleView] = useState('consumer'); // 'consumer' | 'agent' | 'worker'

  // Consumer complaint form state
  const [channel, setChannel] = useState(channels?.[0] || 'Web Portal');
  const [category, setCategory] = useState('voltageFluctuation');
  const [isFallenWire, setIsFallenWire] = useState(false);
  const [location, setLocation] = useState(profile.address || '');
  const [tariffCategory, setTariffCategory] = useState(profile.tariffCategory || 'LT-Domestic');
  const [transformerId, setTransformerId] = useState(profile.transformerId || 'DTR-101');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [attachmentName, setAttachmentName] = useState(null);
  const [attachmentPreview, setAttachmentPreview] = useState(null);
  const [formErrors, setFormErrors] = useState({});

  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedComplaint, setExpandedComplaint] = useState(complaints[0]?.id || null);
  const [openFaqId, setOpenFaqId] = useState(FAQ_ITEMS[0].id);

  // "Not fixed" inline reason prompt
  const [reopenTargetId, setReopenTargetId] = useState(null);
  const [reopenReason, setReopenReason] = useState('');

  // Agent Override inline state
  const [editingOverrideId, setEditingOverrideId] = useState(null);
  const [overrideDraft, setOverrideDraft] = useState({
    predictedType: '',
    priority: 'P2 - High',
    officeId: profile.divisionId || 'DIV-BBSR-01',
    assignedEmployeeId: 'EMP-202',
    resolutionTimeLabel: '12 hrs',
    breachRisk: 'Medium',
    overrideReason: '',
  });

  // Worker completion note
  const [workerNotes, setWorkerNotes] = useState({});
  const fileInputRef = useRef(null);

  const fieldWorkers = useMemo(
    () => employees.filter((e) => e.role === 'field_worker'),
    [employees]
  );

  const categoryOptions = [
    { key: 'fallenWire', label: 'Fallen wire (Urgent Safety)' },
    { key: 'meterNotWorking', label: t.support.categories.meterNotWorking },
    { key: 'incorrectReading', label: t.support.categories.incorrectReading },
    { key: 'billIssue', label: t.support.categories.billIssue },
    { key: 'powerOutage', label: t.support.categories.powerOutage },
    { key: 'voltageFluctuation', label: t.support.categories.voltageFluctuation },
    { key: 'connectionProblem', label: t.support.categories.connectionProblem },
    { key: 'other', label: t.support.categories.other },
  ];

  const getEmployeeLabel = (empId) => {
    const emp = employees.find((e) => e.id === empId);
    return emp ? `${emp.id} · ${emp.name}` : empId;
  };

  const getDivisionLabel = (divId) => {
    const div = divisions.find((d) => d.id === divId);
    return div ? `${div.id} · ${div.officeName}` : divId;
  };

  const filteredComplaints = useMemo(() => {
    if (statusFilter === 'all') return complaints;
    return complaints.filter((c) => c.status === statusFilter);
  }, [complaints, statusFilter]);

  const handleCategoryChange = (value) => {
    setCategory(value);
    if (value === 'fallenWire') {
      setIsFallenWire(true);
    } else if (isFallenWire) {
      setIsFallenWire(false);
    }
  };

  const handleToggleFallenWire = () => {
    const next = !isFallenWire;
    setIsFallenWire(next);
    if (next) {
      setCategory('fallenWire');
    } else if (category === 'fallenWire') {
      setCategory('voltageFluctuation');
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormErrors((prev) => ({ ...prev, attachment: 'Please select an image file (PNG, JPG, WebP).' }));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFormErrors((prev) => ({ ...prev, attachment: 'Image size must be under 2 MB.' }));
      return;
    }
    setFormErrors((prev) => ({ ...prev, attachment: undefined }));
    setAttachmentName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAttachmentPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const clearAttachment = () => {
    setAttachmentName(null);
    setAttachmentPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!location.trim() || location.trim().length < 5) {
      errs.location = 'Enter the fault location or landmark.';
    }
    if (!subject.trim() || subject.trim().length < 5) {
      errs.subject = 'Enter a short complaint subject (minimum 5 characters).';
    }
    if (!description.trim() || description.trim().length < 15) {
      errs.description = 'Describe the issue in at least 15 characters.';
    }
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const selectedTransformer = transformers.find((tr) => tr.id === transformerId);
    const createdId = await onSubmitComplaint({
      consumerId: profile.consumerId,
      divisionId: selectedTransformer?.divisionId || profile.divisionId,
      transformerId,
      channel,
      category: isFallenWire ? 'fallenWire' : category,
      isFallenWire,
      location: location.trim(),
      tariffCategory,
      subject: subject.trim(),
      description: description.trim(),
      attachmentName,
      attachmentPreview,
    });

    if (!createdId) return;

    setSubject('');
    setDescription('');
    setCategory('voltageFluctuation');
    setIsFallenWire(false);
    clearAttachment();
    setFormErrors({});
    setExpandedComplaint(createdId);
  };

  const startOverride = (cmp) => {
    setEditingOverrideId(cmp.id);
    setOverrideDraft({
      predictedType: cmp.triage?.predictedType || '',
      priority: cmp.triage?.priority || 'P2 - High',
      officeId: cmp.triage?.officeId || cmp.divisionId,
      assignedEmployeeId: cmp.triage?.assignedEmployeeId || cmp.assignedEmployeeId,
      resolutionTimeLabel: cmp.triage?.resolutionTimeLabel || '12 hrs',
      breachRisk: cmp.triage?.breachRisk || 'Medium',
      overrideReason: cmp.triage?.overrideNote || '',
    });
  };

  const saveOverride = async (e, complaintId) => {
    e.preventDefault();
    await onOverrideTriage(complaintId, overrideDraft);
    setEditingOverrideId(null);
  };

  const confirmReopen = async (complaintId) => {
    await onConsumerNotFixed(complaintId, reopenReason.trim());
    setReopenTargetId(null);
    setReopenReason('');
  };

  const getStatusMeta = (status) => {
    switch (status) {
      case 'resolved':
        return { label: 'Resolved', cls: 'normal', Icon: CheckCircleIcon };
      case 'awaiting_consumer':
        return { label: 'Awaiting Consumer', cls: 'warning', Icon: ClockIcon };
      case 'awaiting_worker':
        return { label: 'Awaiting Field Worker', cls: 'warning', Icon: WrenchIcon };
      case 'reopened':
        return { label: 'Reopened (Not fixed)', cls: 'critical', Icon: AlertTriangleIcon };
      case 'progress':
        return { label: 'In Progress', cls: 'info', Icon: ClockIcon };
      case 'review':
        return { label: 'Under Review', cls: 'warning', Icon: InfoIcon };
      default:
        return { label: 'Submitted', cls: 'warning', Icon: AlertTriangleIcon };
    }
  };

  const getRiskClass = (risk) => {
    if (risk === 'High') return 'critical';
    if (risk === 'Medium') return 'warning';
    return 'normal';
  };

  return (
    <div className="page-stack animate-page">
      {/* Header + Role Switcher (Consumer / Agent Triage / Field Worker) */}
      <section className="consumption-controls">
        <div>
          <h2 className="section-title" style={{ fontSize: '1.35rem' }}>
            {t.support.title}
          </h2>
          <p className="section-desc">
            Unified complaint flow with shared IDs ({profile.consumerId} · {profile.divisionId} · {profile.transformerId})
          </p>
        </div>

        <div className="segmented-control" role="tablist" aria-label="Support workflow role">
          <button
            type="button"
            role="tab"
            aria-selected={roleView === 'consumer'}
            className={`segment-btn ${roleView === 'consumer' ? 'active' : ''}`}
            onClick={() => setRoleView('consumer')}
          >
            Consumer View
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={roleView === 'agent'}
            className={`segment-btn ${roleView === 'agent' ? 'active' : ''}`}
            onClick={() => setRoleView('agent')}
          >
            Agent Triage ({complaints.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={roleView === 'worker'}
            className={`segment-btn ${roleView === 'worker' ? 'active' : ''}`}
            onClick={() => setRoleView('worker')}
          >
            Field Worker
          </button>
        </div>
      </section>

      {/* ==================== CONSUMER VIEW ==================== */}
      {roleView === 'consumer' && (
        <>
          <div className="support-grid">
            <section className="glass-card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">{t.support.registerComplaint}</h3>
                  <p className="card-subtitle">
                    Routed through shared apiAdapter.js with instant triage prediction
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} noValidate>
                {/* Urgent Fallen Wire Safety Option */}
                <button
                  type="button"
                  className={`urgent-wire-toggle ${isFallenWire ? 'active' : ''}`}
                  onClick={handleToggleFallenWire}
                  aria-pressed={isFallenWire}
                >
                  <AlertTriangleIcon size={18} />
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                      Urgent: Fallen wire safety hazard
                    </div>
                    <div style={{ fontSize: '0.78rem', opacity: 0.88 }}>
                      {isFallenWire
                        ? 'P1 Critical enabled · 1 hr emergency crew dispatch · Stay clear of the wire.'
                        : 'Select if you see a snapped, sparking, or low-hanging live wire.'}
                    </div>
                  </div>
                  <span className="urgent-wire-check">
                    {isFallenWire ? 'Active' : 'Mark Urgent'}
                  </span>
                </button>

                <div className="form-grid" style={{ marginTop: '16px' }}>
                  <div className="form-field">
                    <label htmlFor="cmp-consumer-id" className="form-label">
                      {t.support.consumerId}
                    </label>
                    <input
                      id="cmp-consumer-id"
                      type="text"
                      className="form-input tabular"
                      value={profile.consumerId}
                      readOnly
                    />
                  </div>

                  <div className="form-field">
                    <label htmlFor="cmp-channel" className="form-label">
                      Channel
                    </label>
                    <select
                      id="cmp-channel"
                      className="form-select"
                      value={channel}
                      onChange={(e) => setChannel(e.target.value)}
                    >
                      {(channels || ['Web Portal']).map((ch) => (
                        <option key={ch} value={ch} style={{ background: 'var(--pm-input-bg)' }}>
                          {ch}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label htmlFor="cmp-category" className="form-label">
                      {t.support.category}
                    </label>
                    <select
                      id="cmp-category"
                      className="form-select"
                      value={category}
                      onChange={(e) => handleCategoryChange(e.target.value)}
                    >
                      {categoryOptions.map((opt) => (
                        <option key={opt.key} value={opt.key} style={{ background: 'var(--pm-input-bg)' }}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label htmlFor="cmp-tariff" className="form-label">
                      Tariff Category
                    </label>
                    <select
                      id="cmp-tariff"
                      className="form-select"
                      value={tariffCategory}
                      onChange={(e) => setTariffCategory(e.target.value)}
                    >
                      {(tariffCategories || ['LT-Domestic']).map((tf) => (
                        <option key={tf} value={tf} style={{ background: 'var(--pm-input-bg)' }}>
                          {tf}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label htmlFor="cmp-transformer" className="form-label">
                      Transformer / Feeder
                    </label>
                    <select
                      id="cmp-transformer"
                      className="form-select tabular"
                      value={transformerId}
                      onChange={(e) => setTransformerId(e.target.value)}
                    >
                      {transformers.map((tr) => (
                        <option key={tr.id} value={tr.id} style={{ background: 'var(--pm-input-bg)' }}>
                          {tr.label} ({tr.divisionId})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label htmlFor="cmp-location" className="form-label">
                      Location / Landmark
                    </label>
                    <input
                      id="cmp-location"
                      type="text"
                      className={`form-input ${formErrors.location ? 'has-error' : ''}`}
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Street, pole number, or landmark"
                    />
                    {formErrors.location && <span className="form-error">{formErrors.location}</span>}
                  </div>

                  <div className="form-field full-width">
                    <label htmlFor="cmp-subject" className="form-label">
                      {t.support.subject}
                    </label>
                    <input
                      id="cmp-subject"
                      type="text"
                      className={`form-input ${formErrors.subject ? 'has-error' : ''}`}
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder={
                        isFallenWire
                          ? 'Example: Low-hanging sparking wire near pole #12'
                          : 'Brief summary of the issue'
                      }
                    />
                    {formErrors.subject && <span className="form-error">{formErrors.subject}</span>}
                  </div>

                  <div className="form-field full-width">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label htmlFor="cmp-desc" className="form-label">
                        {t.support.description}
                      </label>
                      <span className="form-hint tabular">{description.length} / 500</span>
                    </div>
                    <textarea
                      id="cmp-desc"
                      maxLength={500}
                      className={`form-textarea ${formErrors.description ? 'has-error' : ''}`}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Provide observations, timing, or safety notes..."
                    />
                    {formErrors.description && (
                      <span className="form-error">{formErrors.description}</span>
                    )}
                  </div>

                  <div className="form-field full-width">
                    <label className="form-label">{t.support.attachment}</label>
                    <div className="file-upload-row">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="file-input-hidden"
                        onChange={handleFileChange}
                      />
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <UploadIcon size={15} />
                        <span>{t.support.chooseImage}</span>
                      </button>
                      <span className="form-hint">PNG, JPG, WebP (max 2 MB)</span>
                    </div>
                    {formErrors.attachment && (
                      <span className="form-error">{formErrors.attachment}</span>
                    )}

                    {attachmentName && (
                      <div className="attachment-preview">
                        {attachmentPreview && (
                          <img
                            src={attachmentPreview}
                            alt="Complaint attachment preview"
                            className="attachment-thumb"
                          />
                        )}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                            {attachmentName}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--pm-danger)' }}
                          onClick={clearAttachment}
                        >
                          <TrashIcon size={14} />
                          <span>{t.support.removeImage}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="form-actions" style={{ marginTop: '20px' }}>
                  <button
                    type="submit"
                    className={`btn ${isFallenWire ? 'btn-danger' : 'btn-primary'}`}
                  >
                    {isFallenWire ? 'Submit Urgent Fallen Wire Report' : t.support.submitComplaint}
                  </button>
                </div>
              </form>
            </section>

            <section className="glass-card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">{t.support.contactTitle}</h3>
                  <p className="card-subtitle">{getDivisionLabel(profile.divisionId)}</p>
                </div>
              </div>

              <div>
                <div className="contact-item">
                  <div className="contact-icon"><PhoneIcon size={16} /></div>
                  <div>
                    <div className="info-cell-label">{t.support.tollFree}</div>
                    <div className="info-cell-value tabular">{DEMO_CONTACTS.tollFree}</div>
                  </div>
                </div>

                <div className="contact-item">
                  <div className="contact-icon" style={{ background: 'var(--status-critical-soft)', color: 'var(--pm-danger)' }}>
                    <AlertTriangleIcon size={16} />
                  </div>
                  <div>
                    <div className="info-cell-label">{t.support.emergencyLine}</div>
                    <div className="info-cell-value tabular">{DEMO_CONTACTS.emergency}</div>
                  </div>
                </div>

                <div className="contact-item">
                  <div className="contact-icon"><MailIcon size={16} /></div>
                  <div>
                    <div className="info-cell-label">{t.support.supportEmail}</div>
                    <div className="info-cell-value">{DEMO_CONTACTS.email}</div>
                  </div>
                </div>

                <div className="contact-item">
                  <div className="contact-icon"><ClockIcon size={16} /></div>
                  <div>
                    <div className="info-cell-label">{t.support.officeHours}</div>
                    <div className="info-cell-value">{DEMO_CONTACTS.hours}</div>
                  </div>
                </div>
              </div>

              <div className="sample-banner" style={{ marginTop: '18px', marginBottom: 0 }}>
                <ShieldIcon size={16} />
                <span>
                  Dual closure active: a complaint shows <strong>Resolved</strong> only when the field worker marks <strong>Work done</strong> AND the consumer confirms <strong>Solved</strong>.
                </span>
              </div>
            </section>
          </div>

          {/* Complaint Tracking with Consumer Closure Controls */}
          <section className="glass-card">
            <div className="card-header" style={{ flexWrap: 'wrap' }}>
              <div>
                <h3 className="card-title">{t.support.trackingTitle}</h3>
                <p className="card-subtitle">
                  Confirm "Solved" once fixed, or tap "Not fixed" to reopen the ticket
                </p>
              </div>
              <div className="segmented-control" role="tablist" aria-label="Filter complaints by status">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'submitted', label: 'Submitted' },
                  { id: 'progress', label: 'In Progress' },
                  { id: 'awaiting_consumer', label: 'Awaiting You' },
                  { id: 'awaiting_worker', label: 'Awaiting Crew' },
                  { id: 'reopened', label: 'Reopened' },
                  { id: 'resolved', label: 'Resolved' },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    role="tab"
                    aria-selected={statusFilter === st.id}
                    className={`segment-btn ${statusFilter === st.id ? 'active' : ''}`}
                    onClick={() => setStatusFilter(st.id)}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredComplaints.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon"><HelpIcon size={22} /></div>
                <h4 className="empty-state-title">{t.support.noComplaints}</h4>
                <p className="empty-state-text">{t.support.noComplaintsDesc}</p>
              </div>
            ) : (
              <div className="complaint-list">
                {filteredComplaints.map((cmp) => {
                  const statusMeta = getStatusMeta(cmp.status);
                  const isOpen = expandedComplaint === cmp.id;
                  const canConfirm = cmp.status !== 'resolved';

                  return (
                    <div key={cmp.id} className="complaint-item">
                      <div
                        className="complaint-header"
                        role="button"
                        tabIndex={0}
                        aria-expanded={isOpen}
                        onClick={() => setExpandedComplaint(isOpen ? null : cmp.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setExpandedComplaint(isOpen ? null : cmp.id);
                          }
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div className="complaint-title">
                            {cmp.isFallenWire ? 'URGENT · ' : ''}
                            {cmp.subject}
                          </div>
                          <div className="meta-line">
                            <span className="tabular">{cmp.id}</span>
                            <span className="meta-sep" aria-hidden="true">·</span>
                            <span className="tabular">{cmp.consumerId}</span>
                            <span className="meta-sep" aria-hidden="true">·</span>
                            <span className="tabular">{cmp.divisionId}</span>
                            <span className="meta-sep" aria-hidden="true">·</span>
                            <span className="tabular">{cmp.transformerId}</span>
                            <span className="meta-sep" aria-hidden="true">·</span>
                            <span>{cmp.channel || 'Web Portal'}</span>
                            <span className="meta-sep" aria-hidden="true">·</span>
                            <span>{cmp.tariffCategory || 'LT-Domestic'}</span>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
                          <span className={`status-inline ${statusMeta.cls}`}>
                            <statusMeta.Icon size={15} />
                            {statusMeta.label}
                          </span>
                          <ChevronDownIcon
                            size={18}
                            className={`faq-chevron ${isOpen ? 'open' : ''}`}
                          />
                        </div>
                      </div>

                      {/* Dual-Confirmation Checklist Bar */}
                      <div className="closure-strip">
                        <span className={`status-inline ${cmp.workerMarkedDone ? 'normal' : 'warning'}`} style={{ fontSize: '0.8rem' }}>
                          {cmp.workerMarkedDone ? <CheckCircleIcon size={14} /> : <ClockIcon size={14} />}
                          Field Worker ({cmp.assignedEmployeeId}): {cmp.workerMarkedDone ? 'Work done' : 'Pending'}
                        </span>
                        <span className="meta-sep" aria-hidden="true">·</span>
                        <span className={`status-inline ${cmp.consumerConfirmed ? 'normal' : 'warning'}`} style={{ fontSize: '0.8rem' }}>
                          {cmp.consumerConfirmed ? <CheckCircleIcon size={14} /> : <ClockIcon size={14} />}
                          Consumer ({cmp.consumerId}): {cmp.consumerConfirmed ? 'Solved' : 'Pending'}
                        </span>
                        {cmp.reopenCount > 0 && (
                          <>
                            <span className="meta-sep" aria-hidden="true">·</span>
                            <span className="status-inline critical" style={{ fontSize: '0.8rem' }}>
                              Reopened {cmp.reopenCount}×
                            </span>
                          </>
                        )}
                      </div>

                      {/* Consumer Closure Actions */}
                      {canConfirm && (
                        <div className="closure-actions">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={cmp.consumerConfirmed}
                            onClick={() => onConsumerSolved(cmp.id, cmp.consumerId)}
                          >
                            <CheckCircleIcon size={15} />
                            <span>{cmp.consumerConfirmed ? 'Solved (Confirmed)' : 'Solved'}</span>
                          </button>

                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => {
                              setReopenTargetId(reopenTargetId === cmp.id ? null : cmp.id);
                              setReopenReason('');
                            }}
                          >
                            <AlertTriangleIcon size={15} />
                            <span>Not fixed</span>
                          </button>
                        </div>
                      )}

                      {reopenTargetId === cmp.id && (
                        <div className="inline-panel animate-fade">
                          <label className="form-label" htmlFor={`reopen-${cmp.id}`}>
                            Why is this issue not fixed? (Optional)
                          </label>
                          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '6px' }}>
                            <input
                              id={`reopen-${cmp.id}`}
                              type="text"
                              className="form-input"
                              style={{ flex: 1, minWidth: '200px', minHeight: '38px' }}
                              placeholder="e.g., Voltage still fluctuates after 8 PM"
                              value={reopenReason}
                              onChange={(e) => setReopenReason(e.target.value)}
                            />
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => confirmReopen(cmp.id)}
                            >
                              Reopen Complaint
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setReopenTargetId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {isOpen && (
                        <div className="complaint-details animate-fade">
                          <p>
                            <strong>Location:</strong> {cmp.location || '—'}
                          </p>
                          <p>{cmp.description}</p>
                          {cmp.attachmentPreview && (
                            <img
                              src={cmp.attachmentPreview}
                              alt={cmp.attachmentName || 'Attachment'}
                              style={{
                                maxWidth: '220px',
                                maxHeight: '140px',
                                borderRadius: '8px',
                                border: '1px solid var(--border-subtle)',
                              }}
                            />
                          )}
                          <div className="timeline-list">
                            {cmp.updates.map((upd, idx) => (
                              <div key={idx} className="timeline-entry">
                                <strong className="tabular">
                                  {formatDate(upd.date, language)}
                                  {upd.actor ? ` · ${upd.actor}` : ''}:
                                </strong>{' '}
                                {upd.note}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* FAQs */}
          <section className="glass-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">{t.support.faqTitle}</h3>
                <p className="card-subtitle">{t.support.faqSub}</p>
              </div>
            </div>
            <div className="faq-list">
              {FAQ_ITEMS.map((item) => {
                const isOpen = openFaqId === item.id;
                return (
                  <div key={item.id} className="faq-item">
                    <button
                      type="button"
                      className="faq-trigger"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                    >
                      <span>{item.q}</span>
                      <ChevronDownIcon size={18} className={`faq-chevron ${isOpen ? 'open' : ''}`} />
                    </button>
                    {isOpen && <div className="faq-answer">{item.a}</div>}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* ==================== AGENT TRIAGE VIEW ==================== */}
      {roleView === 'agent' && (
        <section className="page-stack" style={{ gap: '18px' }}>
          <div className="sample-banner" style={{ marginBottom: 0 }}>
            <InfoIcon size={17} />
            <span>
              Agent View (EMP-201 · Priya Nayak): Inspect predicted type, confidence, office, resolution time, breach risk, priority, and reason. Use <strong>Override</strong> to adjust routing manually.
            </span>
          </div>

          {complaints.map((cmp) => {
            const tr = cmp.triage || {};
            const statusMeta = getStatusMeta(cmp.status);
            const isOverriding = editingOverrideId === cmp.id;

            return (
              <article key={cmp.id} className="glass-card">
                <div className="card-header" style={{ flexWrap: 'wrap', marginBottom: '12px' }}>
                  <div>
                    <h3 className="card-title">
                      {cmp.isFallenWire ? 'URGENT · ' : ''}
                      {cmp.subject}
                    </h3>
                    <div className="meta-line" style={{ marginTop: '4px' }}>
                      <span className="tabular">{cmp.id}</span>
                      <span className="meta-sep" aria-hidden="true">·</span>
                      <span className="tabular">{cmp.consumerId}</span>
                      <span className="meta-sep" aria-hidden="true">·</span>
                      <span>{cmp.channel}</span>
                      <span className="meta-sep" aria-hidden="true">·</span>
                      <span>{cmp.tariffCategory}</span>
                      <span className="meta-sep" aria-hidden="true">·</span>
                      <span>{cmp.location}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span className={`status-inline ${statusMeta.cls}`}>
                      <statusMeta.Icon size={15} />
                      {statusMeta.label}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => (isOverriding ? setEditingOverrideId(null) : startOverride(cmp))}
                    >
                      <EditIcon size={14} />
                      <span>{isOverriding ? 'Cancel Override' : 'Override'}</span>
                    </button>
                  </div>
                </div>

                {/* Triage Grid */}
                <div className="triage-grid">
                  <div className="triage-cell">
                    <div className="info-cell-label">Predicted Type</div>
                    <div className="info-cell-value">{tr.predictedType}</div>
                  </div>
                  <div className="triage-cell">
                    <div className="info-cell-label">Confidence</div>
                    <div className="info-cell-value tabular" style={{ color: 'var(--pm-accent-strong)' }}>
                      {tr.confidence}%
                    </div>
                  </div>
                  <div className="triage-cell">
                    <div className="info-cell-label">Office & Transformer</div>
                    <div className="info-cell-value">
                      {tr.officeName || getDivisionLabel(cmp.divisionId)}
                      <div className="form-hint tabular">{cmp.transformerId} · {getEmployeeLabel(cmp.assignedEmployeeId)}</div>
                    </div>
                  </div>
                  <div className="triage-cell">
                    <div className="info-cell-label">Resolution Time (SLA)</div>
                    <div className="info-cell-value tabular">{tr.resolutionTimeLabel}</div>
                  </div>
                  <div className="triage-cell">
                    <div className="info-cell-label">Breach Risk</div>
                    <div className={`status-inline ${getRiskClass(tr.breachRisk)}`}>
                      {tr.breachRisk} ({tr.breachRiskPct || 0}%)
                    </div>
                  </div>
                  <div className="triage-cell">
                    <div className="info-cell-label">Priority</div>
                    <div className={`status-inline ${tr.priority?.startsWith('P1') ? 'critical' : tr.priority?.startsWith('P2') ? 'warning' : 'info'}`}>
                      {tr.priority}
                    </div>
                  </div>
                </div>

                <div className="triage-reason">
                  <strong>Reason:</strong> {tr.reason}{' '}
                  {tr.overridden && (
                    <span className="status-inline info" style={{ marginLeft: '8px', fontSize: '0.78rem' }}>
                      Overridden by {tr.overriddenBy} ({tr.overriddenAt})
                    </span>
                  )}
                </div>

                {/* Inline Agent Override Form */}
                {isOverriding && (
                  <form
                    className="inline-panel animate-fade"
                    onSubmit={(e) => saveOverride(e, cmp.id)}
                  >
                    <div className="form-grid">
                      <div className="form-field">
                        <label className="form-label">Predicted Type</label>
                        <input
                          type="text"
                          className="form-input"
                          value={overrideDraft.predictedType}
                          onChange={(e) =>
                            setOverrideDraft((p) => ({ ...p, predictedType: e.target.value }))
                          }
                        />
                      </div>

                      <div className="form-field">
                        <label className="form-label">Priority</label>
                        <select
                          className="form-select"
                          value={overrideDraft.priority}
                          onChange={(e) =>
                            setOverrideDraft((p) => ({ ...p, priority: e.target.value }))
                          }
                        >
                          {PRIORITY_OPTIONS.map((opt) => (
                            <option key={opt} value={opt} style={{ background: 'var(--pm-input-bg)' }}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field">
                        <label className="form-label">Office / Division</label>
                        <select
                          className="form-select"
                          value={overrideDraft.officeId}
                          onChange={(e) =>
                            setOverrideDraft((p) => ({ ...p, officeId: e.target.value }))
                          }
                        >
                          {divisions.map((div) => (
                            <option key={div.id} value={div.id} style={{ background: 'var(--pm-input-bg)' }}>
                              {div.id} · {div.officeName}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field">
                        <label className="form-label">Assigned Field Worker</label>
                        <select
                          className="form-select"
                          value={overrideDraft.assignedEmployeeId}
                          onChange={(e) =>
                            setOverrideDraft((p) => ({ ...p, assignedEmployeeId: e.target.value }))
                          }
                        >
                          {fieldWorkers.map((emp) => (
                            <option key={emp.id} value={emp.id} style={{ background: 'var(--pm-input-bg)' }}>
                              {emp.id} · {emp.name} ({emp.divisionId})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field">
                        <label className="form-label">Resolution Time</label>
                        <select
                          className="form-select"
                          value={overrideDraft.resolutionTimeLabel}
                          onChange={(e) =>
                            setOverrideDraft((p) => ({ ...p, resolutionTimeLabel: e.target.value }))
                          }
                        >
                          {SLA_OPTIONS.map((sla) => (
                            <option key={sla} value={sla} style={{ background: 'var(--pm-input-bg)' }}>
                              {sla}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field">
                        <label className="form-label">Breach Risk</label>
                        <select
                          className="form-select"
                          value={overrideDraft.breachRisk}
                          onChange={(e) =>
                            setOverrideDraft((p) => ({ ...p, breachRisk: e.target.value }))
                          }
                        >
                          {RISK_OPTIONS.map((rk) => (
                            <option key={rk} value={rk} style={{ background: 'var(--pm-input-bg)' }}>
                              {rk}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field full-width">
                        <label className="form-label">Override Reason</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Explain why you overrode the automated triage..."
                          value={overrideDraft.overrideReason}
                          onChange={(e) =>
                            setOverrideDraft((p) => ({ ...p, overrideReason: e.target.value }))
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="form-actions" style={{ marginTop: '14px' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setEditingOverrideId(null)}
                      >
                        Cancel
                      </button>
                      <button type="submit" className="btn btn-primary btn-sm">
                        Save Override
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </section>
      )}

      {/* ==================== FIELD WORKER VIEW ==================== */}
      {roleView === 'worker' && (
        <section className="page-stack" style={{ gap: '18px' }}>
          <div className="sample-banner" style={{ marginBottom: 0 }}>
            <WrenchIcon size={17} />
            <span>
              Field Worker View: Mark <strong>Work done</strong> after completing field repair. Complaints show <strong>Resolved</strong> only after the consumer also confirms <strong>Solved</strong>.
            </span>
          </div>

          {complaints.map((cmp) => {
            const statusMeta = getStatusMeta(cmp.status);
            return (
              <article key={cmp.id} className="glass-card">
                <div className="card-header" style={{ flexWrap: 'wrap', marginBottom: '10px' }}>
                  <div>
                    <h3 className="card-title">
                      {cmp.isFallenWire ? 'URGENT · ' : ''}
                      {cmp.subject}
                    </h3>
                    <div className="meta-line" style={{ marginTop: '4px' }}>
                      <span className="tabular">{cmp.id}</span>
                      <span className="meta-sep" aria-hidden="true">·</span>
                      <span className="tabular">{cmp.divisionId}</span>
                      <span className="meta-sep" aria-hidden="true">·</span>
                      <span className="tabular">{cmp.transformerId}</span>
                      <span className="meta-sep" aria-hidden="true">·</span>
                      <span className="tabular">{getEmployeeLabel(cmp.assignedEmployeeId)}</span>
                    </div>
                  </div>
                  <span className={`status-inline ${statusMeta.cls}`}>
                    <statusMeta.Icon size={15} />
                    {statusMeta.label}
                  </span>
                </div>

                <p style={{ fontSize: '0.88rem', marginBottom: '12px' }}>
                  <strong>Location:</strong> {cmp.location} · <strong>SLA:</strong>{' '}
                  {cmp.triage?.resolutionTimeLabel} · <strong>Priority:</strong>{' '}
                  {cmp.triage?.priority}
                </p>

                <div className="closure-strip">
                  <span className={`status-inline ${cmp.workerMarkedDone ? 'normal' : 'warning'}`} style={{ fontSize: '0.8rem' }}>
                    {cmp.workerMarkedDone ? <CheckCircleIcon size={14} /> : <ClockIcon size={14} />}
                    Work done: {cmp.workerMarkedDone ? `Confirmed (${cmp.workerDoneAt})` : 'Not marked yet'}
                  </span>
                  <span className="meta-sep" aria-hidden="true">·</span>
                  <span className={`status-inline ${cmp.consumerConfirmed ? 'normal' : 'warning'}`} style={{ fontSize: '0.8rem' }}>
                    {cmp.consumerConfirmed ? <CheckCircleIcon size={14} /> : <ClockIcon size={14} />}
                    Consumer Solved: {cmp.consumerConfirmed ? `Confirmed (${cmp.consumerConfirmedAt})` : 'Awaiting consumer'}
                  </span>
                </div>

                {!cmp.workerMarkedDone && (
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '14px' }}>
                    <input
                      type="text"
                      className="form-input"
                      style={{ flex: 1, minWidth: '220px', minHeight: '40px' }}
                      placeholder="Optional repair note (e.g., Replaced feeder fuse)"
                      value={workerNotes[cmp.id] || ''}
                      onChange={(e) =>
                        setWorkerNotes((prev) => ({ ...prev, [cmp.id]: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        onWorkerMarkDone(cmp.id, cmp.assignedEmployeeId, workerNotes[cmp.id] || '');
                        setWorkerNotes((prev) => ({ ...prev, [cmp.id]: '' }));
                      }}
                    >
                      <CheckCircleIcon size={15} />
                      <span>Work done</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
