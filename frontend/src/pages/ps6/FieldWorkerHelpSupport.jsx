import { useState } from 'react';
import { Camera, LifeBuoy, Phone, Send, Trash2 } from 'lucide-react';
import { SUPPORT_CATEGORIES } from '../../services/fieldWorkerSeedData.js';
import { formatDateTime, generateId, readImageAsDataUrl } from '../../utils/fieldWorkerWorkUtils.js';
import { PriorityText } from '../../components/ps6/FieldWorkerWorkCard.jsx';

export default function HelpSupportPage({
  profile,
  requests,
  onSubmitRequest,
  onNotify,
}) {
  const [category, setCategory] = useState(SUPPORT_CATEGORIES[0]);
  const [priority, setPriority] = useState('NORMAL');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [attachmentName, setAttachmentName] = useState('');

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setAttachment(dataUrl);
      setAttachmentName(file.name);
      onNotify('Image attached to support request.', 'info');
    } catch (err) {
      onNotify(err.message || 'Unable to read image.', 'error');
    }
    e.target.value = '';
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) {
      onNotify('Please provide both subject and description.', 'warning');
      return;
    }

    const newReq = {
      id: generateId('SUP'),
      category,
      priority,
      subject: subject.trim(),
      description: description.trim(),
      attachment,
      attachmentName,
      status: 'Open',
      createdAt: new Date().toISOString(),
      response: '',
    };

    onSubmitRequest(newReq);
    setSubject('');
    setDescription('');
    setAttachment(null);
    setAttachmentName('');
    setPriority('NORMAL');
  };

  return (
    <>
      <div className="section-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="section-title" style={{ fontSize: 22 }}>
            Help & Support
          </h1>
          <p className="section-subtitle">
            Reach your supervisor or department help desk for tools, safety, or location support
          </p>
        </div>
        <a href={`tel:${profile.supervisorPhone}`} className="btn btn-secondary btn-sm">
          <Phone size={15} />
          Call Supervisor ({profile.supervisorPhone})
        </a>
      </div>

      <div className="split-2">
        <div className="surface">
          <h2 className="section-title" style={{ fontSize: 16, marginBottom: 14 }}>
            Submit Support Request
          </h2>
          <form onSubmit={handleSubmit} className="form-grid form-grid-2">
            <div className="form-field">
              <label className="form-label" htmlFor="sup-cat">
                Support Category<span className="req">*</span>
              </label>
              <select
                id="sup-cat"
                className="form-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {SUPPORT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="sup-prio">
                Priority
              </label>
              <select
                id="sup-prio"
                className="form-select"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                <option value="URGENT">Urgent</option>
                <option value="HIGH">High Priority</option>
                <option value="NORMAL">Normal</option>
              </select>
            </div>

            <div className="form-field form-field-full">
              <label className="form-label" htmlFor="sup-subj">
                Subject<span className="req">*</span>
              </label>
              <input
                id="sup-subj"
                className="form-input"
                placeholder="Brief summary of the issue..."
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
              />
            </div>

            <div className="form-field form-field-full">
              <label className="form-label" htmlFor="sup-desc">
                Description<span className="req">*</span>
              </label>
              <textarea
                id="sup-desc"
                className="form-textarea"
                placeholder="Include pole number, feeder, tool name, or location details..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            <div className="form-field form-field-full">
              <span className="form-label">Optional Image Attachment</span>
              {attachment ? (
                <div className="upload-preview">
                  <img src={attachment} alt="Support attachment preview" />
                  <div className="upload-preview-bar">
                    <span>{attachmentName || 'Image attached'}</span>
                    <button
                      type="button"
                      className="btn-text"
                      style={{ color: 'var(--pm-danger)', padding: 0 }}
                      onClick={() => {
                        setAttachment(null);
                        setAttachmentName('');
                      }}
                    >
                      <Trash2 size={14} /> Remove
                    </button>
                  </div>
                </div>
              ) : (
                <label className="upload-zone" style={{ minHeight: 92 }}>
                  <Camera size={20} color="var(--pm-info)" />
                  <span style={{ fontSize: 13, fontWeight: 600 }}>Attach Photo</span>
                  <input type="file" accept="image/*" className="sr-only" onChange={handleFile} />
                </label>
              )}
            </div>

            <div className="form-field-full">
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                <Send size={16} />
                Submit Support Request
              </button>
            </div>
          </form>
        </div>

        {/* Previous Requests */}
        <div className="surface">
          <h2 className="section-title" style={{ fontSize: 16, marginBottom: 12 }}>
            Previous Support Requests ({requests.length})
          </h2>
          {requests.length === 0 ? (
            <div className="empty-state">
              <LifeBuoy size={28} />
              <h3>No support requests</h3>
              <p>Requests submitted to your supervisor will appear here.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {requests.map((r) => (
                <div key={r.id} className="record-card">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 6,
                    }}
                  >
                    <span className="mono" style={{ fontWeight: 600, color: 'var(--pm-text)' }}>
                      {r.id}
                    </span>
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: r.status === 'Resolved' ? 'var(--pm-success)' : 'var(--pm-warning)',
                      }}
                    >
                      {r.status}
                    </span>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--pm-sidebar-text-active)' }}>
                    {r.subject}
                  </div>
                  <div className="meta-row">
                    <span>{r.category}</span>
                    <span className="meta-sep">·</span>
                    <PriorityText priority={r.priority} />
                    <span className="meta-sep">·</span>
                    <span className="tabular">{formatDateTime(r.createdAt)}</span>
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--pm-text-soft)' }}>{r.description}</p>
                  {r.attachment && (
                    <div className="record-thumbs">
                      <img src={r.attachment} alt="Attached issue" className="record-thumb" />
                    </div>
                  )}
                  {r.response && (
                    <div className="record-response">
                      <strong>Department Response:</strong> {r.response}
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
