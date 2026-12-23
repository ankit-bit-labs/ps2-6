import { useMemo, useState } from 'react';
import { FileText, Info, Inbox, Lock, Reply, RotateCcw, Search, Send, Users } from 'lucide-react';
import Button from '../common/Button.jsx';
import Input from '../common/Input.jsx';
import {
  MESSAGE_TEMPLATES,
  PRIORITIES,
  PRIORITY_ORDER,
  buildDirectory,
  buildGroups,
  canMessage,
  isConsumerUser,
} from '../../services/communicationService.js';
import { ROLES } from '../../utils/constants.js';

const PRIORITY_HINTS = {
  emergency: 'Stays pinned until acknowledged',
  important: 'Needs attention soon',
  information: 'Routine update',
};

const GROUP_SECTIONS = [
  { type: 'role', label: 'By role' },
  { type: 'department', label: 'By department' },
  { type: 'division', label: 'By division' },
];

const plural = (count, word = 'recipient') => `${count} ${word}${count === 1 ? '' : 's'}`;

/**
 * Compose tab. Recipients can be one person, several people, or a group
 * (role, department, division). Consumers can only reply from the Inbox, so
 * they see an informational state unless a reply target is locked in.
 */
export default function ComposePanel({
  user,
  accounts,
  draft,
  onDraftChange,
  replyContext,
  onCancelReply,
  recipientInfo,
  formError,
  onSubmit,
  onReset,
  onGoInbox,
}) {
  const [query, setQuery] = useState('');
  const isConsumer = isConsumerUser(user);
  const replyLocked = Boolean(recipientInfo?.replyLocked);
  const template = draft.templateId
    ? MESSAGE_TEMPLATES.find((item) => item.id === draft.templateId)
    : null;

  const directory = useMemo(() => buildDirectory(accounts), [accounts]);

  const people = useMemo(
    () =>
      directory
        .filter((entry) => entry.id !== user?.id)
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [directory, user?.id]
  );

  const filteredPeople = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return people;
    return people.filter((entry) =>
      [entry.displayName, entry.name, entry.department, entry.division, entry.roleLabel, entry.employeeId]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [people, query]);

  const groups = useMemo(
    () => buildGroups(directory, user).filter((group) => group.allowedIds.length > 0),
    [directory, user]
  );

  const selectedEntries = useMemo(
    () => people.filter((entry) => draft.selectedIds.includes(entry.id)),
    [people, draft.selectedIds]
  );

  const update = (patch) => onDraftChange(patch);

  const togglePerson = (id) => {
    const exists = draft.selectedIds.includes(id);
    update({
      selectedIds: exists
        ? draft.selectedIds.filter((item) => item !== id)
        : [...draft.selectedIds, id],
    });
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit();
  };

  if (isConsumer && !replyContext) {
    return (
      <div className="pm-card">
        <div className="pm-empty">
          <span className="pm-empty-icon">
            <Info size={22} />
          </span>
          <strong>Consumers can only receive messages and reply</strong>
          <p>
            Open a notification in your Inbox and press Reply to answer the sender. To report a new
            issue, please raise a grievance instead.
          </p>
          <Button variant="secondary" size="sm" icon={Inbox} onClick={onGoInbox}>
            Go to Inbox
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form className="pm-card pm-comm-compose" onSubmit={handleSubmit} noValidate>
      <div className="pm-card-head">
        <div>
          <h3 className="pm-card-title">{replyLocked ? 'Reply to message' : 'New message'}</h3>
          <p className="pm-card-subtitle">
            {isConsumer
              ? 'Replies go straight back to the original sender.'
              : 'Send to one person, several people, or a whole group by role, department or division.'}
          </p>
        </div>
        <span className="pm-chip pm-chip--accent pm-comm-count" data-testid="recipient-count">
          <Users size={13} aria-hidden="true" />
          {plural(recipientInfo?.count || 0)} selected
        </span>
      </div>

      {replyContext ? (
        <div className="pm-alert pm-comm-reply-note">
          <Reply size={16} aria-hidden="true" />
          <span>
            Replying to <strong>{replyContext.recipientLabel}</strong>
            {replyLocked ? ' — replies can only be sent to the original sender.' : ' — the recipient is pre-selected.'}
          </span>
          <Button variant="ghost" size="sm" onClick={onCancelReply}>
            Cancel reply
          </Button>
        </div>
      ) : null}

      {template ? (
        <div className="pm-comm-template-note">
          <FileText size={14} aria-hidden="true" />
          Template applied: <strong>{template.title}</strong>
        </div>
      ) : null}

      <div className="pm-comm-compose-grid">
        <section className="pm-comm-compose-section" aria-label="Recipients">
          <div className="pm-comm-section-title">
            <Users size={15} aria-hidden="true" />
            <span>Recipients</span>
          </div>

          {replyLocked ? (
            <div className="pm-comm-locked" data-testid="locked-recipient">
              <span className="pm-comm-locked-icon">
                <Lock size={15} aria-hidden="true" />
              </span>
              <div>
                <strong>{replyContext?.recipientLabel || recipientInfo?.labels?.[0] || 'Original sender'}</strong>
                <span>Locked reply recipient</span>
              </div>
            </div>
          ) : (
            <>
              <div className="pm-comm-mode" role="group" aria-label="Recipient selection mode">
                <button
                  type="button"
                  className={`pm-comm-mode-btn${draft.mode === 'people' ? ' is-active' : ''}`}
                  aria-pressed={draft.mode === 'people'}
                  onClick={() => update({ mode: 'people' })}
                >
                  People
                </button>
                <button
                  type="button"
                  className={`pm-comm-mode-btn${draft.mode === 'group' ? ' is-active' : ''}`}
                  aria-pressed={draft.mode === 'group'}
                  onClick={() => update({ mode: 'group' })}
                >
                  Group
                </button>
              </div>

              {draft.mode === 'people' ? (
                <div className="pm-comm-people">
                  <div className="pm-searchbar pm-comm-people-search">
                    <Search size={15} aria-hidden="true" className="pm-searchbar-icon" />
                    <input
                      type="search"
                      id="comm-people-search"
                      className="pm-searchbar-input"
                      placeholder="Search people or departments"
                      aria-label="Search recipients"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                    />
                  </div>

                  {selectedEntries.length ? (
                    <div className="pm-chip-list pm-comm-selected" aria-label="Selected recipients">
                      {selectedEntries.map((entry) => (
                        <span key={entry.id} className="pm-chip pm-chip--accent">
                          {entry.displayName}
                          <button
                            type="button"
                            className="pm-chip-remove"
                            aria-label={`Remove ${entry.displayName}`}
                            onClick={() => togglePerson(entry.id)}
                          >
                            &times;
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <div className="pm-comm-people-list" role="group" aria-label="Available people">
                    {filteredPeople.length ? (
                      filteredPeople.map((entry) => {
                        const allowed = canMessage(user, entry);
                        const checked = draft.selectedIds.includes(entry.id);
                        return (
                          <label
                            key={entry.id}
                            className={`pm-comm-person${checked ? ' is-selected' : ''}${
                              allowed ? '' : ' is-disabled'
                            }`}
                            title={
                              allowed
                                ? ''
                                : 'You can only message your own department or team, and Authority.'
                            }
                          >
                            <input
                              type="checkbox"
                              className="pm-checkbox"
                              checked={checked}
                              disabled={!allowed}
                              onChange={() => togglePerson(entry.id)}
                            />
                            <span className="pm-comm-person-copy">
                              <strong>{entry.displayName}</strong>
                              <span>
                                {entry.roleLabel} · {entry.department}
                              </span>
                            </span>
                            {allowed ? (
                              entry.role === ROLES.CONSUMER ? (
                                <span className="pm-badge">Receive only</span>
                              ) : null
                            ) : (
                              <span className="pm-badge pm-comm-restricted">
                                <Lock size={11} aria-hidden="true" /> Restricted
                              </span>
                            )}
                          </label>
                        );
                      })
                    ) : (
                      <p className="pm-comm-empty-note">No people match “{query}”.</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="pm-comm-groups">
                  {groups.length ? (
                    GROUP_SECTIONS.map((section) => {
                      const items = groups.filter((group) => group.type === section.type);
                      if (!items.length) return null;
                      return (
                        <div key={section.type} className="pm-comm-group-section">
                          <span className="pm-comm-section-label">{section.label}</span>
                          <div className="pm-comm-group-list">
                            {items.map((group) => {
                              const active = draft.groupId === group.id;
                              return (
                                <button
                                  key={group.id}
                                  type="button"
                                  className={`pm-comm-group${active ? ' is-active' : ''}`}
                                  aria-pressed={active}
                                  onClick={() => update({ groupId: group.id })}
                                >
                                  <strong>{group.label}</strong>
                                  <span>{plural(group.count)}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <p className="pm-comm-empty-note">
                      No groups are available for your role. Select people instead.
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        <section className="pm-comm-compose-section" aria-label="Message">
          <div className="pm-comm-section-title">
            <FileText size={15} aria-hidden="true" />
            <span>Message</span>
          </div>

          <Input
            id="comm-subject"
            label="Subject"
            required
            maxLength={120}
            placeholder="What is this message about?"
            value={draft.subject}
            onChange={(event) => update({ subject: event.target.value })}
          />

          <div className="pm-field pm-comm-priority-field">
            <span className="pm-field-label" id="comm-priority-label">
              Priority
            </span>
            <div className="pm-comm-priority" role="group" aria-labelledby="comm-priority-label">
              {PRIORITY_ORDER.map((id) => {
                const priority = PRIORITIES[id];
                const active = draft.priority === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`pm-comm-priority-btn is-${id}${active ? ' is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => update({ priority: id })}
                  >
                    <span className="pm-comm-priority-dot" aria-hidden="true" />
                    <span className="pm-comm-priority-copy">
                      <strong>{priority.label}</strong>
                      <span>{PRIORITY_HINTS[id]}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <Input
            as="textarea"
            id="comm-message"
            label="Message"
            required
            rows={7}
            placeholder="Write your message…"
            value={draft.message}
            onChange={(event) => update({ message: event.target.value })}
            hint="Recipients see your name, department, priority and this message. Other recipients are never shown."
          />
        </section>
      </div>

      {formError ? (
        <p className="pm-comm-form-error" role="alert">
          {formError}
        </p>
      ) : null}

      <div className="pm-comm-compose-foot">
        <span className="pm-toolbar-count">
          {recipientInfo?.count
            ? `Will be sent to ${plural(recipientInfo.count)}${
                recipientInfo.groupLabel ? ` · ${recipientInfo.groupLabel}` : ''
              }`
            : 'No recipients selected yet'}
        </span>
        <div className="pm-comm-compose-actions">
          <Button variant="ghost" size="sm" icon={RotateCcw} onClick={onReset}>
            Clear
          </Button>
          <Button variant="primary" type="submit" icon={Send}>
            {replyLocked ? 'Send reply' : 'Send message'}
          </Button>
        </div>
      </div>
    </form>
  );
}
