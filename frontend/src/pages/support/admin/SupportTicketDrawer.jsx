import { useEffect, useState } from 'react';
import { apiClient as api } from '../../../services/apiClient';
import { useAuth } from '../../../features/auth/useAuth';
import useSupportQuery from '../components/useSupportQuery';
import TicketStatusBadge from '../components/TicketStatusBadge';
import TicketPriorityBadge from '../components/TicketPriorityBadge';
import TicketConversation from '../components/TicketConversation';
import TicketHistoryTimeline from '../components/TicketHistoryTimeline';
import AttachmentList from '../components/AttachmentList';
import {
  formatDateTime,
  normalizeTicketDetail,
  roleLabel,
  ticketAgentName,
  ticketCategoryName,
  ticketCustomerName,
  ticketReference,
} from '../components/formatters';
import AdminBanner from './AdminBanner';
import styles from './adminSupport.module.css';

/**
 * SupportTicketDrawer — read-only admin ticket detail panel.
 *
 * Data: GET /support/agent/tickets/:id (the agent workspace payload). Admins are
 * authorised on that route and it is the only detail payload that includes
 * internal notes and the full history; /admin/support has no detail route
 * registered in the router, so the queue opens this panel instead of navigating.
 *
 * Props:
 *  - ticketId: number | null — null keeps the panel closed
 *  - onClose()
 *  - onAssign(ticket): opens the parent's assign dialog for this ticket
 *  - onUnassign(ticket): async; admin-only "return to queue"
 */
