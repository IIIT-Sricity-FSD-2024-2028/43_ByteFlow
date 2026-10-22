import { useState } from 'react';
import {
  escalateIssue,
  reopenIssue,
  respondToEscalation,
  uploadIssueAttachment,
} from '../../services/endpoints';
import { showToast } from '../feedback/Toast';
import styles from './IssueActionModal.module.css';

const COPY = {
  reopen: {
    title: 'Reopen issue',
    hint: 'Explain why the issue is still unresolved (at least 10 characters).',
    submit: 'Reopen issue',
  },
  escalate: {
    title: 'Escalate complaint',
    hint: 'Tell the supervisor/admin what still needs attention.',
    submit: 'Escalate complaint',
  },
  acknowledge: {
    title: 'Acknowledge escalation',
    hint: 'Optional note for the reporter.',
    submit: 'Acknowledge',
  },
  resolve: {
    title: 'Resolve escalation',
    hint: 'Describe how the complaint was resolved.',
    submit: 'Resolve complaint',
  },
};

export default function IssueActionModal({ mode, issue, onClose, onDone }) {
  const copy = COPY[mode] || COPY.reopen;
  const [reason, setReason] = useState('');
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const needsReason = mode === 'reopen';
  const allowPhoto = mode === 'reopen';

  async function submit(event) {
    event.preventDefault();
    const clean = reason.trim();
    if (needsReason && clean.length < 10) {
      setError('Please write at least 10 characters.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      if (mode === 'reopen') {
        await reopenIssue(issue.id, clean);
        if (photo) {
          try {
            await uploadIssueAttachment(issue.id, photo);
          } catch (uploadError) {
            showToast(`Reopened, but the photo failed to upload: ${uploadError?.message || 'error'}`, 'error');
          }
        }
        showToast('Issue reopened', 'success');
      } else if (mode === 'escalate') {
        await escalateIssue(issue.id, clean);
        showToast('Complaint escalated to your supervisor/admin', 'success');
      } else {
        await respondToEscalation(issue.id, mode, clean);
        showToast(mode === 'resolve' ? 'Complaint resolved' : 'Escalation acknowledged', 'success');
      }
      onDone?.();
      onClose?.();
    } catch (err) {
      setError(err?.message || 'Action failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <h3 className={styles.title}>{copy.title}</h3>
        <p className={styles.subtitle}>{issue?.title}</p>
        <p className={styles.hint}>{copy.hint}</p>
        <form onSubmit={submit}>
          {error && <div className={styles.error} role="alert">{error}</div>}
          <textarea
            className={styles.textarea}
            rows={4}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={mode === 'reopen' ? 'What is still wrong?' : 'Add a short note (optional)'}
            required={needsReason}
            maxLength={500}
          />
          {allowPhoto && (
            <label className={styles.fileRow}>
              <span>Add a photo (optional)</span>
              <input
                type="file"
                accept="image/png,image/jpeg"
                onChange={(e) => setPhoto(e.target.files?.[0] || null)}
              />
            </label>
          )}
          <div className={styles.actions}>
            <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? 'Saving…' : copy.submit}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
