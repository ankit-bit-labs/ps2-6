import { useCallback, useMemo, useState } from 'react';
import { Bell, FileText, Inbox as InboxIcon, PenSquare, Send } from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import PriorityBadge from '../../components/communication/PriorityBadge.jsx';
import InboxPanel from '../../components/communication/InboxPanel.jsx';
import ComposePanel from '../../components/communication/ComposePanel.jsx';
import SentPanel from '../../components/communication/SentPanel.jsx';
import TemplatesPanel from '../../components/communication/TemplatesPanel.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import {
  findReplyRecipient,
  getDirectoryAccounts,
  isConsumerUser,
  resolveRecipients,
} from '../../services/communicationService.js';

const TABS = [
  { id: 'inbox', label: 'Inbox', icon: InboxIcon },
  { id: 'compose', label: 'Compose', icon: PenSquare },
  { id: 'sent', label: 'Sent', icon: Send },
  { id: 'templates', label: 'Templates', icon: FileText },
];

const EMPTY_DRAFT = {
  mode: 'people',
  selectedIds: [],
  groupId: '',
  subject: '',
  message: '',
  priority: 'information',
  templateId: null,
};

/**
 * Communication (/communication).
 *
 * One page for every notification: the Communication Centre tabs (Inbox,
 * Compose, Sent, Templates) plus the consumer page's search box and category
 * tabs. Every rule (departments, priorities, recipient permissions, consumer
 * aliases, delivery, read receipts, welcome copy migration) lives in
 * communicationService.js; this page and NotificationContext only orchestrate
 * UI state, so a real API can replace the service layer later.
 */
