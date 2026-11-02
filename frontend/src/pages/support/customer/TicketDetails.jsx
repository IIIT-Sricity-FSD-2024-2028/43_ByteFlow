import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { apiClient as api } from '../../../services/apiClient';
import { useAuth } from '../../../features/auth/useAuth';
import useSupportQuery from '../components/useSupportQuery';
import TicketStatusBadge from '../components/TicketStatusBadge';
import TicketPriorityBadge from '../components/TicketPriorityBadge';
import TicketConversation from '../components/TicketConversation';
import MessageComposer from '../components/MessageComposer';
import AttachmentList from '../components/AttachmentList';
import TicketHistoryTimeline from '../components/TicketHistoryTimeline';
import EmptyState from '../components/EmptyState';
import {
  formatDateTime,
  normalizeTicketDetail,
  ticketAgentName,
  ticketCategoryName,
  ticketReference,
  lastResponseAt,
} from '../components/formatters';
import { supportLinks } from './links';
import styles from './support.module.css';

const REPLYABLE = ['OPEN', 'IN_PROGRESS', 'WAITING_FOR_CUSTOMER'];
const TERMINAL = ['RESOLVED', 'CLOSED'];

const STATUS_HINTS = {
  WAITING_FOR_CUSTOMER: 'Support has asked for more information. Reply below so they can continue.',
  RESOLVED: 'Support marked this ticket resolved. Confirm the resolution if it is sorted, or reopen it if not.',
  CLOSED: 'This ticket is closed. If you need more help, create a new ticket.',
};

/**
 * TicketDetails — GET /support/tickets/:id plus the customer actions:
 * reply, confirm resolution, reopen, feedback and authenticated attachment
 * downloads. The conversation only ever renders customer-visible messages.
 */
