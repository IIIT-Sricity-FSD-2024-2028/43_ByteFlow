import { formatFileSize } from './formatters';
import styles from './AttachmentList.module.css';

/**
 * AttachmentList — renders downloadable attachments for a ticket or message.
 *
 * Props:
 *  - attachments: [{ id, originalFilename, mimeType, fileSize }]
 *  - onDownload(attachment): REQUIRED for the buttons to work; the caller runs
 *    the authenticated fetch and saves the blob (never hotlink the API).
 *  - downloadingId: id currently being fetched (shows "Downloading…")
 *  - title: optional section heading
 *  - emptyMessage: optional copy shown when the list is empty. When omitted the
 *    component renders nothing for an empty list.
 *  - compact: tighter layout for message bubbles
 */
export default function AttachmentList({
  attachments = [],
  onDownload,
  downloadingId,
  title,
  emptyMessage,
  compact = false,
  className = '',
}) {
  const items = Array.isArray(attachments) ? attachments : [];
  if (!items.length && !emptyMessage) return null;

  return (
    <div className={`${styles.wrap} ${compact ? styles.compact : ''} ${className}`}>
      {title ? <h4 className={styles.title}>{title}</h4> : null}
      {items.length ? (
        <ul className={styles.list}>
          {items.map((attachment) => {
            const name = attachment.originalFilename || attachment.filename || 'Attachment';
            const busy = String(downloadingId) === String(attachment.id);
            return (
              <li key={attachment.id} className={styles.item}>
                <span className={styles.icon} aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7">
                    <path d="M14 3v5h5" strokeLinejoin="round" />
                    <path d="M6 3h8l5 5v13H6z" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className={styles.meta}>
                  <span className={styles.name} title={name}>
                    {name}
                  </span>
                  <span className={styles.size}>
                    {formatFileSize(attachment.fileSize || attachment.size)}
                    {attachment.mimeType ? ` · ${attachment.mimeType}` : ''}
                  </span>
                </span>
                <button
                  type="button"
                  className={`btn-secondary btn-small ${styles.button}`}
                  onClick={() => onDownload?.(attachment)}
                  disabled={!onDownload || busy}
                  aria-label={`Download ${name}`}
                >
                  {busy ? 'Downloading…' : 'Download'}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className={styles.empty}>{emptyMessage}</p>
      )}
    </div>
  );
}
