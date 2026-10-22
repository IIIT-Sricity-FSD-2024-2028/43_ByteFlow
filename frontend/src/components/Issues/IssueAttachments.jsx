import { useEffect, useState } from 'react';
import { fetchIssueAttachment } from '../../services/endpoints';
import styles from './IssueAttachments.module.css';

/**
 * Renders issue photos. Files live in a private directory and are fetched with
 * the caller's session headers, so no public URL is ever embedded.
 */
export default function IssueAttachments({ issueId, attachments = [] }) {
  const [items, setItems] = useState([]);
  const key = Array.isArray(attachments) ? attachments.map((a) => a.filename).join('|') : '';

  useEffect(() => {
    let active = true;
    const urls = [];
    setItems([]);
    if (!issueId || !Array.isArray(attachments) || attachments.length === 0) {
      return () => {};
    }

    (async () => {
      const loaded = [];
      for (const attachment of attachments) {
        try {
          const blob = await fetchIssueAttachment(issueId, attachment.filename);
          const url = URL.createObjectURL(blob);
          urls.push(url);
          loaded.push({ ...attachment, url });
        } catch {
          loaded.push({ ...attachment, url: null });
        }
      }
      if (active) setItems(loaded);
    })();

    return () => {
      active = false;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issueId, key]);

  if (!Array.isArray(attachments) || attachments.length === 0) return null;

  return (
    <div className={styles.wrap} aria-label="Issue photos">
      {items.map((item) =>
        item.url ? (
          <a
            key={item.filename}
            className={styles.thumb}
            href={item.url}
            target="_blank"
            rel="noreferrer"
            title={item.originalName || 'Issue photo'}
          >
            <img src={item.url} alt={item.originalName || 'Issue photo'} data-issue-photo="true" />
          </a>
        ) : (
          <span key={item.filename} className={styles.missing}>
            Photo unavailable
          </span>
        ),
      )}
    </div>
  );
}