export default function SupportTicketDrawer({ ticketId, onClose, onAssign, onUnassign }) {
  const { user } = useAuth();
  const [downloadingId, setDownloadingId] = useState(null);
  const [downloadError, setDownloadError] = useState('');
  const [unassigning, setUnassigning] = useState(false);

  const detailQuery = useSupportQuery(
    () => (ticketId ? api.getAgentTicket(ticketId) : Promise.resolve(null)),
    [ticketId],
  );

  useEffect(() => {
    if (!ticketId) return undefined;
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose?.();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [ticketId, onClose]);

  if (!ticketId) return null;

  const detail = normalizeTicketDetail(detailQuery.data);
  const ticket = detail.ticket;
  const loading = detailQuery.loading && !detailQuery.data;
  const failure = detailQuery.error && !detailQuery.data;

  async function handleDownload(attachment) {
    if (!ticket?.id || !attachment?.id) return;
    setDownloadError('');
    setDownloadingId(attachment.id);
    try {
      const blob = await api.downloadSupportAttachment(ticket.id, attachment.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = attachment.originalFilename || attachment.filename || `attachment-${attachment.id}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (error) {
      setDownloadError(error?.message || 'The attachment could not be downloaded.');
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleUnassign() {
    if (!ticket || !onUnassign) return;
    setUnassigning(true);
    try {
      await onUnassign(ticket);
    } finally {
      setUnassigning(false);
    }
  }

  return (
    <div className={styles.drawerOverlay} role="presentation" onMouseDown={() => onClose?.()}>
      <aside
        className={styles.drawer}
        role="dialog"
        aria-modal="true"
        aria-label={ticket ? `Ticket ${ticketReference(ticket)}` : 'Ticket details'}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className={styles.drawerHead}>
          <div className={styles.cellStack}>
            <span className={styles.eyebrow}>Ticket detail</span>
            <h2 className={styles.drawerTitle}>{ticket ? ticketReference(ticket) : `Ticket #${ticketId}`}</h2>
            {ticket?.subject ? <span className={styles.cardHint}>{ticket.subject}</span> : null}
          </div>
          <div className={styles.headerActions}>
            {ticket ? <TicketStatusBadge status={ticket.status} size="sm" /> : null}
            <button type="button" className={styles.drawerClose} onClick={onClose} aria-label="Close ticket detail">
              ×
            </button>
          </div>
        </header>

        <div className={styles.drawerBody}>
          {failure ? (
            <AdminBanner
              tone="error"
              title="This ticket could not be loaded."
              actions={
                <button type="button" className="btn-secondary btn-small" onClick={() => detailQuery.reload()}>
                  Retry
                </button>
              }
            >
              {detailQuery.error}
            </AdminBanner>
          ) : loading ? (
            <div className={styles.state} role="status" aria-live="polite">
              <span className={styles.spinner} aria-hidden="true" />
              Loading ticket…
            </div>
          ) : ticket ? (
            <>
              <div className={styles.headerActions}>
                <TicketPriorityBadge priority={ticket.priority} size="sm" />
                {ticket.firstResponseBreached || ticket.resolutionBreached ? (
                  <span className={`${styles.pill} ${styles.pillInactive}`}>SLA breached</span>
                ) : null}
                {ticket.escalatedAt ? <span className={`${styles.pill} ${styles.pillDraft}`}>Escalated</span> : null}
              </div>

              <dl className={styles.drawerMeta}>
                <div>
                  <dt>Customer</dt>
                  <dd>
                    {ticketCustomerName(ticket) || `User #${ticket.customerUserId}`}
                    {ticket.customerRole ? ` · ${roleLabel(ticket.customerRole)}` : ''}
                  </dd>
                </div>
                <div>
                  <dt>Assigned agent</dt>
                  <dd>{ticketAgentName(ticket) || 'Unassigned'}</dd>
                </div>
                <div>
                  <dt>Category</dt>
                  <dd>{ticketCategoryName(ticket) || '—'}</dd>
                </div>
                <div>
                  <dt>Created</dt>
                  <dd>{formatDateTime(ticket.createdAt)}</dd>
                </div>
                <div>
                  <dt>First response due</dt>
                  <dd>{formatDateTime(ticket.firstResponseDueAt)}</dd>
                </div>
                <div>
                  <dt>Resolution due</dt>
                  <dd>{formatDateTime(ticket.slaDueAt)}</dd>
                </div>
                <div>
                  <dt>First response at</dt>
                  <dd>{formatDateTime(ticket.firstResponseAt)}</dd>
                </div>
                <div>
                  <dt>Reopened</dt>
                  <dd>{Number(ticket.reopenCount) || 0}×</dd>
                </div>
              </dl>

              {downloadError ? (
                <AdminBanner tone="error" onDismiss={() => setDownloadError('')}>
                  {downloadError}
                </AdminBanner>
              ) : null}

              <div className={styles.headerActions}>
                <button
                  type="button"
                  className="btn-primary btn-small"
                  onClick={() => onAssign?.(ticket)}
                  disabled={unassigning}
                >
                  {ticketAssigned(ticket) ? 'Reassign ticket' : 'Assign ticket'}
                </button>
                {ticketAssigned(ticket) && onUnassign ? (
                  <button
                    type="button"
                    className="btn-secondary btn-small"
                    onClick={handleUnassign}
                    disabled={unassigning}
                  >
                    {unassigning ? 'Unassigning…' : 'Unassign'}
                  </button>
                ) : null}
              </div>

              <section aria-labelledby="drawer-description-title">
                <h3 id="drawer-description-title" className={styles.drawerSectionTitle}>
                  Customer description
                </h3>
                <p className={styles.description}>{ticket.description || '—'}</p>
              </section>

              {Array.isArray(detail.attachments) && detail.attachments.length ? (
                <section aria-labelledby="drawer-attachments-title">
                  <h3 id="drawer-attachments-title" className={styles.drawerSectionTitle}>
                    Attachments on the ticket
                  </h3>
                  <AttachmentList
                    attachments={detail.attachments}
                    onDownload={handleDownload}
                    downloadingId={downloadingId}
                  />
                </section>
              ) : null}

              <section aria-labelledby="drawer-thread-title">
                <h3 id="drawer-thread-title" className={styles.drawerSectionTitle}>
                  Conversation ({detail.messages.length})
                </h3>
                <TicketConversation
                  messages={detail.messages}
                  currentUserId={user?.id}
                  showVisibility
                  onDownloadAttachment={handleDownload}
                  downloadingId={downloadingId}
                  emptyTitle="No messages yet"
                  emptyDescription="The customer's description is the opening message of every ticket."
                  ariaLabel="Ticket conversation including internal notes"
                />
              </section>

              <section aria-labelledby="drawer-history-title">
                <h3 id="drawer-history-title" className={styles.drawerSectionTitle}>
                  Audit trail
                </h3>
                <TicketHistoryTimeline events={detail.history} />
              </section>
            </>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

function ticketAssigned(ticket) {
  return Boolean(ticket?.assignedAgentId || ticket?.assignedAgent);
}