export default function TicketDetails({ roleBase = '/farmer' }) {
  const links = supportLinks(roleBase);
  const { ticketId } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const detailQuery = useSupportQuery(() => api.getSupportTicket(ticketId), [ticketId]);

  const { ticket, messages, attachments, history, feedback } = normalizeTicketDetail(detailQuery.data);
  const status = String(ticket?.status || '').toUpperCase();

  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [downloadingId, setDownloadingId] = useState(null);

  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');

  const [rating, setRating] = useState(0);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackError, setFeedbackError] = useState('');
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(null);
  const feedbackGuard = useRef(false);

  // A new :ticketId reuses this component instance — reset per-ticket state.
  useEffect(() => {
    setActionError('');
    setActionNotice(location.state?.supportNotice || '');
    setBusyAction('');
    setReopenOpen(false);
    setReopenReason('');
    setRating(0);
    setFeedbackText('');
    setFeedbackError('');
    setFeedbackSubmitted(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticketId]);

  if (detailQuery.loading && !detailQuery.data) {
    return (
      <div className={styles.page}>
        <div className={styles.panel} role="status" aria-live="polite">
          Loading your ticket…
        </div>
      </div>
    );
  }

  if (detailQuery.error && !detailQuery.data) {
    const notFound = /not found|404/i.test(detailQuery.error);
    return (
      <div className={styles.page}>
        <Link className={styles.backLink} to={links.tickets}>
          <span aria-hidden="true">←</span> Back to my tickets
        </Link>
        <EmptyState
          tone="error"
          title={notFound ? 'Ticket not found' : 'This ticket could not be loaded'}
          description={
            notFound
              ? 'The ticket may have been removed, or the link is for a different account.'
              : detailQuery.error
          }
          actionLabel={notFound ? 'Back to my tickets' : 'Try again'}
          actionHref={notFound ? links.tickets : undefined}
          onAction={notFound ? undefined : () => detailQuery.reload()}
          secondaryLabel={notFound ? 'Help & Support' : undefined}
          secondaryHref={notFound ? links.home : undefined}
        />
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className={styles.page}>
        <EmptyState
          title="Nothing to show"
          description="This ticket returned no details."
          actionLabel="Back to my tickets"
          actionHref={links.tickets}
        />
      </div>
    );
  }

  const replyable = REPLYABLE.includes(status);
  const feedbackGiven = feedback || feedbackSubmitted;
  const showFeedback = TERMINAL.includes(status);

  async function reloadSilently() {
    await detailQuery.reload({ silent: true });
  }

  async function handleReply(body) {
    setActionError('');
    setActionNotice('');
    await api.sendSupportMessage(ticket.id, body);
    await reloadSilently();
  }

  async function handleConfirmResolution() {
    setBusyAction('confirm');
    setActionError('');
    setActionNotice('');
    try {
      await api.confirmSupportResolution(ticket.id);
      await reloadSilently();
      setActionNotice('Ticket closed. Thank you for confirming.');
    } catch (error) {
      setActionError(error?.message || 'The ticket could not be closed. Please try again.');
    } finally {
      setBusyAction('');
    }
  }

  async function handleReopen(event) {
    event.preventDefault();
    setBusyAction('reopen');
    setActionError('');
    setActionNotice('');
    try {
      await api.reopenSupportTicket(ticket.id, reopenReason.trim() || undefined);
      await reloadSilently();
      setReopenOpen(false);
      setReopenReason('');
      setActionNotice('Ticket reopened. You can reply below.');
    } catch (error) {
      setActionError(error?.message || 'The ticket could not be reopened. Please try again.');
    } finally {
      setBusyAction('');
    }
  }

  async function handleFeedback(event) {
    event.preventDefault();
    if (feedbackGuard.current) return;
    if (!rating) {
      setFeedbackError('Choose a rating from 1 to 5.');
      return;
    }
    feedbackGuard.current = true;
    setBusyAction('feedback');
    setFeedbackError('');
    setActionError('');
    try {
      await api.submitSupportFeedback(ticket.id, {
        rating,
        feedback: feedbackText.trim() || undefined,
      });
      setFeedbackSubmitted({
        rating,
        feedback: feedbackText.trim() || null,
        createdAt: new Date().toISOString(),
      });
      await reloadSilently();
      setActionNotice('Thanks — your feedback was recorded.');
    } catch (error) {
      setFeedbackError(error?.message || 'Your feedback could not be submitted. Please try again.');
    } finally {
      feedbackGuard.current = false;
      setBusyAction('');
    }
  }

  async function handleDownload(attachment) {
    setDownloadingId(attachment.id);
    setActionError('');
    try {
      const blob = await api.downloadSupportAttachment(ticket.id, attachment.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = attachment.originalFilename || `attachment-${attachment.id}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (error) {
      setActionError(error?.message || 'The attachment could not be downloaded.');
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div className={styles.page}>
      <div>
        <Link className={styles.backLink} to={links.tickets}>
          <span aria-hidden="true">←</span> Back to my tickets
        </Link>
      </div>

      {actionError ? (
        <div className="error-banner" role="alert">
          {actionError}
        </div>
      ) : null}
      {actionNotice ? (
        <div className={styles.bannerSuccess} role="status">
          {actionNotice}
        </div>
      ) : null}

      <header className={styles.detailHeader}>
        <div className={styles.detailTop}>
          <div>
            <p className={styles.detailRef}>Ticket {ticketReference(ticket)}</p>
            <h1 className={styles.detailTitle}>{ticket.subject}</h1>
          </div>
          <Link className="btn-secondary btn-small" to={links.tickets}>
            All tickets
          </Link>
        </div>

        <div className={styles.badgeRow}>
          <TicketStatusBadge status={ticket.status} />
          <TicketPriorityBadge priority={ticket.priority} showLabel />
          {ticketCategoryName(ticket) ? <span className={styles.metaValue}>{ticketCategoryName(ticket)}</span> : null}
          {ticket.reopenCount ? (
            <span className={styles.chipWarning}>
              Reopened {ticket.reopenCount} time{ticket.reopenCount === 1 ? '' : 's'}
            </span>
          ) : null}
        </div>

        <div className={styles.metaGrid}>
          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>Created</span>
            <span className={styles.metaValue}>{formatDateTime(ticket.createdAt)}</span>
          </div>
          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>Last updated</span>
            <span className={styles.metaValue}>{formatDateTime(ticket.lastActivityAt || ticket.updatedAt)}</span>
          </div>
          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>Assigned agent</span>
            <span className={styles.metaValue}>{ticketAgentName(ticket) || 'Not assigned yet'}</span>
          </div>
          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>Last response</span>
            <span className={styles.metaValue}>{formatDateTime(lastResponseAt(ticket))}</span>
          </div>
        </div>

        {STATUS_HINTS[status] ? (
          <p className={status === 'RESOLVED' ? styles.bannerSuccess : styles.bannerInfo}>{STATUS_HINTS[status]}</p>
        ) : null}
      </header>

      <div className={styles.detailGrid}>
        <div className={styles.detailMain}>
          <section className={styles.panel}>
            <h2 className={styles.panelTitle}>Conversation</h2>
            <TicketConversation
              messages={messages}
              currentUserId={user?.id}
              emptyTitle="No messages yet"
              emptyDescription="Your conversation with the support team will appear here."
              onDownloadAttachment={handleDownload}
              downloadingId={downloadingId}
            />

            <div className={styles.composerBlock}>
              {replyable ? (
                <MessageComposer
                  label="Reply to support"
                  placeholder={
                    status === 'WAITING_FOR_CUSTOMER'
                      ? 'Reply with the information support asked for…'
                      : 'Add more detail or ask a follow-up question…'
                  }
                  submitLabel="Send reply"
                  helperText="Support can see this message. Never include passwords or payment details."
                  onSubmit={handleReply}
                />
              ) : (
                <div className={styles.composerNotice}>
                  <p className={styles.composerNoticeTitle}>
                    {status === 'CLOSED' ? 'This ticket is closed.' : 'This ticket is resolved.'}
                  </p>
                  <p className={styles.fieldHint}>
                    {status === 'CLOSED'
                      ? 'Replies are disabled on closed tickets. Create a new ticket if you need more help.'
                      : 'Reopen the ticket to reply. You can do that from the “Was this resolved?” panel.'}
                  </p>
                  {status === 'CLOSED' ? (
                    <Link className="btn-secondary btn-small" to={links.create}>
                      Create a new ticket
                    </Link>
                  ) : null}
                </div>
              )}
            </div>
          </section>

          {showFeedback ? (
            <section className={styles.panel} aria-labelledby="support-feedback-title">
              <h2 id="support-feedback-title" className={styles.panelTitle}>
                Your feedback
              </h2>
              {feedbackGiven ? (
                <div className={styles.feedbackForm}>
                  <p className={styles.metaValue} aria-label={`You rated this support ${feedbackGiven.rating} out of 5`}>
                    <span className={styles.starsDisplay} aria-hidden="true">
                      {'★'.repeat(Number(feedbackGiven.rating) || 0)}
                      {'☆'.repeat(Math.max(0, 5 - (Number(feedbackGiven.rating) || 0)))}
                    </span>{' '}
                    {feedbackGiven.rating}/5
                  </p>
                  {feedbackGiven.feedback ? <p className={styles.articleLead}>{feedbackGiven.feedback}</p> : null}
                  <p className={styles.fieldHint}>Submitted {formatDateTime(feedbackGiven.createdAt)}</p>
                </div>
              ) : (
                <form className={styles.feedbackForm} onSubmit={handleFeedback}>
                  <p className={styles.fieldHint}>
                    How was the support you received? Feedback can only be submitted once per ticket.
                  </p>
                  <fieldset className={styles.stars}>
                    <legend className={styles.fieldLabel}>Rating</legend>
                    {[1, 2, 3, 4, 5].map((value) => (
                      <span key={value} className={styles.starOption}>
                        <input
                          id={`support-rating-${value}`}
                          type="radio"
                          name="support-rating"
                          value={value}
                          checked={rating === value}
                          onChange={() => {
                            setRating(value);
                            setFeedbackError('');
                          }}
                          disabled={busyAction === 'feedback'}
                        />
                        <label className={styles.starLabel} htmlFor={`support-rating-${value}`}>
                          <span aria-hidden="true">★</span>
                          <span className={styles.srOnly}>
                            {value} star{value === 1 ? '' : 's'}
                          </span>
                        </label>
                      </span>
                    ))}
                  </fieldset>
                  <div className={styles.starScale} aria-hidden="true">
                    <span>Not satisfied</span>
                    <span>Very satisfied</span>
                  </div>
                  <div className={styles.field}>
                    <label className={styles.fieldLabel} htmlFor="support-feedback-text">
                      Anything you want to add? (optional)
                    </label>
                    <textarea
                      id="support-feedback-text"
                      className="input"
                      rows={3}
                      maxLength={2000}
                      value={feedbackText}
                      onChange={(event) => setFeedbackText(event.target.value)}
                      placeholder="Tell us what worked or what we could do better."
                      disabled={busyAction === 'feedback'}
                    />
                  </div>
                  {feedbackError ? (
                    <p className={styles.fieldError} role="alert">
                      {feedbackError}
                    </p>
                  ) : null}
                  <div className={styles.actionRow}>
                    <button type="submit" className="btn-primary" disabled={!rating || busyAction === 'feedback'}>
                      {busyAction === 'feedback' ? 'Sending…' : 'Send feedback'}
                    </button>
                  </div>
                </form>
              )}
            </section>
          ) : null}
        </div>

        <aside className={styles.detailSide}>
          {status === 'RESOLVED' ? (
            <section className={styles.panel} aria-labelledby="support-actions-title">
              <h2 id="support-actions-title" className={styles.panelTitle}>
                Was this resolved?
              </h2>
              <p className={styles.fieldHint}>
                If support fixed the issue, confirm to close the ticket. Still having trouble? Reopen it and reply.
              </p>
              <div className={styles.actionRow}>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleConfirmResolution}
                  disabled={Boolean(busyAction)}
                >
                  {busyAction === 'confirm' ? 'Closing…' : 'Confirm resolution'}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setReopenOpen((open) => !open)}
                  disabled={Boolean(busyAction)}
                  aria-expanded={reopenOpen}
                  aria-controls="support-reopen-form"
                >
                  {reopenOpen ? 'Cancel reopen' : 'Reopen ticket'}
                </button>
              </div>

              {reopenOpen ? (
                <form id="support-reopen-form" className={styles.inlineForm} onSubmit={handleReopen}>
                  <label className={styles.fieldLabel} htmlFor="support-reopen-reason">
                    Why are you reopening? (optional)
                  </label>
                  <textarea
                    id="support-reopen-reason"
                    className="input"
                    rows={3}
                    maxLength={1000}
                    value={reopenReason}
                    onChange={(event) => setReopenReason(event.target.value)}
                    placeholder="The issue came back, or it is not fully fixed…"
                    disabled={busyAction === 'reopen'}
                  />
                  <div className={styles.actionRow}>
                    <button type="submit" className="btn-primary" disabled={busyAction === 'reopen'}>
                      {busyAction === 'reopen' ? 'Reopening…' : 'Reopen ticket'}
                    </button>
                  </div>
                </form>
              ) : null}
            </section>
          ) : null}

          {status === 'CLOSED' ? (
            <section className={styles.panel}>
              <h2 className={styles.panelTitle}>This ticket is closed</h2>
              <p className={styles.fieldHint}>
                Replies are disabled on closed tickets. If the issue returns, create a new ticket and reference this
                one.
              </p>
              <div className={styles.actionRow}>
                <Link className="btn-primary btn-small" to={links.create}>
                  Create a new ticket
                </Link>
              </div>
            </section>
          ) : null}

          <section className={styles.panel} aria-labelledby="support-attachments-title">
            <h2 id="support-attachments-title" className={styles.panelTitle}>
              Attachments
            </h2>
            <AttachmentList
              attachments={attachments}
              onDownload={handleDownload}
              downloadingId={downloadingId}
              emptyMessage="No attachments on this ticket yet."
            />
          </section>

          <section className={styles.panel} aria-labelledby="support-history-title">
            <h2 id="support-history-title" className={styles.panelTitle}>
              Ticket activity
            </h2>
            <TicketHistoryTimeline
              events={history}
              emptyMessage="No activity recorded yet."
              loading={detailQuery.loading}
            />
          </section>

          <section className={styles.panel}>
            <h2 className={styles.panelTitle}>Need more help?</h2>
            <p className={styles.fieldHint}>Search the knowledge base or open a new ticket for a different issue.</p>
            <div className={styles.actionRow}>
              <Link className="btn-secondary btn-small" to={links.kb}>
                Knowledge base
              </Link>
              <Link className="btn-secondary btn-small" to={links.create}>
                New ticket
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
