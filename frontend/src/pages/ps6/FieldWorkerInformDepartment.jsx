import { useState, useEffect } from 'react';
import { Camera, CheckCircle2, Megaphone, Send, Trash2 } from 'lucide-react';
import { REPORT_CATEGORIES } from '../../services/fieldWorkerSeedData.js';
import {
  formatDateTime,
  generateId,
  readImageAsDataUrl,
  toLocalDateTimeInput,
} from '../../utils/fieldWorkerWorkUtils.js';

export default function InformDepartmentPage({
  profile,
  workOrders,
  initialWorkId,
  reports,
  onSubmitReport,
  onNotify,
}) {
  const defaultWork =
    workOrders.find((w) => w.id === initialWorkId) || workOrders[0] || null;

  const [selectedWorkId, setSelectedWorkId] = useState(defaultWork?.id || '');
  const [category, setCategory] = useState(REPORT_CATEGORIES[0]);
  const [currentStatus, setCurrentStatus] = useState(defaultWork?.status || 'In Progress');
  const [location, setLocation] = useState(defaultWork?.location || '');
  const [description, setDescription] = useState('');
  const [dateTime, setDateTime] = useState(toLocalDateTimeInput());
  const [photo, setPhoto] = useState(null);
  const [photoName, setPhotoName] = useState('');
  const [submittedConfirmation, setSubmittedConfirmation] = useState(null);

  useEffect(() => {
    if (initialWorkId) {
      const found = workOrders.find((w) => w.id === initialWorkId);
      if (found) {
        setSelectedWorkId(found.id);
        setCurrentStatus(found.status);
        setLocation(found.location);
      }
    }
  }, [initialWorkId, workOrders]);

  const activeWork = workOrders.find((w) => w.id === selectedWorkId) || null;

  const handleWorkChange = (newId) => {
    setSelectedWorkId(newId);
    const found = workOrders.find((w) => w.id === newId);
    if (found) {
      setCurrentStatus(found.status);
      setLocation(found.location);
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setPhoto(dataUrl);
      setPhotoName(file.name);
      onNotify('Photo attached to department report.', 'info');
    } catch (err) {
      onNotify(err.message || 'Unable to read photo.', 'error');
    }
    e.target.value = '';
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!description.trim()) {
      onNotify('Please enter a report description.', 'warning');
      return;
    }

    const reportId = generateId('RPT');
    const newReport = {
      id: reportId,
      employeeId: profile.employeeId,
      workId: activeWork?.id || 'GENERAL',
      complaintId: activeWork?.complaintId || 'N/A',
      category,
      currentStatus,
      description: description.trim(),
      location: location.trim() || profile.workArea,
      photo,
      photoName,
      createdAt: dateTime ? new Date(dateTime).toISOString() : new Date().toISOString(),
      departmentStatus: 'Submitted',
      departmentResponse: '',
    };

    onSubmitReport(newReport);
    setSubmittedConfirmation(newReport);
    setDescription('');
    setPhoto(null);
    setPhotoName('');
    setDateTime(toLocalDateTimeInput());
  };

  return (
    <>
      <div className="section-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="section-title" style={{ fontSize: 22 }}>
            Inform Department
          </h1>
          <p className="section-subtitle">
            Send real-time field updates, emergency alerts, delays, or equipment requests
          </p>
        </div>
      </div>

      {submittedConfirmation && (
        <div className="confirm-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={18} color="var(--pm-success)" />
            <strong style={{ color: 'var(--pm-success)' }}>
              Report Submitted · ID {submittedConfirmation.id}
            </strong>
          </div>
          <p style={{ fontSize: 13, color: 'var(--pm-text)' }}>
            {submittedConfirmation.category} update for{' '}
            <span className="mono">{submittedConfirmation.workId}</span> has been saved locally in
            report history.
          </p>
        </div>
      )}

      <div className="split-2">
        <div className="surface">
          <h2 className="section-title" style={{ fontSize: 16, marginBottom: 14 }}>
            New Department Report
          </h2>
          <form onSubmit={handleSubmit} className="form-grid form-grid-2">
            <div className="form-field">
              <label className="form-label" htmlFor="rpt-emp">
                Employee ID
              </label>
              <input id="rpt-emp" className="form-input mono" value={profile.employeeId} readOnly />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="rpt-work">
                Related Work ID
              </label>
              <select
                id="rpt-work"
                className="form-select"
                value={selectedWorkId}
                onChange={(e) => handleWorkChange(e.target.value)}
              >
                <option value="">General (No specific work order)</option>
                {workOrders.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.id} · {w.complaintId} ({w.areaName})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="rpt-cmp">
                Complaint ID
              </label>
              <input
                id="rpt-cmp"
                className="form-input mono"
                value={activeWork?.complaintId || 'N/A'}
                readOnly
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="rpt-cat">
                Report Category<span className="req">*</span>
              </label>
              <select
                id="rpt-cat"
                className="form-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {REPORT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="rpt-status">
                Current Work Status
              </label>
              <select
                id="rpt-status"
                className="form-select"
                value={currentStatus}
                onChange={(e) => setCurrentStatus(e.target.value)}
              >
                <option value="Assigned">Assigned</option>
                <option value="Accepted">Accepted</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Unable to Complete">Unable to Complete</option>
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="rpt-time">
                Date & Time<span className="req">*</span>
              </label>
              <input
                id="rpt-time"
                type="datetime-local"
                className="form-input"
                value={dateTime}
                onChange={(e) => setDateTime(e.target.value)}
                required
              />
            </div>

            <div className="form-field form-field-full">
              <label className="form-label" htmlFor="rpt-loc">
                Location
              </label>
              <input
                id="rpt-loc"
                className="form-input"
                placeholder="Street, pole number, or area landmark..."
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>

            <div className="form-field form-field-full">
              <label className="form-label" htmlFor="rpt-desc">
                Description<span className="req">*</span>
              </label>
              <textarea
                id="rpt-desc"
                className="form-textarea"
                placeholder="Provide clear details about progress, delays, safety concerns, or equipment needed..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            <div className="form-field form-field-full">
              <span className="form-label">Photo Attachment (Optional)</span>
              {photo ? (
                <div className="upload-preview">
                  <img src={photo} alt="Department report attachment" />
                  <div className="upload-preview-bar">
                    <span>{photoName || 'Photo attached'}</span>
                    <button
                      type="button"
                      className="btn-text"
                      style={{ color: 'var(--pm-danger)', padding: 0 }}
                      onClick={() => {
                        setPhoto(null);
                        setPhotoName('');
                      }}
                    >
                      <Trash2 size={14} /> Remove
                    </button>
                  </div>
                </div>
              ) : (
                <label className="upload-zone" style={{ minHeight: 92 }}>
                  <Camera size={20} color="var(--pm-info)" />
                  <span style={{ fontSize: 13, fontWeight: 600 }}>Attach Site Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={handlePhotoUpload}
                  />
                </label>
              )}
            </div>

            <div className="form-field-full">
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                <Send size={16} />
                SUBMIT REPORT TO DEPARTMENT
              </button>
            </div>
          </form>
        </div>

        {/* Report History */}
        <div className="surface">
          <h2 className="section-title" style={{ fontSize: 16, marginBottom: 12 }}>
            Report History ({reports.length})
          </h2>
          {reports.length === 0 ? (
            <div className="empty-state">
              <Megaphone size={28} />
              <h3>No department reports yet</h3>
              <p>Submitted reports and control-room responses appear here.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {reports.map((rpt) => (
                <div key={rpt.id} className="record-card">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 6,
                    }}
                  >
                    <span className="mono" style={{ color: 'var(--pm-info)', fontWeight: 600 }}>
                      {rpt.id}
                    </span>
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color:
                          rpt.departmentStatus === 'Closed'
                            ? 'var(--pm-success)'
                            : rpt.departmentStatus === 'Acknowledged'
                            ? 'var(--pm-info)'
                            : 'var(--pm-warning)',
                      }}
                    >
                      {rpt.departmentStatus}
                    </span>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--pm-sidebar-text-active)' }}>
                    {rpt.category}
                  </div>
                  <div className="meta-row">
                    <span className="mono">{rpt.workId}</span>
                    <span className="meta-sep">·</span>
                    <span className="mono">{rpt.complaintId}</span>
                    <span className="meta-sep">·</span>
                    <span>{rpt.currentStatus}</span>
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--pm-text-soft)' }}>{rpt.description}</p>
                  <div className="meta-row">
                    <span>{rpt.location}</span>
                    <span className="meta-sep">·</span>
                    <span className="tabular">{formatDateTime(rpt.createdAt)}</span>
                  </div>
                  {rpt.photo && (
                    <div className="record-thumbs">
                      <img src={rpt.photo} alt="Report site evidence" className="record-thumb" />
                    </div>
                  )}
                  {rpt.departmentResponse && (
                    <div className="record-response">
                      <strong>Department Response:</strong> {rpt.departmentResponse}
                    </div>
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
