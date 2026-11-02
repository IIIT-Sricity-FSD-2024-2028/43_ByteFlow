import MessageComposer from './MessageComposer';
import styles from './InternalNoteComposer.module.css';

/**
 * InternalNoteComposer — agent/admin-only note box.
 *
 * Props:
 *  - onSubmit(body): async handler that posts the note to the internal-notes
 *    endpoint. Never rendered on a customer page.
 *  - disabled, disabledReason
 *
 * The warning copy is part of the component: an internal note must never look
 * like a customer-visible reply.
 */
export default function InternalNoteComposer({
  onSubmit,
  disabled = false,
  disabledReason = '',
  placeholder = 'Add context for the support team. The customer will never see this.',
  submitLabel = 'Save internal note',
}) {
  return (
    <section className={styles.wrap} aria-label="Internal note">
      <p className={styles.notice}>
        <span className={styles.tag}>Internal only</span>
        Notes here are visible to support staff only — never to the customer.
      </p>
      <MessageComposer
        variant="internal"
        label="Internal note"
        placeholder={placeholder}
        submitLabel={submitLabel}
        onSubmit={onSubmit}
        disabled={disabled}
        disabledReason={disabledReason}
        rows={3}
      />
    </section>
  );
}
