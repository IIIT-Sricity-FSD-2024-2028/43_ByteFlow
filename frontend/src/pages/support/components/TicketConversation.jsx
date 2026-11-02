import AttachmentList from './AttachmentList';
import EmptyState from './EmptyState';
import { formatDateTime, isInternalMessage, messageAuthor, roleLabel, toDate } from './formatters';
import styles from './TicketConversation.module.css';

/**
 * TicketConversation — chronological message thread.
 *
 * Props:
 *  - messages: array of { id, body, senderUserId, senderRole, senderName,
 *    visibility, isSystem, createdAt, attachments }
 *  - currentUserId: highlights the caller's own messages ("You")
 *  - showVisibility: when true renders INTERNAL notes (agent/admin workspace).
 *    Default false, and internal messages are dropped defensively even if a
 *    customer payload ever contained one.
 *  - loading / error / onRetry
 *  - emptyTitle / emptyDescription
 *  - onDownloadAttachment(attachment) + downloadingId: forwarded to AttachmentList
 *  - ariaLabel
 */
export default function TicketConversation({
  messages = [],
  currentUserId,
  showVisibility = false,
  loading = false,
  error = '',
  onRetry,
  emptyTitle = 'No messages yet',
  emptyDescription = 'Messages between you and the support team will appear here.',
  onDownloadAttachment,
  downloadingId,
  ariaLabel = 'Conversation',
}) {
  if (loading) {
    return (
      <div className={styles.state} role="status" aria-live="polite">
        <span className={styles.spinner} aria-hidden="true" />
        Loading conversation…
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-banner" role="alert">
        <div className={styles.errorRow}>
          <span>{error}</span>
          {onRetry ? (
            <button type="button" className="btn-secondary btn-small" onClick={onRetry}>
              Retry
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  const items = (Array.isArray(messages) ? messages : [])
    .filter((message) => showVisibility || !isInternalMessage(message))
    .slice()
    .sort((a, b) => {
      const left = toDate(a.createdAt)?.getTime() ?? 0;
      const right = toDate(b.createdAt)?.getTime() ?? 0;
      if (left !== right) return left - right;
      return (Number(a.id) || 0) - (Number(b.id) || 0);
    });

  if (!items.length) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <ol className={styles.thread} aria-label={ariaLabel}>
      {items.map((message, index) => {
        const internal = isInternalMessage(message);
        const mine =
          currentUserId !== undefined &&
          currentUserId !== null &&
          message.senderUserId !== undefined &&
          Number(message.senderUserId) === Number(currentUserId);
        const created = toDate(message.createdAt);

        if (message.isSystem) {
          return (
            <li key={message.id ?? `system-${index}`} className={styles.system}>
              <span>{message.body}</span>
              <time dateTime={created ? created.toISOString() : undefined}>{formatDateTime(message.createdAt)}</time>
            </li>
          );
        }

        return (
          <li
            key={message.id ?? `message-${index}`}
            className={`${styles.message} ${mine ? styles.mine : ''} ${internal ? styles.internal : ''}`}
          >
            <div className={styles.bubble}>
              <header className={styles.header}>
                <span className={styles.author}>{messageAuthor(message, currentUserId)}</span>
                <span className={styles.role}>{roleLabel(message.senderRole)}</span>
                {internal ? <span className={styles.internalTag}>Internal note</span> : null}
                <time className={styles.time} dateTime={created ? created.toISOString() : undefined}>
                  {formatDateTime(message.createdAt)}
                </time>
              </header>
              <p className={styles.body}>{message.body}</p>
              {Array.isArray(message.attachments) && message.attachments.length ? (
                <AttachmentList
                  compact
                  attachments={message.attachments}
                  onDownload={onDownloadAttachment}
                  downloadingId={downloadingId}
                />
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