export default function Communication() {
  const { user } = useAuth();
  const {
    notifications,
    unreadCount,
    sentMessages,
    markRead,
    markAllRead,
    deleteNotification,
    clearRead,
    sendMessage,
    toast,
  } = useNotifications();

  const [tab, setTab] = useState('inbox');
  const [replyContext, setReplyContext] = useState(null);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [formError, setFormError] = useState('');

  const isConsumer = isConsumerUser(user);

  // Re-read the account directory when the signed-in user changes so newly
  // created accounts/divisions show up when switching demo users.
  const accounts = useMemo(() => getDirectoryAccounts(), [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const recipientInfo = useMemo(
    () => resolveRecipients({ viewer: user, accounts, draft, replyTarget: replyContext }),
    [user, accounts, draft, replyContext]
  );

  const canReply = useCallback(
    (notification) => Boolean(findReplyRecipient(user, accounts, notification)),
    [user, accounts]
  );

  const readCount = notifications.length - unreadCount;
  const showComposeAction = !isConsumer && tab !== 'compose';

  const switchTab = (next) => {
    setFormError('');
    setTab(next);
  };

  const handleStartCompose = () => {
    setReplyContext(null);
    setDraft(EMPTY_DRAFT);
    setFormError('');
    setTab('compose');
  };

  const handleGoInbox = () => {
    setReplyContext(null);
    setFormError('');
    setTab('inbox');
  };

  const handleDraftChange = (patch) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    if (formError) setFormError('');
  };

  const handleResetDraft = () => {
    setReplyContext(null);
    setDraft(EMPTY_DRAFT);
    setFormError('');
  };

  const handleCancelReply = () => {
    setReplyContext(null);
    setDraft(EMPTY_DRAFT);
    setFormError('');
  };

  const handleMarkAll = () => {
    if (!unreadCount) {
      toast('Everything is already marked as read.', 'info');
      return;
    }
    markAllRead();
    toast('All notifications marked as read.', 'success', { title: 'Inbox updated' });
  };

  const handleClearRead = () => {
    if (!readCount) {
      toast('There are no read notifications to clear.', 'info');
      return;
    }
    clearRead();
    toast(`${readCount} read notification(s) cleared.`, 'info', { title: 'Inbox cleaned' });
  };

  const handleDelete = (id) => {
    const removed = deleteNotification(id);
    if (!removed) {
      toast('Unacknowledged Emergency messages stay pinned. Acknowledge it first.', 'warning', {
        title: 'Emergency pinned',
      });
      return;
    }
    toast('Notification removed.', 'info');
  };

  const handleReply = (notification) => {
    const target = findReplyRecipient(user, accounts, notification);
    if (!target) {
      toast('You cannot reply to this notification.', 'info');
      return;
    }
    const subject = /^re:/i.test(notification.title) ? notification.title : `Re: ${notification.title}`;
    setReplyContext({
      notificationId: notification.id,
      recipientId: target.id,
      recipientLabel: target.displayName,
    });
    setDraft({
      ...EMPTY_DRAFT,
      ...(isConsumer ? {} : { mode: 'people', selectedIds: [target.id] }),
      subject,
    });
    setFormError('');
    setTab('compose');
  };

  const handleUseTemplate = (template) => {
    if (isConsumer) {
      toast('Consumers can only receive messages and reply.', 'info');
      return;
    }
    setReplyContext(null);
    setDraft({
      ...EMPTY_DRAFT,
      subject: template.subject,
      message: template.body,
      priority: template.priority,
      templateId: template.id,
    });
    setFormError('');
    setTab('compose');
    toast(`Template “${template.title}” loaded into Compose.`, 'success', { title: 'Template applied' });
  };

  const handleSendClick = () => {
    if (!recipientInfo.count) {
      setFormError(
        isConsumer
          ? 'Choose a notification to reply to from the Inbox.'
          : 'Select at least one recipient.'
      );
      return;
    }
    if (!draft.subject.trim()) {
      setFormError('Enter a subject.');
      return;
    }
    if (!draft.message.trim()) {
      setFormError('Write a message.');
      return;
    }
    setFormError('');
    setConfirmOpen(true);
  };

  const handleConfirmSend = () => {
    try {
      const result = sendMessage({
        recipientIds: recipientInfo.ids,
        groupLabel: recipientInfo.groupLabel,
        subject: draft.subject,
        body: draft.message,
        priority: draft.priority,
        templateId: draft.templateId,
        isReply: Boolean(replyContext),
        replyToUserId: replyContext?.recipientId || null,
        replyToNotificationId: replyContext?.notificationId || null,
      });
      setConfirmOpen(false);
      setReplyContext(null);
      setDraft(EMPTY_DRAFT);
      setFormError('');
      toast(
        `Message sent to ${result.recipientCount} recipient${result.recipientCount === 1 ? '' : 's'}.`,
        'success',
        { title: 'Message sent' }
      );
      setTab('sent');
    } catch (error) {
      setConfirmOpen(false);
      const message = error?.message || 'Unable to send the message.';
      setFormError(message);
      setTab('compose');
      toast(message, 'error', { title: 'Send failed' });
    }
  };

  const tabCount = (id) => {
    if (id === 'inbox') return unreadCount;
    if (id === 'sent') return sentMessages.length;
    return 0;
  };

  const confirmLabels = recipientInfo.labels || [];
  const confirmVisible = confirmLabels.slice(0, 12);
  const confirmExtra = confirmLabels.length - confirmVisible.length;

  return (
    <section className="pm-page pm-comm-page">
      <div className="pm-page-head">
        <div className="pm-page-head-copy">
          <span className="pm-eyebrow">
            <Bell size={14} /> Communication
          </span>
          <h2>Communication</h2>
          <p>
            Receive department notifications and send messages to a person, several people or a group
            {isConsumer ? ' — consumers can receive messages and reply from the Inbox.' : '.'}
          </p>
        </div>
        {showComposeAction ? (
          <div className="pm-page-actions">
            <Button variant="primary" icon={PenSquare} onClick={handleStartCompose}>
              Compose
            </Button>
          </div>
        ) : null}
      </div>

      <div className="pm-comm-tabsbar">
        <div className="pm-filter-tabs pm-comm-tabs" role="tablist" aria-label="Communication sections">
          {TABS.map((item) => {
            const Icon = item.icon;
            const count = tabCount(item.id);
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`comm-tab-${item.id}`}
                aria-selected={active}
                aria-controls={`comm-panel-${item.id}`}
                className={`pm-filter-tab${active ? ' is-active' : ''}`}
                onClick={() => switchTab(item.id)}
              >
                <Icon size={14} aria-hidden="true" />
                {item.label}
                {item.id === 'inbox' || (item.id === 'sent' && count > 0) ? (
                  <span
                    className="pm-filter-tab-count"
                    aria-label={
                      item.id === 'inbox' ? `${count} unread notifications` : `${count} sent messages`
                    }
                  >
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div
        id={`comm-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`comm-tab-${tab}`}
        className="pm-comm-panel"
      >
        {tab === 'inbox' ? (
          <InboxPanel
            notifications={notifications}
            unreadCount={unreadCount}
            onMarkRead={markRead}
            onMarkAllRead={handleMarkAll}
            onDelete={handleDelete}
            onClearRead={handleClearRead}
            onReply={handleReply}
            canReply={canReply}
          />
        ) : null}

        {tab === 'compose' ? (
          <ComposePanel
            user={user}
            accounts={accounts}
            draft={draft}
            onDraftChange={handleDraftChange}
            replyContext={replyContext}
            onCancelReply={handleCancelReply}
            recipientInfo={recipientInfo}
            formError={formError}
            onSubmit={handleSendClick}
            onReset={handleResetDraft}
            onGoInbox={handleGoInbox}
          />
        ) : null}

        {tab === 'sent' ? (
          <SentPanel messages={sentMessages} isConsumer={isConsumer} onCompose={handleStartCompose} />
        ) : null}

        {tab === 'templates' ? (
          <TemplatesPanel
            isConsumer={isConsumer}
            onUseTemplate={handleUseTemplate}
            onGoInbox={handleGoInbox}
          />
        ) : null}
      </div>

      <p className="pm-alert">
        <Bell size={16} aria-hidden="true" />
        <span>
          Messages and notifications are stored locally in this browser for the demo. Sending creates
          an isolated Inbox entry for each recipient — recipients never see each other, and consumers
          appear only by meter alias. A real messaging API can replace the Communication service layer
          later.
        </span>
      </p>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm sending"
        subtitle="Review the details before delivering this message to the demo inbox."
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" icon={Send} onClick={handleConfirmSend}>
              {replyContext ? 'Send reply' : 'Send message'}
            </Button>
          </>
        }
      >
        <dl className="pm-kv-list pm-comm-confirm-list">
          <div className="pm-kv">
            <dt>Recipients</dt>
            <dd data-testid="confirm-recipient-count">
              {recipientInfo.count} recipient{recipientInfo.count === 1 ? '' : 's'}
              {recipientInfo.groupLabel ? ` · ${recipientInfo.groupLabel}` : ''}
            </dd>
          </div>
          <div className="pm-kv">
            <dt>Priority</dt>
            <dd>
              <PriorityBadge priority={draft.priority} />
            </dd>
          </div>
          <div className="pm-kv">
            <dt>Subject</dt>
            <dd>{draft.subject.trim()}</dd>
          </div>
          {replyContext ? (
            <div className="pm-kv">
              <dt>Type</dt>
              <dd>Reply to {replyContext.recipientLabel}</dd>
            </div>
          ) : null}
        </dl>

        <div className="pm-comm-confirm-block">
          <span className="pm-comm-section-label">Recipients</span>
          <div className="pm-chip-list">
            {confirmVisible.map((label) => (
              <span key={label} className="pm-chip">
                {label}
              </span>
            ))}
            {confirmExtra > 0 ? <span className="pm-chip">+{confirmExtra} more</span> : null}
          </div>
        </div>

        <div className="pm-comm-confirm-block">
          <span className="pm-comm-section-label">Message</span>
          <p className="pm-comm-confirm-message">{draft.message.trim()}</p>
        </div>
      </Modal>
    </section>
  );
}
