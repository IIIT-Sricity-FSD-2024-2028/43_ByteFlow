import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiClient as api } from '../../../services/apiClient';
import { useAuth } from '../../../features/auth/useAuth';
import useSupportQuery from '../components/useSupportQuery';
import AgentNav from './AgentNav';
import TicketStatusBadge from '../components/TicketStatusBadge';
import TicketPriorityBadge from '../components/TicketPriorityBadge';
import TicketConversation from '../components/TicketConversation';
import MessageComposer from '../components/MessageComposer';
import InternalNoteComposer from '../components/InternalNoteComposer';
import AttachmentList from '../components/AttachmentList';
import AttachmentUploader from '../components/AttachmentUploader';
import TicketAssignmentDialog from '../components/TicketAssignmentDialog';
import TicketHistoryTimeline from '../components/TicketHistoryTimeline';
import EmptyState from '../components/EmptyState';
import {
  PRIORITY_OPTIONS,
  STATUS_OPTIONS,
  formatDateTime,
  isInternalMessage,
  normalizeTicketDetail,
  roleLabel,
  ticketAgentName,
  ticketCategoryName,
  ticketReference,
  timeAgo,
} from '../components/formatters';
import styles from './agent.module.css';
import page from './AgentTicketDetails.module.css';

const REPLYABLE = ['OPEN', 'IN_PROGRESS', 'WAITING_FOR_CUSTOMER'];
const INFO_REQUESTABLE = ['OPEN', 'IN_PROGRESS'];

/** Only the transitions the PATCH /status endpoint accepts (server-owned). */
const STATUS_TRANSITIONS = {
  OPEN: ['IN_PROGRESS', 'WAITING_FOR_CUSTOMER'],
  IN_PROGRESS: ['WAITING_FOR_CUSTOMER'],
  WAITING_FOR_CUSTOMER: ['IN_PROGRESS'],
  RESOLVED: [],
  CLOSED: [],
};

const STATUS_LABEL = Object.fromEntries(STATUS_OPTIONS.map((option) => [option.value, option.label]));

