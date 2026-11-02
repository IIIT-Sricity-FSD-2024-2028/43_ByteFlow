import { useId, useRef, useState } from 'react';
import { formatFileSize } from './formatters';
import styles from './AttachmentUploader.module.css';

export const SUPPORT_ACCEPT = 'image/png,image/jpeg,image/webp,application/pdf';
export const SUPPORT_MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];

/**
 * AttachmentUploader — file picker with contract-matching client validation.
 *
 * Two modes:
 *  1. Deferred (no onUpload): validates the file and calls onSelect(file | null).
 *     Use when the ticket does not exist yet; the page uploads it after create.
 *  2. Immediate (onUpload supplied): validates, uploads via onUpload(file)
 *     (async, returns the attachment metadata) and calls onUploaded(metadata).
 *
 * Props:
 *  - file: controlled File|null (deferred mode)
 *  - onSelect(file|null): deferred-mode change handler
 *  - onUpload(file): immediate-mode async uploader
 *  - onUploaded(metadata): immediate-mode success handler
 *  - disabled, label, hint, maxSizeMb (default 5), accept (default contract list)
 *  - required: marks the field as required (rare; tickets accept optional files)
 *
 * Allowed: PNG, JPEG, WebP, PDF; max 5 MB (contract §4.5). The server validates
 * again — this only gives fast feedback.
 */
export default function AttachmentUploader({
  file = null,
  onSelect,
  onUpload,
  onUploaded,
  disabled = false,
  label = 'Attachment (optional)',
  hint,
  maxSizeMb = 5,
  accept = SUPPORT_ACCEPT,
  required = false,
}) {
  const inputRef = useRef(null);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState(null);
  const inputId = useId();
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const maxBytes = maxSizeMb * 1024 * 1024;

  const selected = file || uploaded;
  const selectedName = selected?.name || selected?.originalFilename || selected?.filename || '';
  const selectedSize = selected?.size || selected?.fileSize;
  const immediate = typeof onUpload === 'function';

  function validate(candidate) {
    if (!candidate) return 'Please choose a file.';
    const type = candidate.type || '';
    if (!ALLOWED_TYPES.includes(type)) {
      return 'Only PNG, JPEG, WebP images or PDF files are allowed.';
    }
    if (candidate.size > maxBytes) {
      return `The file is too large. Maximum size is ${maxSizeMb} MB.`;
    }
    return '';
  }

  async function handleChange(event) {
    const candidate = event.target.files?.[0] || null;
    setError('');
    setUploaded(null);
    if (!candidate) {
      onSelect?.(null);
      return;
    }
    const validationError = validate(candidate);
    if (validationError) {
      setError(validationError);
      if (inputRef.current) inputRef.current.value = '';
      onSelect?.(null);
      return;
    }

    if (!immediate) {
      onSelect?.(candidate);
      return;
    }

    setUploading(true);
    try {
      const metadata = await onUpload(candidate);
      setUploaded(metadata || { originalFilename: candidate.name, fileSize: candidate.size });
      onUploaded?.(metadata);
      if (inputRef.current) inputRef.current.value = '';
    } catch (err) {
      setError(err?.message || 'The file could not be uploaded. Please try again.');
      if (inputRef.current) inputRef.current.value = '';
    } finally {
      setUploading(false);
    }
  }

  function handleRemove() {
    setError('');
    setUploaded(null);
    onSelect?.(null);
    if (inputRef.current) inputRef.current.value = '';
  }

  const describedBy = [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ');

  return (
    <div className={styles.wrap}>
      <span className={styles.label} id={`${inputId}-label`}>
        {label}
        {required ? <span className={styles.required}> *</span> : null}
      </span>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        className={styles.input}
        accept={accept}
        onChange={handleChange}
        disabled={disabled || uploading}
        aria-labelledby={`${inputId}-label`}
        aria-describedby={describedBy || undefined}
        aria-invalid={Boolean(error) || undefined}
      />

      <label htmlFor={inputId} className={`btn-secondary btn-small ${styles.pick}`} aria-disabled={disabled || uploading}>
        {uploading ? 'Uploading…' : selected ? 'Choose a different file' : 'Choose file'}
      </label>

      <p className={styles.hint} id={hintId}>
        {hint || `PNG, JPEG, WebP or PDF · up to ${maxSizeMb} MB.`}
      </p>

      {selectedName ? (
        <div className={styles.selected}>
          <span className={styles.fileMeta}>
            <span className={styles.fileName}>{selectedName}</span>
            <span className={styles.fileSize}>{formatFileSize(selectedSize)}</span>
          </span>
          <button
            type="button"
            className={styles.remove}
            onClick={handleRemove}
            disabled={disabled || uploading}
            aria-label={`Remove attachment ${selectedName}`}
          >
            Remove
          </button>
        </div>
      ) : null}

      {error ? (
        <p className={styles.error} id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
