import { useState } from 'react';
import { submitForReview } from './api';
import styles from './SubmitForReviewModal.module.css';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/**
 * Worker's "I'm done" form: an optional note and photo go to the farmer,
 * who approves the task or sends it back. Render with a task to open it.
 */
export default function SubmitForReviewModal({ task, onClose, onSubmitted }) {
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!task) return null;

  function handlePhoto(e) {
    const file = e.target.files?.[0] || null;
    setError('');
    if (file && !['image/png', 'image/jpeg'].includes(file.type)) {
      setError('Photo must be a PNG or JPEG image.');
      e.target.value = '';
      return;
    }
    if (file && file.size > MAX_PHOTO_BYTES) {
      setError('Photo must be 5 MB or smaller.');
      e.target.value = '';
      return;
    }
    setPhoto(file);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const updated = await submitForReview(task.id, { note: note.trim(), photo });
      onSubmitted?.(updated);
    } catch (err) {
      setError(err?.message || 'Could not submit the task. Please try again.');
      setBusy(false);
    }
  }

  return (
    <div className={styles.overlay} onClick={() => !busy && onClose?.()}>
      <form className={styles.modal} onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h2 className={styles.title}>Submit for review</h2>
        <p className={styles.subtitle}>
          <strong>{task.title || task.taskName}</strong> goes to your farmer, who will approve it or send it back.
        </p>

        <label className={styles.label} htmlFor="review-note">What did you do? <span>(optional)</span></label>
        <textarea
          id="review-note"
          className={styles.textarea}
          rows={4}
          maxLength={1000}
          placeholder="e.g. Watered all 6 rows, checked the drip lines."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        <label className={styles.label} htmlFor="review-photo">Photo of the work <span>(optional, PNG/JPEG, max 5 MB)</span></label>
        <input id="review-photo" className={styles.file} type="file" accept="image/png,image/jpeg" onChange={handlePhoto} />

        {error && <div className={styles.error} role="alert">{error}</div>}

        <div className={styles.actions}>
          <button type="button" className={styles.secondary} onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className={styles.primary} disabled={busy}>{busy ? 'Submitting…' : 'Submit for review'}</button>
        </div>
      </form>
    </div>
  );
}
