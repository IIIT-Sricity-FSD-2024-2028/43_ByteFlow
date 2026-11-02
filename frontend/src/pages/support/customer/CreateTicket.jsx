import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiClient as api } from '../../../services/apiClient';
import useSupportQuery from '../components/useSupportQuery';
import AttachmentUploader from '../components/AttachmentUploader';
import { normalizeList } from '../components/formatters';
import { supportLinks } from './links';
import styles from './support.module.css';

const PRIORITIES = [
  { value: 'LOW', label: 'Low', hint: 'A minor question or suggestion' },
  { value: 'MEDIUM', label: 'Medium', hint: 'Something is not working as expected' },
  { value: 'HIGH', label: 'High', hint: 'It is blocking my work' },
  { value: 'URGENT', label: 'Urgent', hint: 'Time-critical and needs fast attention' },
];

const LIMITS = { subjectMin: 3, subjectMax: 200, descriptionMin: 10, descriptionMax: 5000 };

/**
 * CreateTicket — POST /support/tickets (then POST /support/tickets/:id/attachments
 * when the user picked a file; the ticket must exist before a file can be
 * uploaded, so the upload runs right after creation).
 */
export default function CreateTicket({ roleBase = '/farmer' }) {
  const links = supportLinks(roleBase);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const categoriesQuery = useSupportQuery(() => api.supportCategories(), []);

  const [form, setForm] = useState({
    subject: '',
    categoryId: searchParams.get('categoryId') || '',
    description: '',
    priority: 'MEDIUM',
  });
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const [suggestions, setSuggestions] = useState([]);
  const [suggestionState, setSuggestionState] = useState('idle');

  const categories = normalizeList(categoriesQuery.data);
  const subjectLength = form.subject.trim().length;
  const descriptionLength = form.description.trim().length;

  // Best-effort KB suggestions for the draft subject (contract §4.8: ?q=<subject words>).
  useEffect(() => {
    const q = form.subject.trim();
    if (q.length < 3) {
      setSuggestions([]);
      setSuggestionState('idle');
      return undefined;
    }
    let active = true;
    setSuggestionState('loading');
    const timer = window.setTimeout(async () => {
      try {
        const data = await api.getSupportKb({ q });
        if (!active) return;
        setSuggestions(normalizeList(data, ['articles']).slice(0, 3));
        setSuggestionState('ready');
      } catch {
        if (!active) return;
        setSuggestions([]);
        setSuggestionState('error');
      }
    }, 500);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [form.subject]);

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => (current[field] ? { ...current, [field]: '' } : current));
    if (submitError) setSubmitError('');
  }

  function validate() {
    const next = {};
    const subject = form.subject.trim();
    if (subject.length < LIMITS.subjectMin) {
      next.subject = `Enter a subject of at least ${LIMITS.subjectMin} characters.`;
    } else if (subject.length > LIMITS.subjectMax) {
      next.subject = `Keep the subject under ${LIMITS.subjectMax} characters.`;
    }
    const description = form.description.trim();
    if (description.length < LIMITS.descriptionMin) {
      next.description = `Describe the issue in at least ${LIMITS.descriptionMin} characters.`;
    } else if (description.length > LIMITS.descriptionMax) {
      next.description = `Keep the description under ${LIMITS.descriptionMax} characters.`;
    }
    if (!form.categoryId) next.categoryId = 'Choose a category so the right team picks this up.';
    if (!PRIORITIES.some((option) => option.value === form.priority)) {
      next.priority = 'Choose a priority.';
    }
    return next;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submittingRef.current) return;
    const nextErrors = validate();
    setErrors(nextErrors);
    setSubmitError('');
    if (Object.keys(nextErrors).length) {
      const firstField = ['subject', 'categoryId', 'description', 'priority'].find((field) => nextErrors[field]);
      document.getElementById(`support-ticket-${firstField}`)?.focus();
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const created = await api.createSupportTicket({
        subject: form.subject.trim(),
        categoryId: Number(form.categoryId),
        description: form.description.trim(),
        priority: form.priority,
      });
      const ticketId = created?.id ?? created?.ticket?.id;
      if (!ticketId) {
        throw new Error('The ticket was created but the server did not return its id.');
      }

      let notice = '';
      if (file) {
        try {
          await api.uploadSupportAttachment(ticketId, file);
        } catch (uploadError) {
          notice = `Your ticket was created, but the attachment could not be uploaded: ${
            uploadError?.message || 'unknown error'
          }. You can add it from the ticket page.`;
        }
      }
      navigate(links.ticket(ticketId), { state: notice ? { supportNotice: notice } : undefined, replace: true });
    } catch (error) {
      setSubmitError(error?.message || 'Your ticket could not be created. Please try again.');
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.headerText}>
          <Link className={styles.backLink} to={links.home}>
            <span aria-hidden="true">←</span> Help &amp; Support
          </Link>
          <p className={styles.eyebrow}>New ticket</p>
          <h1 className={styles.title}>Create a support ticket</h1>
          <p className={styles.subtitle}>
            Tell us what went wrong and the support team will reply in this thread. You can follow every update from
            your ticket list.
          </p>
        </div>
        <div className={styles.headerActions}>
          <Link className="btn-secondary" to={links.tickets}>
            My tickets
          </Link>
        </div>
      </div>

      {submitError ? (
        <div className="error-banner" role="alert">
          <div>
            {submitError}
            {String(submitError).toLowerCase().includes('similar') ||
            String(submitError).toLowerCase().includes('duplicate') ||
            String(submitError).toLowerCase().includes('already') ||
            String(submitError).toLowerCase().includes('identical') ? (
              <span>
                {' '}
                <Link to={links.tickets}>Check your existing tickets</Link> before trying again.
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className={styles.formCard}>
        <form className={styles.formGrid} onSubmit={handleSubmit} noValidate>
          <div className={styles.field}>
            <label className={styles.fieldLabel} htmlFor="support-ticket-subject">
              Subject <span className={styles.required}>*</span>
            </label>
            <input
              id="support-ticket-subject"
              className="input"
              type="text"
              value={form.subject}
              onChange={(event) => updateField('subject', event.target.value)}
              maxLength={LIMITS.subjectMax}
              placeholder="A short summary of the issue"
              aria-invalid={Boolean(errors.subject) || undefined}
              aria-describedby={errors.subject ? 'support-ticket-subject-error' : 'support-ticket-subject-hint'}
              disabled={submitting}
            />
            <div className={styles.listToolbar}>
              <p id="support-ticket-subject-hint" className={styles.fieldHint}>
                {LIMITS.subjectMin}–{LIMITS.subjectMax} characters.
              </p>
              <span className={`${styles.charCount} ${subjectLength > 180 ? styles.charCountLow : ''}`}>
                {form.subject.length}/{LIMITS.subjectMax}
              </span>
            </div>
            {errors.subject ? (
              <p id="support-ticket-subject-error" className={styles.fieldError} role="alert">
                {errors.subject}
              </p>
            ) : null}

            {form.subject.trim().length >= 3 ? (
              <div className={styles.suggestions}>
                <span className={styles.suggestionsTitle}>Possible answers</span>
                {suggestionState === 'loading' ? <span className={styles.fieldHint}>Searching articles…</span> : null}
                {suggestionState === 'ready' && suggestions.length === 0 ? (
                  <span className={styles.fieldHint}>No matching article — go ahead and create the ticket.</span>
                ) : null}
                {suggestionState === 'error' ? (
                  <span className={styles.fieldHint}>Article suggestions are unavailable right now.</span>
                ) : null}
                {suggestions.map((article) => (
                  <Link
                    key={article.id ?? article.slug}
                    className={styles.suggestionLink}
                    to={links.article(article.slug)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {article.title}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          <div className={styles.field}>
            <label className={styles.fieldLabel} htmlFor="support-ticket-category">
              Category <span className={styles.required}>*</span>
            </label>
            {categoriesQuery.error ? (
              <div className="error-banner" role="alert">
                <div className={styles.listToolbar}>
                  <span>{categoriesQuery.error}</span>
                  <button type="button" className="btn-secondary btn-small" onClick={() => categoriesQuery.reload()}>
                    Retry
                  </button>
                </div>
              </div>
            ) : null}
            <select
              id="support-ticket-category"
              className="input"
              value={form.categoryId}
              onChange={(event) => updateField('categoryId', event.target.value)}
              aria-invalid={Boolean(errors.categoryId) || undefined}
              aria-describedby={errors.categoryId ? 'support-ticket-category-error' : undefined}
              disabled={submitting || categoriesQuery.loading}
            >
              <option value="">{categoriesQuery.loading ? 'Loading categories…' : 'Select a category…'}</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            {errors.categoryId ? (
              <p id="support-ticket-category-error" className={styles.fieldError} role="alert">
                {errors.categoryId}
              </p>
            ) : null}
          </div>

          <div className={styles.field}>
            <label className={styles.fieldLabel} htmlFor="support-ticket-description">
              Description <span className={styles.required}>*</span>
            </label>
            <textarea
              id="support-ticket-description"
              className="input"
              rows={7}
              value={form.description}
              onChange={(event) => updateField('description', event.target.value)}
              maxLength={LIMITS.descriptionMax}
              placeholder="What happened, what you expected, and any steps you already tried."
              aria-invalid={Boolean(errors.description) || undefined}
              aria-describedby={
                errors.description ? 'support-ticket-description-error' : 'support-ticket-description-hint'
              }
              disabled={submitting}
            />
            <div className={styles.listToolbar}>
              <p id="support-ticket-description-hint" className={styles.fieldHint}>
                {LIMITS.descriptionMin}–{LIMITS.descriptionMax} characters.
              </p>
              <span className={`${styles.charCount} ${descriptionLength > 4700 ? styles.charCountLow : ''}`}>
                {form.description.length}/{LIMITS.descriptionMax}
              </span>
            </div>
            {errors.description ? (
              <p id="support-ticket-description-error" className={styles.fieldError} role="alert">
                {errors.description}
              </p>
            ) : null}
          </div>

          <fieldset className={styles.field}>
            <legend className={styles.fieldLabel}>
              Priority <span className={styles.required}>*</span>
            </legend>
            <div className={styles.priorityGroup} id="support-ticket-priority">
              {PRIORITIES.map((option) => (
                <label
                  key={option.value}
                  className={`${styles.priorityOption} ${
                    form.priority === option.value ? styles.priorityOptionActive : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="support-ticket-priority"
                    value={option.value}
                    checked={form.priority === option.value}
                    onChange={() => updateField('priority', option.value)}
                    disabled={submitting}
                  />
                  <span className={styles.priorityText}>
                    {option.label}
                    <small>{option.hint}</small>
                  </span>
                </label>
              ))}
            </div>
            <div className={styles.policyBox}>
              <strong>How urgent priority works.</strong> Urgent is reserved for time-critical issues. If you already
              have an urgent ticket open, this ticket is automatically reviewed as <strong>High</strong> so the queue
              stays fair. The support team may adjust the priority once they read the details — the reason is recorded
              on the ticket.
            </div>
            {errors.priority ? (
              <p className={styles.fieldError} role="alert">
                {errors.priority}
              </p>
            ) : null}
          </fieldset>

          <AttachmentUploader
            file={file}
            onSelect={setFile}
            disabled={submitting}
            label="Attachment (optional)"
            hint="A screenshot or PDF helps us diagnose faster. PNG, JPEG, WebP or PDF, up to 5 MB."
          />

          <div className={styles.formFooter}>
            <p className={styles.fieldHint}>
              By submitting you agree to be contacted about this ticket in your ByteFlow notifications.
            </p>
            <div className={styles.actionRow}>
              <Link className="btn-secondary" to={links.home}>
                Cancel
              </Link>
              <button type="submit" className="btn-primary" disabled={submitting}>
                {submitting ? 'Creating ticket…' : 'Create ticket'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
