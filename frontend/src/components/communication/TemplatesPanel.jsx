import { FileText, Info, Inbox, PenSquare } from 'lucide-react';
import Button from '../common/Button.jsx';
import PriorityBadge from './PriorityBadge.jsx';
import { MESSAGE_TEMPLATES } from '../../services/communicationService.js';

/**
 * Templates tab: ready-made notices that pre-fill the Compose form (subject,
 * message, priority and template marker). Nothing is sent until the user
 * reviews the pre-filled form and confirms.
 */
export default function TemplatesPanel({ isConsumer, onUseTemplate, onGoInbox }) {
  if (isConsumer) {
    return (
      <div className="pm-card">
        <div className="pm-empty">
          <span className="pm-empty-icon">
            <Info size={22} />
          </span>
          <strong>Consumers can only receive messages and reply</strong>
          <p>Templates are available to Authority, department and field staff accounts.</p>
          <Button variant="secondary" size="sm" icon={Inbox} onClick={onGoInbox}>
            Go to Inbox
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="pm-card">
      <div className="pm-card-head">
        <div>
          <h3 className="pm-card-title">Message templates</h3>
          <p className="pm-card-subtitle">
            Pick a template to pre-fill Compose — you can still edit everything before sending.
          </p>
        </div>
        <span className="pm-chip">
          <FileText size={13} aria-hidden="true" />
          {MESSAGE_TEMPLATES.length} templates
        </span>
      </div>

      <div className="pm-comm-template-grid">
        {MESSAGE_TEMPLATES.map((template) => (
          <article key={template.id} className="pm-comm-template">
            <div className="pm-comm-template-head">
              <PriorityBadge priority={template.priority} />
            </div>
            <h4>{template.title}</h4>
            <p className="pm-comm-template-desc">{template.description}</p>
            <div className="pm-comm-template-preview">
              <span>Subject</span>
              <strong>{template.subject}</strong>
              <span>Message</span>
              <p>{template.body}</p>
            </div>
            <div className="pm-comm-template-foot">
              <Button
                variant="secondary"
                size="sm"
                icon={PenSquare}
                onClick={() => onUseTemplate(template)}
                aria-label={`Use template ${template.title}`}
              >
                Use template
              </Button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
