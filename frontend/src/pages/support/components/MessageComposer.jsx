import { useId, useRef, useState } from 'react';
import styles from './MessageComposer.module.css';

/**
 * MessageComposer — reply box shared by the customer, agent and admin surfaces.
 *
 * Props:
 *  - onSubmit(body): async handler. The body is already trimmed. Throwing (or a
 *    rejected promise) keeps the text in the box and shows the error inline, so
 *    a failed reply never loses what the user typed.
 *  - disabled + disabledReason: render a disabled composer with the reason
 *    (e.g. "Reopen the ticket to reply") instead of hiding the control.
 *  - label, placeholder, submitLabel, helperText
 *  - maxLength (default 5000 — matches the API contract), minLength (default 1)
 *  - variant: 'default' | 'internal' (internal tints the box and is used by
 *    InternalNoteComposer)
 *  - rows: textarea height
 *
 * A submitting guard prevents double submissions from Enter + click.
 */
export default function MessageComposer({
  onSubmit,
  disabled = false,
  disabledReason = '',
  label = 'Your message',
  placeholder = 'Write a message…',
  submitLabel = 'Send message',
  helperText = '',
  maxLength = 5000,
  minLength = 1,
  variant = 'default',
  rows = 4,
}) {
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const guard = useRef(false);
  const id = useId();
  const errorId = `${id}-error`;
  const helperId = `${id}-helper`;
  const counterId = `${id}-counter`;
  const remaining = maxLength - body.length;

  async function handleSubmit(event) {
    event.preventDefault();
    if (guard.current || disabled) return;
    const value = body.trim();
    if (value.length < minLength) {
      setError(`Please write at least ${minLength} character${minLength === 1 ? '' : 's'}.`);
      return;
    }
    if (value.length > maxLength) {
      setError(`Please keep the message under ${maxLength} characters.`);
      return;
    }
    setError('');
    guard.current = true;
    setSubmitting(true);
    try {
      await onSubmit?.(value);
      setBody('');
    } catch (err) {
      setError(err?.message || 'Your message could not be sent. Please try again.');
    } finally {
      guard.current = false;
      setSubmitting(false);
    }
  }

  const describedBy = [helperText ? helperId : '', error ? errorId : '', counterId].filter(Boolean).join(' ');

  return (
    <form
      className={`${styles.wrap} ${variant === 'internal' ? styles.internal : ''}`}
      onSubmit={handleSubmit}
      aria-busy={submitting || undefined}
    >
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>

      {disabled && disabledReason ? (
        <p className={styles.disabledNote} role="note">
          {disabledReason}
        </p>
      ) : null}

      <textarea
        id={id}
        className={styles.textarea}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        disabled={disabled || submitting}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy}
      />

      <div className={styles.footer}>
        <div className={styles.meta}>
          {helperText ? (
            <span id={helperId} className={styles.helper}>
              {helperText}
            </span>
          ) : (
            <span />
          )}
          <span id={counterId} className={`${styles.counter} ${remaining < 200 ? styles.counterLow : ''}`}>
            {body.length}/{maxLength}
          </span>
        </div>
        <button type="submit" className="btn-primary" disabled={disabled || submitting}>
          {submitting ? 'Sending…' : submitLabel}
        </button>
      </div>

      {error ? (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
