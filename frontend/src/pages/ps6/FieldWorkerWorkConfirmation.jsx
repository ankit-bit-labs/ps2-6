import { useState, useEffect, useMemo } from 'react';
import {
  Camera,
  CheckCircle2,
  FileText,
  ShieldCheck,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { UNABLE_REASONS } from '../../services/fieldWorkerSeedData.js';
import {
  formatDateTime,
  readImageAsDataUrl,
  toLocalDateTimeInput,
} from '../../utils/fieldWorkerWorkUtils.js';
import { PriorityText, StatusText } from '../../components/ps6/FieldWorkerWorkCard.jsx';

export default function WorkConfirmationPage({
  workOrders,
  selectedWorkId,
  onSelectWork,
  onConfirmComplete,
  onMarkUnable,
  onNotify,
}) {
  const openOrders = useMemo(
    () => workOrders.filter((w) => w.status !== 'Completed'),
    [workOrders]
  );
  const completedOrders = useMemo(
    () => workOrders.filter((w) => w.status === 'Completed' || w.status === 'Unable to Complete'),
    [workOrders]
  );

  const [mode, setMode] = useState('complete'); // 'complete' | 'unable'
  const [completionDateTime, setCompletionDateTime] = useState(toLocalDateTimeInput());
  const [workPerformed, setWorkPerformed] = useState('');
  const [remarks, setRemarks] = useState('');
  const [unableReason, setUnableReason] = useState(UNABLE_REASONS[0]);
  const [beforePhoto, setBeforePhoto] = useState(null);
  const [afterPhoto, setAfterPhoto] = useState(null);
  const [documentName, setDocumentName] = useState('');
  const [lastConfirmed, setLastConfirmed] = useState(null);

  useEffect(() => {
    if (!selectedWorkId && openOrders.length > 0) {
      onSelectWork(openOrders[0].id);
    }
  }, [selectedWorkId, openOrders, onSelectWork]);

  const activeWork =
    openOrders.find((w) => w.id === selectedWorkId) || openOrders[0] || null;

  const handlePhotoUpload = async (e, setter, label) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setter(dataUrl);
      onNotify(`${label} uploaded and ready.`, 'success');
    } catch (err) {
      onNotify(err.message || 'Could not process image.', 'error');
    }
    e.target.value = '';
  };

  const handleDocumentChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocumentName(file.name);
    onNotify(`Document "${file.name}" attached to report.`, 'info');
  };

  const resetForm = () => {
    setCompletionDateTime(toLocalDateTimeInput());
    setWorkPerformed('');
    setRemarks('');
    setBeforePhoto(null);
    setAfterPhoto(null);
    setDocumentName('');
    setUnableReason(UNABLE_REASONS[0]);
  };

  const handleSubmitComplete = (e) => {
    e.preventDefault();
    if (!activeWork) return;
    if (!workPerformed.trim()) {
      onNotify('Please describe the work performed before confirming.', 'warning');
      return;
    }

    const isoTime = completionDateTime
      ? new Date(completionDateTime).toISOString()
      : new Date().toISOString();

    const payload = {
      completedAt: isoTime,
      workPerformed: workPerformed.trim(),
      remarks: remarks.trim(),
      beforePhoto,
      afterPhoto,
      documentName,
      unableReason: '',
    };

    onConfirmComplete(activeWork.id, payload);
    setLastConfirmed({
      workId: activeWork.id,
      complaintId: activeWork.complaintId,
      consumerName: activeWork.consumerName,
      status: 'Completed',
      completedAt: isoTime,
      workPerformed: payload.workPerformed,
    });
    resetForm();
  };

  const handleSubmitUnable = (e) => {
    e.preventDefault();
    if (!activeWork) return;
    if (!remarks.trim()) {
      onNotify('Please explain why the work could not be completed.', 'warning');
      return;
    }

    const isoTime = completionDateTime
      ? new Date(completionDateTime).toISOString()
      : new Date().toISOString();

    const payload = {
      completedAt: isoTime,
      workPerformed: '',
      remarks: remarks.trim(),
      beforePhoto,
      afterPhoto,
      documentName,
      unableReason,
    };

    onMarkUnable(activeWork.id, payload);
    setLastConfirmed({
      workId: activeWork.id,
      complaintId: activeWork.complaintId,
      consumerName: activeWork.consumerName,
      status: 'Unable to Complete',
      completedAt: isoTime,
      unableReason,
    });
    resetForm();
  };

  return (
    <>
      <div className="section-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="section-title" style={{ fontSize: 22 }}>
            Work Confirmation
          </h1>
          <p className="section-subtitle">
            Confirm completed field work with photos and remarks, or report inability to complete
          </p>
        </div>
      </div>

      {lastConfirmed && (
        <div className="confirm-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={18} color="var(--pm-success)" />
            <strong style={{ color: 'var(--pm-success)' }}>
              {lastConfirmed.status === 'Completed'
                ? `Completion Report Prepared · ${lastConfirmed.workId}`
                : `Problem Report Saved · ${lastConfirmed.workId}`}
            </strong>
          </div>
          <p style={{ fontSize: 13, color: 'var(--pm-text)' }}>
            Complaint {lastConfirmed.complaintId} ({lastConfirmed.consumerName}) marked as{' '}
            <strong>{lastConfirmed.status}</strong> on {formatDateTime(lastConfirmed.completedAt)}.
          </p>
        </div>
      )}

      <div className="split-2">
        <div className="surface">
          {openOrders.length === 0 ? (
            <div className="empty-state">
              <ShieldCheck size={30} color="var(--pm-success)" />
              <h3>All assigned jobs completed</h3>
              <p>There are no open work orders waiting for confirmation.</p>
            </div>
          ) : (
            <form
              onSubmit={mode === 'complete' ? handleSubmitComplete : handleSubmitUnable}
              style={{ display: 'flex', flexDirection: 'column', gap: 18 }}
            >
              <div className="form-field">
                <label className="form-label" htmlFor="confirm-work-select">
                  Select Assigned Work Order
                </label>
                <select
                  id="confirm-work-select"
                  className="form-select"
                  value={activeWork?.id || ''}
                  onChange={(e) => onSelectWork(e.target.value)}
                >
                  {openOrders.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.id} · {w.category} ({w.consumerName}) [{w.status}]
                    </option>
                  ))}
                </select>
              </div>

              {activeWork && (
                <div className="record-card">
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <div className="meta-row">
                      <span className="mono" style={{ color: 'var(--pm-info)', fontWeight: 600 }}>
                        {activeWork.id}
                      </span>
                      <span className="meta-sep">·</span>
                      <span className="mono">{activeWork.complaintId}</span>
                      <span className="meta-sep">·</span>
                      <span className="mono">{activeWork.consumerRegNo}</span>
                    </div>
                    <PriorityText priority={activeWork.priority} />
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--pm-sidebar-text-active)' }}>
                    {activeWork.category} — {activeWork.consumerName}
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--pm-text-soft)' }}>{activeWork.description}</p>
                  <div className="meta-row">
                    <span>{activeWork.location}</span>
                    <span className="meta-sep">·</span>
                    <StatusText status={activeWork.status} />
                  </div>
                </div>
              )}

              {/* Action Mode Toggle */}
              <div className="filter-bar">
                <button
                  type="button"
                  className={`filter-btn ${mode === 'complete' ? 'active-green' : ''}`}
                  onClick={() => setMode('complete')}
                >
                  <CheckCircle2 size={15} />
                  Work Completed
                </button>
                <button
                  type="button"
                  className={`filter-btn ${mode === 'unable' ? 'active-red' : ''}`}
                  onClick={() => setMode('unable')}
                >
                  <AlertTriangle size={15} />
                  Unable to Complete
                </button>
              </div>

              <div className="form-grid form-grid-2">
                <div className="form-field">
                  <label className="form-label" htmlFor="confirm-datetime">
                    {mode === 'complete' ? 'Completion Date & Time' : 'Report Date & Time'}
                    <span className="req">*</span>
                  </label>
                  <input
                    id="confirm-datetime"
                    type="datetime-local"
                    className="form-input"
                    value={completionDateTime}
                    onChange={(e) => setCompletionDateTime(e.target.value)}
                    required
                  />
                </div>

                {mode === 'unable' && (
                  <div className="form-field">
                    <label className="form-label" htmlFor="unable-reason">
                      Reason Unable to Complete<span className="req">*</span>
                    </label>
                    <select
                      id="unable-reason"
                      className="form-select"
                      value={unableReason}
                      onChange={(e) => setUnableReason(e.target.value)}
                    >
                      {UNABLE_REASONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {mode === 'complete' && (
                  <div className="form-field form-field-full">
                    <label className="form-label" htmlFor="work-performed">
                      Work Performed<span className="req">*</span>
                    </label>
                    <textarea
                      id="work-performed"
                      className="form-textarea"
                      placeholder="Describe repairs completed, materials replaced, and voltage/safety checks..."
                      value={workPerformed}
                      onChange={(e) => setWorkPerformed(e.target.value)}
                      required
                    />
                  </div>
                )}

                <div className="form-field form-field-full">
                  <label className="form-label" htmlFor="completion-remarks">
                    {mode === 'complete' ? 'Completion Remarks' : 'Detailed Explanation'}
                    {mode === 'unable' && <span className="req">*</span>}
                  </label>
                  <textarea
                    id="completion-remarks"
                    className="form-textarea"
                    placeholder={
                      mode === 'complete'
                        ? 'Consumer feedback, meter readings, seal number, or follow-up notes...'
                        : 'Explain site situation, safety issue, or required support from department...'
                    }
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    required={mode === 'unable'}
                  />
                </div>
              </div>

              {/* Photo Uploads */}
              <div className="photo-grid-2">
                <div className="form-field">
                  <span className="form-label">Before-Work Photo</span>
                  {beforePhoto ? (
                    <div className="upload-preview">
                      <img src={beforePhoto} alt="Before work preview" />
                      <div className="upload-preview-bar">
                        <span>Before photo attached</span>
                        <button
                          type="button"
                          className="btn-text"
                          style={{ color: 'var(--pm-danger)', padding: 0 }}
                          onClick={() => setBeforePhoto(null)}
                        >
                          <Trash2 size={14} /> Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="upload-zone">
                      <Camera size={22} color="var(--pm-info)" />
                      <span style={{ fontSize: 13, fontWeight: 600 }}>Upload Before Photo</span>
                      <span className="form-hint">JPG / PNG compressed locally</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => handlePhotoUpload(e, setBeforePhoto, 'Before-work photo')}
                      />
                    </label>
                  )}
                </div>

                <div className="form-field">
                  <span className="form-label">After-Work Photo</span>
                  {afterPhoto ? (
                    <div className="upload-preview">
                      <img src={afterPhoto} alt="After work preview" />
                      <div className="upload-preview-bar">
                        <span>After photo attached</span>
                        <button
                          type="button"
                          className="btn-text"
                          style={{ color: 'var(--pm-danger)', padding: 0 }}
                          onClick={() => setAfterPhoto(null)}
                        >
                          <Trash2 size={14} /> Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="upload-zone">
                      <Camera size={22} color="var(--pm-success)" />
                      <span style={{ fontSize: 13, fontWeight: 600 }}>Upload After Photo</span>
                      <span className="form-hint">JPG / PNG compressed locally</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => handlePhotoUpload(e, setAfterPhoto, 'After-work photo')}
                      />
                    </label>
                  )}
                </div>
              </div>

              <div className="form-field">
                <span className="form-label">Optional Supporting Document</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                  <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                    <FileText size={15} />
                    Choose File
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                      className="sr-only"
                      onChange={handleDocumentChange}
                    />
                  </label>
                  {documentName ? (
                    <span style={{ fontSize: 13, color: 'var(--pm-text-soft)' }}>
                      {documentName}{' '}
                      <button
                        type="button"
                        className="btn-text"
                        style={{ color: 'var(--pm-danger)' }}
                        onClick={() => setDocumentName('')}
                      >
                        Remove
                      </button>
                    </span>
                  ) : (
                    <span className="form-hint">No document selected (PDF, DOC, or image)</span>
                  )}
                </div>
              </div>

              {mode === 'complete' ? (
                <button type="submit" className="btn btn-success" style={{ width: '100%' }}>
                  <ShieldCheck size={18} />
                  CONFIRM WORK COMPLETED
                </button>
              ) : (
                <button type="submit" className="btn btn-danger" style={{ width: '100%' }}>
                  <AlertTriangle size={18} />
                  REPORT UNABLE TO COMPLETE
                </button>
              )}
            </form>
          )}
        </div>

        {/* Completed & Reported History */}
        <div className="surface">
          <h2 className="section-title" style={{ fontSize: 16, marginBottom: 12 }}>
            Confirmation & Report History ({completedOrders.length})
          </h2>
          {completedOrders.length === 0 ? (
            <p className="form-hint">Confirmed tasks will appear here once submitted.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {completedOrders.map((w) => (
                <div key={w.id} className="record-card">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 6,
                    }}
                  >
                    <span className="mono" style={{ color: 'var(--pm-text)', fontWeight: 600 }}>
                      {w.id} · {w.complaintId}
                    </span>
                    <StatusText status={w.status} />
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--pm-sidebar-text-active)' }}>
                    {w.category} — {w.consumerName}
                  </div>
                  {w.completion && (
                    <>
                      <span className="tabular" style={{ fontSize: 12, color: 'var(--pm-muted)' }}>
                        {formatDateTime(w.completion.completedAt)}
                      </span>
                      {w.completion.workPerformed && (
                        <p style={{ fontSize: 13, color: 'var(--pm-text-soft)' }}>
                          {w.completion.workPerformed}
                        </p>
                      )}
                      {w.completion.unableReason && (
                        <p style={{ fontSize: 13, color: 'var(--pm-text)' }}>
                          Reason: {w.completion.unableReason}
                        </p>
                      )}
                      {w.completion.remarks && (
                        <p style={{ fontSize: 12, color: 'var(--pm-border)' }}>
                          Remarks: {w.completion.remarks}
                        </p>
                      )}
                      {w.completion.documentName && (
                        <span style={{ fontSize: 12, color: 'var(--pm-info)' }}>
                          Attachment: {w.completion.documentName}
                        </span>
                      )}
                      {(w.completion.beforePhoto || w.completion.afterPhoto) && (
                        <div className="record-thumbs">
                          {w.completion.beforePhoto && (
                            <img
                              src={w.completion.beforePhoto}
                              alt="Before work"
                              className="record-thumb"
                            />
                          )}
                          {w.completion.afterPhoto && (
                            <img
                              src={w.completion.afterPhoto}
                              alt="After work"
                              className="record-thumb"
                            />
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
