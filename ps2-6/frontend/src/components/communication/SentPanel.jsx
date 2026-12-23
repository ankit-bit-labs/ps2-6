import { CheckCheck, PenSquare, Reply, Send } from 'lucide-react';
import Button from '../common/Button.jsx';
import PriorityBadge from './PriorityBadge.jsx';
import { formatDateTime, relativeTime } from '../../utils/formatDate.js';

const MAX_LABELS = 6;

const recipientSummary = (message) => {
  const labels = (message.recipientLabels || []).map((item) => item.label).filter(Boolean);
  if (!labels.length) return { text: '—', full: '' };
  const visible = labels.slice(0, MAX_LABELS).join(', ');
  const extra = labels.length - MAX_LABELS;
  return {
    text: extra > 0 ? `${visible} +${extra} more` : visible,
    full: labels.join(', '),
  };
};

/**
 * Sent tab: every message the current user sent, with recipient aliases and
 * a read receipt count (e.g. "3 of 5 read"). Read counts update live when the
 * signed-in recipient acknowledges the message in another tab/session.
 */
export default function SentPanel({ messages, isConsumer, onCompose }) {
  if (!messages.length) {
    return (
      <div className="pm-card">
        <div className="pm-empty">
          <span className="pm-empty-icon">
            <Send size={22} />
          </span>
          <strong>No sent messages yet</strong>
          <p>
            {isConsumer
              ? 'Consumers can only receive messages and reply from the Inbox. Your replies will appear here.'
              : 'Messages you send to a person, several people or a group will appear here with read counts.'}
          </p>
          {!isConsumer ? (
            <Button variant="secondary" size="sm" icon={PenSquare} onClick={onCompose}>
              Compose a message
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="pm-card">
      <div className="pm-card-head">
        <div>
          <h3 className="pm-card-title">Sent messages</h3>
          <p className="pm-card-subtitle">
            Read receipts update as recipients acknowledge your message in their Inbox.
          </p>
        </div>
        <span className="pm-toolbar-count">
          {messages.length} sent
        </span>
      </div>

      <div className="pm-comm-sent-list">
        {messages.map((message) => {
          const recipients = recipientSummary(message);
          const total = message.recipientCount || 0;
          const read = message.readCount || 0;
          const complete = total > 0 && read >= total;
          const percent = total > 0 ? Math.round((read / total) * 100) : 0;
          return (
            <article key={message.id} className="pm-comm-sent-item">
              <div className="pm-comm-sent-head">
                <div className="pm-comm-sent-title">
                  <strong>{message.subject}</strong>
                  <PriorityBadge priority={message.priority} />
                  {message.isReply ? (
                    <span className="pm-badge pm-comm-reply-chip">
                      <Reply size={11} aria-hidden="true" /> Reply
                    </span>
                  ) : null}
                </div>
                <span
                  className="pm-notification-time"
                  title={formatDateTime(message.createdAt)}
                >
                  {relativeTime(message.createdAt)}
                </span>
              </div>

              <div className="pm-comm-sent-meta">
                <span className="pm-comm-sent-to">To:</span>
                {message.groupLabel ? (
                  <span className="pm-chip pm-chip--accent">{message.groupLabel}</span>
                ) : null}
                <span className="pm-comm-recipient-labels" title={recipients.full}>
                  {recipients.text}
                </span>
              </div>

              <p className="pm-comm-sent-body">{message.body}</p>

              <div className="pm-comm-sent-foot">
                <span
                  className={`pm-comm-read-count${complete ? ' is-complete' : ''}`}
                  data-testid="read-count"
                >
                  {complete ? <CheckCheck size={14} aria-hidden="true" /> : null}
                  {read} of {total} read
                </span>
                <div
                  className="pm-comm-read-track"
                  role="progressbar"
                  aria-label="Read receipts"
                  aria-valuemin={0}
                  aria-valuemax={total}
                  aria-valuenow={read}
                >
                  <span
                    className={`pm-comm-read-fill${complete ? ' is-complete' : ''}`}
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
