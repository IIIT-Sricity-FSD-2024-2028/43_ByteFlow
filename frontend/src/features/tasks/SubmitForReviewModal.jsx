import { useState } from 'react';
import { submitForReview } from './api';
import styles from './SubmitForReviewModal.module.css';

/**
 * Worker's "I'm done" form: asks the farmer to come and inspect the work.
 * The farmer approves it or sends it back. Render with a task to open it.
 */
export default function SubmitForReviewModal({ task, onClose, onSubmitted }) {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!task) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const updated = await submitForReview(task.id, { note: note.trim() });
      onSubmitted?.(updated);
    } catch (err) {
      setError(err?.message || 'Could not request the inspection. Please try again.');
      setBusy(false);
    }
  }

  return (
    <div className={styles.overlay} onClick={() => !busy && onClose?.()}>
      <form className={styles.modal} onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h2 className={styles.title}>Request inspection</h2>
        <p className={styles.subtitle}>
          Your farmer will inspect <strong>{task.title || task.taskName}</strong> and approve it or send it back.
        </p>

        <label className={styles.label} htmlFor="review-note">Note for your farmer <span>(optional)</span></label>
        <textarea
          id="review-note"
          className={styles.textarea}
          rows={4}
          maxLength={1000}
          placeholder="e.g. Finished beds 1–3, the tools are back in the shed."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        {error && <div className={styles.error} role="alert">{error}</div>}

        <div className={styles.actions}>
          <button type="button" className={styles.secondary} onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className={styles.primary} disabled={busy}>{busy ? 'Sending…' : 'Request inspection'}</button>
        </div>
      </form>
    </div>
  );
}