function describeError(error) {
  const message = error?.message || 'The action could not be completed.';
  if (error?.status === 403) return `Permission denied (403): ${message}`;
  if (error?.status === 409) return `Conflict (409): ${message}`;
  if (error?.status === 400) return `Rejected (400): ${message}`;
  if (error?.status === 404) return `Not found (404): ${message}`;
  return message;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * AgentTicketDetails — the ticket workspace.
 *
 * GET   /support/agent/tickets/:id              full payload (internal notes included)
 * GET   /support/agent/agents                   assignable agents for assign/transfer
 * POST  …/:id/assign | /transfer                assignment
 * PATCH …/:id/status | /priority                state machine + priority
 * POST  …/:id/reply | /internal-notes | /request-info | /resolve | /reopen
 * POST  …/:id/attachments                       agent upload (CUSTOMER | INTERNAL)
 * GET   …/:id/attachments/:attachmentId         authorised download
 *
 * Every mutation re-reads the ticket before rendering: a 400/403/409 from the
 * server is shown verbatim instead of pretending the click succeeded.
 */
export default function AgentTicketDetails() {
  const { ticketId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const detailQuery = useSupportQuery(() => api.getAgentTicket(ticketId), [ticketId]);
  const agentsQuery = useSupportQuery(() => api.getAssignableAgents(), []);

  const { ticket, messages, attachments, history, feedback, unreadCount } = normalizeTicketDetail(
    detailQuery.data,
  );

  const [busy, setBusy] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const [downloadingId, setDownloadingId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadVisibility, setUploadVisibility] = useState('CUSTOMER');

  const [dialog, setDialog] = useState(null);
  const [statusValue, setStatusValue] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [priorityValue, setPriorityValue] = useState('');
  const [priorityReason, setPriorityReason] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [resolveMessage, setResolveMessage] = useState('');
  const [resolveNote, setResolveNote] = useState('');
  const [resolveError, setResolveError] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const resolveGuard = useRef(false);

  // A different :ticketId reuses this component instance.
  useEffect(() => {
    setBusy('');
    setActionError('');
    setActionNotice('');
    setDialog(null);
    setStatusValue('');
    setStatusNote('');
    setPriorityValue('');
    setPriorityReason('');
    setInfoMessage('');
    setResolveMessage('');
    setResolveNote('');
    setResolveError('');
    setReopenReason('');
  }, [ticketId]);

  const attachmentsByMessage = useMemo(() => {
    const map = new Map();
    (Array.isArray(attachments) ? attachments : []).forEach((attachment) => {
      const key = Number(attachment?.messageId);
      if (!Number.isFinite(key) || key <= 0) return;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(attachment);
    });
    return map;
  }, [attachments]);

  const conversationMessages = useMemo(
    () =>
      (Array.isArray(messages) ? messages : []).map((message) => ({
        ...message,
        attachments: attachmentsByMessage.get(Number(message.id)) || [],
      })),
    [messages, attachmentsByMessage],
  );

  if (detailQuery.loading && !detailQuery.data) {
    return (
      <div className={styles.page}>
        <AgentNav />
        <div className={styles.panel} role="status" aria-live="polite">
          Loading ticket…
        </div>
      </div>
    );
  }

  if (detailQuery.error && !detailQuery.data) {
    const forbidden = detailQuery.error?.status === 403 || /another agent|access/i.test(detailQuery.error || '');
    const missing = detailQuery.error?.status === 404 || /not found/i.test(detailQuery.error || '');
    return (
      <div className={styles.page}>
        <AgentNav />
        <Link className={styles.backLink} to="/care/tickets">
          <span aria-hidden="true">←</span> Back to my tickets
        </Link>
        <EmptyState
          tone="error"
          title={missing ? 'Ticket not found' : forbidden ? 'You cannot open this ticket' : 'This ticket could not be loaded'}
          description={
            typeof detailQuery.error === 'string'
              ? detailQuery.error
              : detailQuery.error?.message || 'The ticket could not be loaded.'
          }
          actionLabel={forbidden || missing ? 'Back to my tickets' : 'Try again'}
          actionHref={forbidden || missing ? '/care/tickets' : undefined}
          onAction={forbidden || missing ? undefined : () => detailQuery.reload()}
          secondaryLabel="Unassigned queue"
          secondaryHref="/care/tickets/unassigned"
        />
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className={styles.page}>
        <AgentNav />
        <EmptyState
          title="Nothing to show"
          description="This ticket returned no details."
          actionLabel="Back to my tickets"
          actionHref="/care/tickets"
        />
      </div>
    );
  }

  const status = String(ticket.status || '').toUpperCase();
  const replyable = REPLYABLE.includes(status);
  const canRequestInfo = INFO_REQUESTABLE.includes(status);
  const isAgent = String(user?.role || '') === 'CustomerCareAgent';
  const assignedToMe = ticket.assignedAgentId != null && Number(ticket.assignedAgentId) === Number(user?.id);
  const transitions = STATUS_TRANSITIONS[status] || [];
  const customer = ticket.customer || null;
  const agents = Array.isArray(agentsQuery.data) ? agentsQuery.data : [];
  const activeAgents = agents.filter((agent) => agent.isActive !== false && agent.status !== 'blocked');

  async function reloadTicket() {
    await detailQuery.reload({ silent: true });
  }

  /**
   * Shared mutation runner: clears banners, runs the call, re-reads the ticket
   * and reports the new state. Returns true when the server accepted it.
   */
  async function runMutation(key, mutation, successMessage) {
    setBusy(key);
    setActionError('');
    setActionNotice('');
    try {
      await mutation();
      await reloadTicket();
      setActionNotice(successMessage);
      return true;
    } catch (error) {
      setActionError(describeError(error));
      return false;
    } finally {
      setBusy('');
    }
  }

  async function handleAssignToMe() {
    await runMutation(
      'assign-self',
      () => api.assignAgentTicket(ticket.id),
      `${ticketReference(ticket)} is now assigned to you.`,
    );
  }

  async function handleAssignAgent(agentId) {
    const isTransfer = Boolean(ticket.assignedAgentId);
    try {
      if (isTransfer) await api.transferAgentTicket(ticket.id, agentId);
      else await api.assignAgentTicket(ticket.id, agentId);
      const agent = activeAgents.find((item) => Number(item.id) === Number(agentId));
      const agentName = agent?.name || `agent #${agentId}`;
      const message = isTransfer
        ? `${ticketReference(ticket)} transferred to ${agentName}.`
        : `${ticketReference(ticket)} assigned to ${agentName}.`;
      // An agent who hands the ticket to someone else loses read access to it —
      // go back to the queue instead of re-reading a ticket that now 403s.
      const losesAccess =
        String(user?.role || '') === 'CustomerCareAgent' && Number(agentId) !== Number(user?.id);
      if (losesAccess) {
        navigate('/care/tickets', { state: { agentNotice: message } });
        return;
      }
      await reloadTicket();
      setActionError('');
      setActionNotice(message);
    } catch (error) {
      setActionError(describeError(error));
      throw error;
    }
  }

  async function handleStatusSubmit(event) {
    event.preventDefault();
    if (!statusValue) return;
    const ok = await runMutation(
      'status',
      () => api.setAgentTicketStatus(ticket.id, statusValue, statusNote.trim() || undefined),
      `Status changed to ${STATUS_LABEL[statusValue] || statusValue}.`,
    );
    if (ok) setDialog(null);
  }

  /**
   * The server's state machine has no WAITING_FOR_CUSTOMER → RESOLVED edge, so
   * resolving from that state needs an explicit move back to IN_PROGRESS first.
   * This keeps the resolve dialog open and performs that real transition.
   */
  async function handleMoveToInProgress() {
    await runMutation(
      'status',
      () => api.setAgentTicketStatus(ticket.id, 'IN_PROGRESS'),
      'Status changed to In progress — you can resolve now.',
    );
  }

  async function handlePrioritySubmit(event) {
    event.preventDefault();
    if (!priorityValue) return;
    const ok = await runMutation(
      'priority',
      () => api.setAgentTicketPriority(ticket.id, priorityValue, priorityReason.trim() || undefined),
      `Priority changed to ${priorityValue}.`,
    );
    if (ok) setDialog(null);
  }

  async function handleRequestInfoSubmit(event) {
    event.preventDefault();
    if (!infoMessage.trim()) return;
    const ok = await runMutation(
      'info',
      () => api.requestMoreInfo(ticket.id, infoMessage.trim()),
      'Information request sent and the ticket moved to Waiting for customer.',
    );
    if (ok) {
      setDialog(null);
      setInfoMessage('');
    }
  }

  async function handleResolveSubmit(event) {
    event.preventDefault();
    if (resolveGuard.current) return;
    const message = resolveMessage.trim();
    if (!message) {
      setResolveError('Write the customer-facing message before resolving. The customer always receives it.');
      return;
    }
    resolveGuard.current = true;
    setResolveError('');
    try {
      const ok = await runMutation(
        'resolve',
        () => api.resolveAgentTicket(ticket.id, message, resolveNote.trim() || undefined),
        'Ticket resolved. The customer has been notified.',
      );
      if (ok) {
        setDialog(null);
        setResolveMessage('');
        setResolveNote('');
      }
    } finally {
      resolveGuard.current = false;
    }
  }

  async function handleReopenSubmit(event) {
    event.preventDefault();
    const ok = await runMutation(
      'reopen',
      () => api.reopenAgentTicket(ticket.id, reopenReason.trim() || undefined),
      'Ticket reopened and returned to the Open status.',
    );
    if (ok) {
      setDialog(null);
      setReopenReason('');
    }
  }

  async function handleReply(body) {
    setActionError('');
    setActionNotice('');
    try {
      await api.replyAgentTicket(ticket.id, body);
      await reloadTicket();
      setActionNotice('Reply sent — the customer can see it.');
    } catch (error) {
      setActionError(describeError(error));
      throw error;
    }
  }

  async function handleInternalNote(body) {
    setActionError('');
    setActionNotice('');
    try {
      await api.addInternalNote(ticket.id, body);
      await reloadTicket();
      setActionNotice('Internal note saved. The customer cannot see it.');
    } catch (error) {
      setActionError(describeError(error));
      throw error;
    }
  }

  async function handleUpload(file) {
    setUploading(true);
    setActionError('');
    setActionNotice('');
    try {
      const metadata = await api.uploadAgentAttachment(ticket.id, file, uploadVisibility);
      await reloadTicket();
      setActionNotice(
        `${metadata?.originalFilename || file.name} uploaded as a ${
          uploadVisibility === 'INTERNAL' ? 'team-only' : 'customer-visible'
        } attachment.`,
      );
      return metadata;
    } catch (error) {
      setActionError(describeError(error));
      throw error;
    } finally {
      setUploading(false);
    }
  }

  async function handleDownload(attachment) {
    setDownloadingId(attachment.id);
    setActionError('');
    try {
      const blob = await api.downloadSupportAttachment(ticket.id, attachment.id);
      downloadBlob(blob, attachment.originalFilename || `attachment-${attachment.id}`);
    } catch (error) {
      setActionError(describeError(error));
    } finally {
      setDownloadingId(null);
    }
  }

  function openDialog(name) {
    setActionError('');
    setActionNotice('');
    if (name === 'status') {
      setStatusValue(transitions[0] || '');
      setStatusNote('');
    }
    if (name === 'priority') {
      setPriorityValue(ticket.priority || '');
      setPriorityReason('');
    }
    if (name === 'resolve') {
      setResolveMessage('');
      setResolveNote('');
      setResolveError('');
    }
    setDialog(name);
  }

  const internalCount = conversationMessages.filter((message) => isInternalMessage(message)).length;

  return (
    <div className={styles.page} data-testid="agent-ticket-workspace">
      <div>
        <AgentNav />
      </div>

      <div>
        <Link className={styles.backLink} to="/care/tickets">
          <span aria-hidden="true">←</span> Back to my tickets
        </Link>
      </div>

      {actionError ? (
        <div className={styles.bannerDanger} role="alert">
          <span>{actionError}</span>
          <button
            type="button"
            className={styles.bannerDismiss}
            onClick={() => setActionError('')}
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      ) : null}
      {actionNotice ? (
        <div className={styles.bannerSuccess} role="status">
          <span>{actionNotice}</span>
          <button
            type="button"
            className={styles.bannerDismiss}
            onClick={() => setActionNotice('')}
            aria-label="Dismiss message"
          >
            ×
          </button>
        </div>
      ) : null}

      <header className={page.detailHeader}>
        <div className={page.detailTop}>
          <div className={page.detailTitles}>
            <p className={page.detailRef}>
              Ticket {ticketReference(ticket)}
              {unreadCount > 0 ? (
                <span className={`${styles.chip} ${styles.chipInfo}`}>{unreadCount} unread</span>
              ) : null}
              {!ticket.assignedAgentId ? (
                <span className={`${styles.chip} ${styles.chipWarning}`}>Unassigned</span>
              ) : null}
            </p>
            <h1 className={page.detailTitle}>{ticket.subject}</h1>
          </div>
          <Link className="btn-secondary btn-small" to="/care/tickets">
            All tickets
          </Link>
        </div>

        <div className={styles.badgeRow}>
          <TicketStatusBadge status={ticket.status} />
          <TicketPriorityBadge priority={ticket.priority} showLabel />
          {ticketCategoryName(ticket) ? (
            <span className={styles.chip}>{ticketCategoryName(ticket)}</span>
          ) : null}
          {ticket.firstResponseBreached ? (
            <span className={`${styles.chip} ${styles.chipDanger}`}>First response breached</span>
          ) : null}
          {ticket.resolutionBreached ? (
            <span className={`${styles.chip} ${styles.chipDanger}`}>Resolution breached</span>
          ) : null}
          {ticket.escalatedAt ? (
            <span className={`${styles.chip} ${styles.chipWarning}`}>Escalated</span>
          ) : null}
          {ticket.reopenCount > 0 ? (
            <span className={`${styles.chip} ${styles.chipWarning}`}>
              Reopened {ticket.reopenCount}×
            </span>
          ) : null}
        </div>

        <div className={page.detailMeta}>
          <div className={styles.metaGrid}>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>Created</span>
              <span className={styles.metaValue}>{formatDateTime(ticket.createdAt)}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>Last updated</span>
              <span className={styles.metaValue}>{formatDateTime(ticket.lastActivityAt || ticket.updatedAt)}</span>
              <span className={page.metaSub}>{timeAgo(ticket.lastActivityAt)}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>Assigned agent</span>
              <span className={styles.metaValue}>{ticketAgentName(ticket) || 'Unassigned'}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>First reply due</span>
              <span className={styles.metaValue}>{formatDateTime(ticket.firstResponseDueAt)}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>Resolution due</span>
              <span className={styles.metaValue}>{formatDateTime(ticket.slaDueAt)}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>Customer</span>
              <span className={styles.metaValue}>
                {customer?.name || ticket.customerName || '—'}
                {customer?.role || ticket.customerRole ? (
                  <span className={page.metaSub}> · {roleLabel(customer?.role || ticket.customerRole)}</span>
                ) : null}
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className={styles.detailGrid}>
        <div className={styles.detailMain}>
          <section className={styles.panel} aria-labelledby="agent-request-title">
            <div className={styles.panelHead}>
              <div>
                <h2 id="agent-request-title" className={styles.panelTitle}>
                  Request
                </h2>
                <p className={styles.panelHint}>
                  The description the customer submitted with this ticket.
                </p>
              </div>
              <span className={styles.listCount}>
                {ticketCategoryName(ticket) ? (
                  <span className={styles.chip}>{ticketCategoryName(ticket)}</span>
                ) : (
                  'No category'
                )}
              </span>
            </div>
            <p className={page.description}>{ticket.description || 'No description was supplied.'}</p>
          </section>

          <section className={styles.panel} aria-labelledby="agent-conversation-title">
            <div className={styles.panelHead}>
              <div>
                <h2 id="agent-conversation-title" className={styles.panelTitle}>
                  Conversation
                  {internalCount > 0 ? (
                    <span className={`${styles.chip} ${styles.chipWarning}`}>
                      {internalCount} internal note{internalCount === 1 ? '' : 's'}
                    </span>
                  ) : null}
                </h2>
                <p className={styles.panelHint}>
                  Customer-visible messages and team-only notes, oldest first.
                </p>
              </div>
            </div>

            <TicketConversation
              messages={conversationMessages}
              currentUserId={user?.id}
              showVisibility
              emptyTitle="No messages yet"
              emptyDescription="Messages and internal notes for this ticket will appear here."
              onDownloadAttachment={handleDownload}
              downloadingId={downloadingId}
              ariaLabel="Ticket conversation"
            />

            <div className={page.composerBlock}>
              {replyable ? (
                <MessageComposer
                  label="Reply to the customer"
                  placeholder={
                    status === 'WAITING_FOR_CUSTOMER'
                      ? 'Answer the customer or provide the information they asked for…'
                      : 'Write a reply the customer will see…'
                  }
                  submitLabel="Send reply"
                  helperText="Customer-visible. Never include internal notes, credentials or payment details."
                  disabled={busy === 'reply'}
                  onSubmit={handleReply}
                />
              ) : (
                <div className={styles.notice}>
                  <strong>Replies are closed on a {status === 'CLOSED' ? 'closed' : 'resolved'} ticket.</strong>{' '}
                  {status === 'CLOSED'
                    ? 'Only a superuser or admin can reopen it; agents must ask an administrator.'
                    : 'The customer has to reopen the ticket before a reply can be sent (the API answers 409).'}
                </div>
              )}
            </div>
          </section>
        </div>

        <aside className={styles.detailSide}>
          <section className={styles.panel} aria-labelledby="agent-actions-title">
            <h2 id="agent-actions-title" className={styles.panelTitle}>
              Actions
            </h2>
            <div className={styles.actionGroup}>
              {assignedToMe ? (
                <p className={`${styles.chip} ${styles.chipSuccess}`}>Assigned to you</p>
              ) : (
                <button
                  type="button"
                  className={`${styles.actionButton} ${isAgent ? styles.actionPrimary : ''}`}
                  onClick={handleAssignToMe}
                  disabled={busy === 'assign-self' || !isAgent || ticket.assignedAgentId != null}
                  title={
                    !isAgent
                      ? 'Only customer care agents can self-assign; use “Assign to an agent” instead.'
                      : ticket.assignedAgentId != null
                        ? 'This ticket already belongs to another agent.'
                        : undefined
                  }
                >
                  {busy === 'assign-self' ? 'Assigning…' : 'Assign to me'}
                </button>
              )}
              {!isAgent && !assignedToMe ? (
                <p className={styles.actionNote}>
                  Admins cannot self-assign through the agent endpoint — choose an agent instead.
                </p>
              ) : null}

              <button
                type="button"
                className={styles.actionButton}
                onClick={() => setDialog('assign')}
                disabled={busy === 'assign'}
              >
                {ticket.assignedAgentId ? 'Transfer to another agent…' : 'Assign to an agent…'}
              </button>

              <button
                type="button"
                className={styles.actionButton}
                onClick={() => openDialog('priority')}
                disabled={busy === 'priority'}
              >
                Change priority…
              </button>

              <button
                type="button"
                className={styles.actionButton}
                onClick={() => openDialog('status')}
                disabled={busy === 'status'}
              >
                Change status…
              </button>

              <button
                type="button"
                className={styles.actionButton}
                onClick={() => setDialog('info')}
                disabled={!canRequestInfo || busy === 'info'}
                title={canRequestInfo ? undefined : `Requesting information is not allowed while the ticket is ${status}.`}
              >
                Request more information…
              </button>

              <button
                type="button"
                className={`${styles.actionButton} ${styles.actionPrimary}`}
                onClick={() => openDialog('resolve')}
                disabled={!replyable || busy === 'resolve'}
                title={replyable ? undefined : `A ${status} ticket cannot be resolved again.`}
              >
                Resolve ticket…
              </button>

              {status === 'CLOSED' ? (
                <button
                  type="button"
                  className={`${styles.actionButton} ${styles.actionDanger}`}
                  onClick={() => setDialog('reopen')}
                  disabled={busy === 'reopen'}
                >
                  Reopen ticket…
                </button>
              ) : null}
            </div>
            <p className={styles.actionNote}>
              Status changes go through the server state machine; illegal transitions are rejected with the
              server&apos;s own message.
            </p>
          </section>

          <section className={styles.panel} aria-labelledby="agent-customer-title">
            <h2 id="agent-customer-title" className={styles.panelTitle}>
              Customer
            </h2>
            {customer ? (
              <>
                <div className={page.customerHead}>
                  <span className={page.avatar} aria-hidden="true">
                    {(customer.name || 'C')
                      .split(/\s+/)
                      .map((part) => part[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                  <div className={page.customerIdentity}>
                    <span className={page.customerName}>{customer.name}</span>
                    <span className={page.customerRole}>{roleLabel(customer.role)}</span>
                  </div>
                  <span
                    className={`${styles.chip} ${
                      String(customer.status || 'active') === 'active' ? styles.chipSuccess : styles.chipWarning
                    }`}
                  >
                    {String(customer.status || 'active')}
                  </span>
                </div>
                <dl className={styles.kv}>
                  <div className={styles.kvRow}>
                    <dt>Email</dt>
                    <dd>
                      {customer.email ? (
                        <a className={page.contactLink} href={`mailto:${customer.email}`}>
                          {customer.email}
                        </a>
                      ) : (
                        '—'
                      )}
                    </dd>
                  </div>
                  <div className={styles.kvRow}>
                    <dt>Phone</dt>
                    <dd>
                      {customer.phone ? (
                        <a className={page.contactLink} href={`tel:${customer.phone}`}>
                          {customer.phone}
                        </a>
                      ) : (
                        '—'
                      )}
                    </dd>
                  </div>
                  <div className={styles.kvRow}>
                    <dt>Customer since</dt>
                    <dd>{formatDateTime(customer.createdAt)}</dd>
                  </div>
                  <div className={styles.kvRow}>
                    <dt>Customer ID</dt>
                    <dd>#{customer.id}</dd>
                  </div>
                </dl>
                <p className={styles.actionNote}>
                  Only tickets assigned to you (or unassigned) are readable by the agent API, so this
                  customer&apos;s other tickets are not listed here.
                </p>
              </>
            ) : (
              <p className={styles.emptyNote}>
                The ticket returned no customer record. Customer ID #{ticket.customerUserId}.
              </p>
            )}
          </section>

          <section className={styles.panel} aria-labelledby="agent-internal-note-title">
            <h2 id="agent-internal-note-title" className={styles.panelTitle}>
              Internal note
            </h2>
            <InternalNoteComposer onSubmit={handleInternalNote} disabled={busy === 'note'} />
          </section>

          <section className={styles.panel} aria-labelledby="agent-attachments-title">
            <div className={styles.panelHead}>
              <h2 id="agent-attachments-title" className={styles.panelTitle}>
                Attachments
              </h2>
              <span className={styles.listCount}>{attachments.length} file{attachments.length === 1 ? '' : 's'}</span>
            </div>
            <AttachmentList
              attachments={attachments}
              onDownload={handleDownload}
              downloadingId={downloadingId}
              emptyMessage="No attachments on this ticket yet."
            />

            <div className={page.uploadBlock}>
              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="agent-upload-visibility">
                  Visibility for new uploads
                </label>
                <select
                  id="agent-upload-visibility"
                  className="input"
                  value={uploadVisibility}
                  onChange={(event) => setUploadVisibility(event.target.value)}
                  disabled={uploading}
                >
                  <option value="CUSTOMER">Customer can see it</option>
                  <option value="INTERNAL">Internal — team only</option>
                </select>
                <span className={styles.fieldHint}>
                  Internal files never appear in a customer response or download.
                </span>
              </div>
              <AttachmentUploader
                label="Add an attachment"
                onUpload={handleUpload}
                disabled={uploading}
                hint="PNG, JPEG, WebP or PDF · up to 5 MB. Uploads attach to the ticket immediately."
              />
            </div>
          </section>

          <section className={styles.panel} aria-labelledby="agent-history-title">
            <div className={styles.panelHead}>
              <h2 id="agent-history-title" className={styles.panelTitle}>
                Ticket activity
              </h2>
              <span className={styles.listCount}>{history.length} event{history.length === 1 ? '' : 's'}</span>
            </div>
            <TicketHistoryTimeline
              events={history}
              loading={detailQuery.loading && !detailQuery.data}
              emptyMessage="No activity recorded yet."
            />
          </section>

          {feedback ? (
            <section className={styles.panel} aria-labelledby="agent-feedback-title">
              <h2 id="agent-feedback-title" className={styles.panelTitle}>
                Customer feedback
              </h2>
              <dl className={styles.kv}>
                <div className={styles.kvRow}>
                  <dt>Rating</dt>
                  <dd>
                    <span aria-hidden="true">{'★'.repeat(Number(feedback.rating) || 0)}</span>{' '}
                    {feedback.rating}/5
                  </dd>
                </div>
                <div className={styles.kvRow}>
                  <dt>Submitted</dt>
                  <dd>{formatDateTime(feedback.createdAt)}</dd>
                </div>
              </dl>
              {feedback.feedback ? <p className={page.feedbackText}>{feedback.feedback}</p> : null}
            </section>
          ) : null}
        </aside>
      </div>

      <TicketAssignmentDialog
        open={dialog === 'assign'}
        ticket={ticket}
        agents={activeAgents}
        currentAgentId={ticket.assignedAgentId}
        onClose={() => setDialog(null)}
        onAssign={handleAssignAgent}
        title={ticket.assignedAgentId ? 'Transfer ticket' : 'Assign ticket'}
        confirmLabel={ticket.assignedAgentId ? 'Transfer ticket' : 'Assign ticket'}
      />

      {dialog === 'status' ? (
        <Dialog
          title="Change status"
          description={`Current status: ${STATUS_LABEL[status] || status}. Only transitions the server allows are offered.`}
          onClose={() => setDialog(null)}
          busy={busy === 'status'}
        >
          {transitions.length ? (
            <form onSubmit={handleStatusSubmit}>
              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="agent-status-value">
                  New status
                </label>
                <select
                  id="agent-status-value"
                  className="input"
                  value={statusValue}
                  onChange={(event) => setStatusValue(event.target.value)}
                  disabled={busy === 'status'}
                >
                  {transitions.map((value) => (
                    <option key={value} value={value}>
                      {STATUS_LABEL[value] || value}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="agent-status-note">
                  Note (optional)
                </label>
                <textarea
                  id="agent-status-note"
                  className="input"
                  rows={3}
                  maxLength={1000}
                  value={statusNote}
                  onChange={(event) => setStatusNote(event.target.value)}
                  placeholder="Why is the status changing?"
                  disabled={busy === 'status'}
                />
                {statusValue === 'WAITING_FOR_CUSTOMER' ? (
                  <span className={styles.fieldHint}>
                    This note is sent to the customer as the information request when it is filled in.
                  </span>
                ) : null}
              </div>
              <div className={page.dialogActions}>
                <button type="button" className="btn-secondary" onClick={() => setDialog(null)} disabled={busy === 'status'}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={busy === 'status' || !statusValue}>
                  {busy === 'status' ? 'Saving…' : 'Change status'}
                </button>
              </div>
            </form>
          ) : (
            <div>
              <div className={styles.notice}>
                <strong>No status change is available from {STATUS_LABEL[status] || status}.</strong>{' '}
                {status === 'CLOSED'
                  ? 'Reopen the ticket to work on it again.'
                  : 'Use “Resolve ticket” to send the resolution, or wait for the customer to reopen it.'}
              </div>
              <div className={page.dialogActions}>
                <button type="button" className="btn-secondary" onClick={() => setDialog(null)}>
                  Close
                </button>
              </div>
            </div>
          )}
        </Dialog>
      ) : null}

      {dialog === 'priority' ? (
        <Dialog
          title="Change priority"
          description={`Current priority: ${ticket.priority}. Priority drives SLA due times on the server.`}
          onClose={() => setDialog(null)}
          busy={busy === 'priority'}
        >
          <form onSubmit={handlePrioritySubmit}>
            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="agent-priority-value">
                New priority
              </label>
              <select
                id="agent-priority-value"
                className="input"
                value={priorityValue}
                onChange={(event) => setPriorityValue(event.target.value)}
                disabled={busy === 'priority'}
              >
                {PRIORITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="agent-priority-reason">
                Reason (optional)
              </label>
              <textarea
                id="agent-priority-reason"
                className="input"
                rows={3}
                maxLength={1000}
                value={priorityReason}
                onChange={(event) => setPriorityReason(event.target.value)}
                placeholder="Recorded in the ticket history."
                disabled={busy === 'priority'}
              />
            </div>
            <div className={page.dialogActions}>
              <button type="button" className="btn-secondary" onClick={() => setDialog(null)} disabled={busy === 'priority'}>
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={busy === 'priority' || !priorityValue || priorityValue === ticket.priority}
              >
                {busy === 'priority' ? 'Saving…' : 'Change priority'}
              </button>
            </div>
          </form>
        </Dialog>
      ) : null}

      {dialog === 'info' ? (
        <Dialog
          title="Request more information"
          description="The customer receives this as a visible reply and the ticket moves to Waiting for customer."
          onClose={() => setDialog(null)}
          busy={busy === 'info'}
        >
          <form onSubmit={handleRequestInfoSubmit}>
            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="agent-info-message">
                Message to the customer
              </label>
              <textarea
                id="agent-info-message"
                className="input"
                rows={5}
                maxLength={5000}
                value={infoMessage}
                onChange={(event) => setInfoMessage(event.target.value)}
                placeholder="Tell the customer exactly which details or files you need…"
                disabled={busy === 'info'}
                aria-required="true"
              />
            </div>
            <div className={page.dialogActions}>
              <button type="button" className="btn-secondary" onClick={() => setDialog(null)} disabled={busy === 'info'}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={busy === 'info' || !infoMessage.trim()}>
                {busy === 'info' ? 'Sending…' : 'Request information'}
              </button>
            </div>
          </form>
        </Dialog>
      ) : null}

      {dialog === 'resolve' ? (
        <Dialog
          title="Resolve ticket"
          description="The customer always receives a message with the resolution — it is required by the API."
          onClose={() => setDialog(null)}
          busy={busy === 'resolve'}
        >
          <form onSubmit={handleResolveSubmit}>
            {status === 'WAITING_FOR_CUSTOMER' ? (
              <div className={styles.notice}>
                <strong>This ticket is waiting for the customer.</strong> The server only allows{' '}
                <code>In progress → Resolved</code>, so move it back to In progress first. Your message
                below is still sent as the resolution reply.
                <div className={styles.actionRow} style={{ marginTop: 8 }}>
                  <button
                    type="button"
                    className="btn-secondary btn-small"
                    onClick={handleMoveToInProgress}
                    disabled={busy === 'status' || busy === 'resolve'}
                  >
                    {busy === 'status' ? 'Moving…' : 'Move to In progress'}
                  </button>
                </div>
              </div>
            ) : null}
            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="agent-resolve-message">
                Message to the customer
              </label>
              <textarea
                id="agent-resolve-message"
                className="input"
                rows={5}
                maxLength={5000}
                value={resolveMessage}
                onChange={(event) => {
                  setResolveMessage(event.target.value);
                  setResolveError('');
                }}
                placeholder="Explain what fixed the issue and what the customer should do next…"
                disabled={busy === 'resolve'}
                aria-required="true"
                aria-invalid={Boolean(resolveError)}
                aria-describedby={resolveError ? 'agent-resolve-error' : undefined}
              />
              {resolveError ? (
                <span id="agent-resolve-error" className={styles.fieldError} role="alert">
                  {resolveError}
                </span>
              ) : null}
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="agent-resolve-note">
                Resolution note (internal, optional)
              </label>
              <textarea
                id="agent-resolve-note"
                className="input"
                rows={3}
                maxLength={2000}
                value={resolveNote}
                onChange={(event) => setResolveNote(event.target.value)}
                placeholder="Stored in the ticket history for the team."
                disabled={busy === 'resolve'}
              />
            </div>
            <div className={page.dialogActions}>
              <button type="button" className="btn-secondary" onClick={() => setDialog(null)} disabled={busy === 'resolve'}>
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={busy === 'resolve' || busy === 'status' || !resolveMessage.trim()}
              >
                {busy === 'resolve' ? 'Resolving…' : 'Resolve ticket'}
              </button>
            </div>
          </form>
        </Dialog>
      ) : null}

      {dialog === 'reopen' ? (
        <Dialog
          title="Reopen ticket"
          description="Reopening a closed ticket is admin-only in v1. If your account is not allowed, the server's 403 is shown in the page banner."
          onClose={() => setDialog(null)}
          busy={busy === 'reopen'}
        >
          <form onSubmit={handleReopenSubmit}>
            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="agent-reopen-reason">
                Reason (optional)
              </label>
              <textarea
                id="agent-reopen-reason"
                className="input"
                rows={3}
                maxLength={1000}
                value={reopenReason}
                onChange={(event) => setReopenReason(event.target.value)}
                placeholder="Why is this ticket being reopened?"
                disabled={busy === 'reopen'}
              />
            </div>
            <div className={page.dialogActions}>
              <button type="button" className="btn-secondary" onClick={() => setDialog(null)} disabled={busy === 'reopen'}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={busy === 'reopen'}>
                {busy === 'reopen' ? 'Reopening…' : 'Reopen ticket'}
              </button>
            </div>
          </form>
        </Dialog>
      ) : null}
    </div>
  );
}

/** Small accessible dialog: Escape/backdrop close, labelled by its title. */
function Dialog({ title, description, onClose, busy = false, children }) {
  const titleId = useId();

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !busy) onClose?.();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [busy, onClose]);

  return (
    <div
      className={page.overlay}
      role="presentation"
      onMouseDown={() => !busy && onClose?.()}
    >
      <div
        className={page.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id={titleId} className={page.dialogTitle}>
          {title}
        </h2>
        {description ? <p className={page.dialogText}>{description}</p> : null}
        {children}
      </div>
    </div>
  );
}
