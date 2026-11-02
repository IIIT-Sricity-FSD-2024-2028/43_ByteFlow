import { useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiClient as api } from '../../../services/apiClient';
import useSupportQuery from '../components/useSupportQuery';
import TicketFilters from '../components/TicketFilters';
import TicketList from '../components/TicketList';
import TicketAssignmentDialog from '../components/TicketAssignmentDialog';
import TicketPriorityBadge from '../components/TicketPriorityBadge';
import Pagination from '../components/Pagination';
import EmptyState from '../components/EmptyState';
import {
  formatDateTime,
  normalizeList,
  normalizePage,
  ticketAgentName,
  ticketCategoryName,
  ticketCustomerName,
  ticketReference,
} from '../components/formatters';
import AdminTabs from './AdminTabs';
import AdminBanner from './AdminBanner';
import AdminModal from './AdminModal';
import SupportTicketDrawer from './SupportTicketDrawer';
import { agentIsActive, agentWorkload } from './adminHelpers';
import styles from './adminSupport.module.css';

const DEFAULT_LIMIT = 20;
const FILTER_KEYS = ['q', 'status', 'categoryId', 'priority', 'from', 'to', 'sort', 'page', 'assigneeId', 'scope'];

/**
 * SupportTicketQueue — GET /admin/support/tickets, plus the unassigned queue
 * (GET /support/agent/tickets/unassigned, which admins may call and which
 * filters assigned_agent_id IS NULL server-side).
 *
 * Every control writes the URL and re-fetches: the API owns filtering, sorting
 * and pagination, so no row is ever filtered client-side.
 */
export default function SupportTicketQueue() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [assignTarget, setAssignTarget] = useState(null);
  const [unassignTarget, setUnassignTarget] = useState(null);
  const [unassignBusy, setUnassignBusy] = useState(false);
  const [banner, setBanner] = useState(null);

  const paramsString = searchParams.toString();
  const params = useMemo(() => new URLSearchParams(paramsString), [paramsString]);

  const filters = useMemo(
    () => ({
      q: params.get('q') || '',
      status: params.get('status') || '',
      categoryId: params.get('categoryId') || '',
      priority: params.get('priority') || '',
      from: params.get('from') || '',
      to: params.get('to') || '',
      sort: params.get('sort') || 'newest',
      page: Math.max(1, Number(params.get('page')) || 1),
      limit: DEFAULT_LIMIT,
      assigneeId: params.get('assigneeId') || '',
      scope: params.get('scope') === 'unassigned' ? 'unassigned' : 'all',
    }),
    [params],
  );

  const openTicketId = params.get('ticket') ? Number(params.get('ticket')) : null;

  const queryParams = useMemo(
    () => ({
      q: filters.q,
      status: filters.status,
      categoryId: filters.categoryId,
      priority: filters.priority,
      from: filters.from,
      to: filters.to,
      sort: filters.sort,
      page: filters.page,
      limit: filters.limit,
      assigneeId: filters.scope === 'unassigned' ? '' : filters.assigneeId,
    }),
    [filters],
  );

  // Only the query string is a fetch dependency: opening the detail drawer adds
  // ?ticket= and must not re-run the list request.
  const listKey = JSON.stringify(queryParams);

  const queue = useSupportQuery(
    () =>
      filters.scope === 'unassigned'
        ? api.getAgentUnassigned(queryParams)
        : api.getSupportAdminTickets(queryParams),
    [listKey],
  );

  const agentsQuery = useSupportQuery(() => api.getSupportAgents(), []);
  const categoriesQuery = useSupportQuery(() => api.getSupportCategoriesAdmin(), []);

  const page = normalizePage(queue.data, DEFAULT_LIMIT);
  const tickets = page.items;
  const agents = normalizeList(agentsQuery.data, ['agents']);
  const activeAgents = agents.filter(agentIsActive);
  const categories = normalizeList(categoriesQuery.data, ['categories']);

  const writeFilters = useCallback(
    (next) => {
      const target = new URLSearchParams(searchParams);
      FILTER_KEYS.forEach((key) => target.delete(key));
      target.delete('ticket');
      FILTER_KEYS.forEach((key) => {
        const value = next?.[key];
        if (value === undefined || value === null || value === '') return;
        if (key === 'page' && Number(value) === 1) return;
        if (key === 'sort' && value === 'newest') return;
        if (key === 'scope' && value === 'all') return;
        target.set(key, String(value));
      });
      setSearchParams(target, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const openTicket = useCallback(
    (ticket) => {
      if (!ticket?.id) return;
      const target = new URLSearchParams(searchParams);
      target.set('ticket', String(ticket.id));
      setSearchParams(target, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const closeTicket = useCallback(() => {
    const target = new URLSearchParams(searchParams);
    target.delete('ticket');
    setSearchParams(target, { replace: true });
  }, [searchParams, setSearchParams]);

  async function reloadList(message) {
    if (message) setBanner(message);
    await queue.reload({ silent: true });
  }

  async function handleAssign(agentId) {
    if (!assignTarget) return;
    const agent = agents.find((row) => Number(row.id) === Number(agentId));
    const reference = ticketReference(assignTarget);
    await api.adminAssignTicket(assignTarget.id, Number(agentId));
    setAssignTarget(null);
    await reloadList({
      tone: 'success',
      title: 'Ticket assigned',
      text: `${reference} is now assigned to ${agent?.name || `agent #${agentId}`}.`,
    });
  }

  async function handleUnassign() {
    if (!unassignTarget) return;
    const reference = ticketReference(unassignTarget);
    setUnassignBusy(true);
    try {
      await api.adminAssignTicket(unassignTarget.id, null);
      setUnassignTarget(null);
      await reloadList({
        tone: 'success',
        title: 'Ticket returned to the queue',
        text: `${reference} is unassigned and available to every agent.`,
      });
    } catch (error) {
      setUnassignTarget(null);
      setBanner({ tone: 'error', title: 'Unassign failed', text: error?.message || 'Please try again.' });
    } finally {
      setUnassignBusy(false);
    }
  }

  const columns = useMemo(
    () => [
      {
        key: 'reference',
        header: 'Reference',
        render: (ticket) => (
          <button type="button" className={styles.refLink} onClick={() => openTicket(ticket)}>
            {ticketReference(ticket)}
          </button>
        ),
      },
      {
        key: 'customer',
        header: 'Customer',
        hideOn: 'md',
        render: (ticket) => (
          <div className={styles.cellStack}>
            <span className={styles.cellStrong}>{ticketCustomerName(ticket) || '—'}</span>
            <span className={styles.cellMuted}>{ticket.customerRole || ''}</span>
          </div>
        ),
      },
      {
        key: 'subject',
        header: 'Subject',
        render: (ticket) => (
          <div className={styles.cellStack}>
            <button type="button" className={styles.subjectLink} onClick={() => openTicket(ticket)}>
              {ticket.subject || 'Untitled ticket'}
            </button>
            <span className={styles.cellMuted}>{ticketCategoryName(ticket) || 'Uncategorised'}</span>
          </div>
        ),
      },
      {
        key: 'priority',
        header: 'Priority',
        render: (ticket) => <TicketPriorityBadge priority={ticket.priority} size="sm" />,
      },
      {
        key: 'status',
        header: 'Status',
        render: (ticket) => <StatusPill status={ticket.status} />,
      },
      {
        key: 'agent',
        header: 'Assigned agent',
        hideOn: 'sm',
        render: (ticket) =>
          ticketAgentName(ticket) ? (
            <span className={styles.cellStrong}>{ticketAgentName(ticket)}</span>
          ) : (
            <span className={`${styles.pill} ${styles.pillDraft}`}>Unassigned</span>
          ),
      },
      {
        key: 'sla',
        header: 'SLA',
        hideOn: 'md',
        render: (ticket) => <SlaCell ticket={ticket} />,
      },
      {
        key: 'created',
        header: 'Created',
        hideOn: 'md',
        render: (ticket) => <span className={styles.slaCell}>{formatDateTime(ticket.createdAt)}</span>,
      },
      {
        key: 'actions',
        header: 'Actions',
        render: (ticket) => (
          <div className={styles.rowActions}>
            <button type="button" className="btn-secondary btn-small" onClick={() => setAssignTarget(ticket)}>
              {ticket.assignedAgentId ? 'Reassign' : 'Assign'}
            </button>
            {ticket.assignedAgentId ? (
              <button type="button" className="btn-danger btn-small" onClick={() => setUnassignTarget(ticket)}>
                Unassign
              </button>
            ) : null}
          </div>
        ),
      },
    ],
    [openTicket],
  );

  const loading = queue.loading && !queue.data;
  const failed = Boolean(queue.error) && !queue.data;
  const noAgents = !agentsQuery.loading && !agentsQuery.error && agents.length === 0;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <span className={styles.eyebrow}>Support management</span>
          <h1 className={styles.title}>Ticket queue</h1>
          <p className={styles.subtitle}>
            Every ticket across farmers, workers and supervisors. Filters, sorting and pagination run on the server;
            open a reference to see the full conversation, internal notes and audit trail.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className="btn-secondary btn-small"
            onClick={() => queue.reload({ silent: true })}
            disabled={queue.loading}
          >
            {queue.loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </header>

      <AdminTabs />

      {banner ? (
        <AdminBanner tone={banner.tone} title={banner.title} onDismiss={() => setBanner(null)}>
          {banner.text}
        </AdminBanner>
      ) : null}

      {agentsQuery.error ? (
        <AdminBanner
          tone="warning"
          title="The agent list could not be loaded — assignment is unavailable."
          actions={
            <button type="button" className="btn-secondary btn-small" onClick={() => agentsQuery.reload()}>
              Retry
            </button>
          }
        >
          {agentsQuery.error}
        </AdminBanner>
      ) : null}

      {noAgents ? (
        <AdminBanner tone="info" title="No support agents exist yet.">
          Create a customer care agent before assigning tickets —{' '}
          <Link className={styles.refLink} to="/admin/support/agents">
            manage agents
          </Link>
          .
        </AdminBanner>
      ) : null}

      <section className={styles.card} aria-labelledby="queue-filters-title">
        <div className={styles.cardHead}>
          <h2 id="queue-filters-title" className={styles.cardTitle}>
            Filters
          </h2>
          <span className={styles.cardHint}>
            {page.total
              ? `${page.total.toLocaleString()} ticket${page.total === 1 ? '' : 's'} match`
              : 'No matches yet'}
          </span>
        </div>

        <div className={styles.toolbar}>
          <fieldset className={`${styles.toolbarField} ${styles.fieldsetReset}`}>
            <legend className={styles.label}>Queue</legend>
            <div className={styles.headerActions} role="group" aria-label="Queue scope">
              <button
                type="button"
                className={`${filters.scope === 'all' ? 'btn-primary' : 'btn-secondary'} btn-small`}
                aria-pressed={filters.scope === 'all'}
                onClick={() => writeFilters({ ...filters, scope: 'all', assigneeId: '', page: 1 })}
              >
                All tickets
              </button>
              <button
                type="button"
                className={`${filters.scope === 'unassigned' ? 'btn-primary' : 'btn-secondary'} btn-small`}
                aria-pressed={filters.scope === 'unassigned'}
                onClick={() => writeFilters({ ...filters, scope: 'unassigned', assigneeId: '', page: 1 })}
              >
                Unassigned only
              </button>
            </div>
          </fieldset>

          <div className={styles.toolbarField}>
            <label className={styles.label} htmlFor="queue-assignee">
              Assigned to
            </label>
            <select
              id="queue-assignee"
              className={styles.select}
              value={filters.scope === 'unassigned' ? '' : filters.assigneeId}
              disabled={filters.scope === 'unassigned'}
              onChange={(event) =>
                writeFilters({ ...filters, assigneeId: event.target.value, scope: 'all', page: 1 })
              }
            >
              <option value="">Any agent</option>
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name}
                  {agentIsActive(agent) ? '' : ' (deactivated)'} — {agentWorkload(agent).active} active
                </option>
              ))}
            </select>
            {filters.scope === 'unassigned' ? (
              <span className={styles.hint}>The unassigned queue has no assignee.</span>
            ) : null}
          </div>

          <span className={styles.toolbarSpacer} />
        </div>

        <TicketFilters
          value={filters}
          onChange={writeFilters}
          categories={categories}
          onReset={() => writeFilters({ sort: 'newest', page: 1, limit: DEFAULT_LIMIT, scope: 'all' })}
          busy={queue.loading}
        />
      </section>

      {failed ? (
        <EmptyState
          tone="error"
          title="Tickets could not be loaded"
          description={queue.error}
          actionLabel="Retry"
          onAction={() => queue.reload()}
        />
      ) : (
        <section className={styles.card} aria-labelledby="queue-table-title">
          <div className={styles.cardHead}>
            <h2 id="queue-table-title" className={styles.cardTitle}>
              {filters.scope === 'unassigned' ? 'Unassigned tickets' : 'All tickets'}
            </h2>
            <span className={styles.cardHint}>
              Page {page.page} of {Math.max(1, page.totalPages)}
            </span>
          </div>

          <TicketList
            tickets={tickets}
            columns={columns}
            onSelect={openTicket}
            loading={loading}
            error={queue.error && queue.data ? queue.error : ''}
            onRetry={() => queue.reload()}
            emptyTitle={filters.scope === 'unassigned' ? 'Nothing unassigned' : 'No tickets match these filters'}
            emptyDescription={
              filters.scope === 'unassigned'
                ? 'Every open ticket currently has an agent.'
                : 'Try clearing the search, widening the date range or picking another status.'
            }
            caption="Support tickets"
          />

          <Pagination
            page={page.page}
            totalPages={page.totalPages}
            total={page.total}
            limit={page.limit}
            onPageChange={(nextPage) => writeFilters({ ...filters, page: nextPage })}
            disabled={queue.loading}
          />
        </section>
      )}

      <TicketAssignmentDialog
        open={Boolean(assignTarget)}
        ticket={assignTarget}
        agents={activeAgents.map((agent) => ({
          id: agent.id,
          name: agent.name,
          email: agent.email,
          openTickets: agentWorkload(agent).active,
          status: 'active',
        }))}
        currentAgentId={assignTarget?.assignedAgentId || ''}
        title={assignTarget?.assignedAgentId ? 'Reassign ticket' : 'Assign ticket'}
        confirmLabel={assignTarget?.assignedAgentId ? 'Reassign ticket' : 'Assign ticket'}
        onClose={() => setAssignTarget(null)}
        onAssign={handleAssign}
      />

      <AdminModal
        open={Boolean(unassignTarget)}
        title="Return this ticket to the queue?"
        description="The assigned agent loses access to it and every active agent can pick it up again."
        size="sm"
        busy={unassignBusy}
        onClose={() => setUnassignTarget(null)}
        footer={
          <>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setUnassignTarget(null)}
              disabled={unassignBusy}
            >
              Keep assigned
            </button>
            <button type="button" className="btn-danger" onClick={handleUnassign} disabled={unassignBusy}>
              {unassignBusy ? 'Unassigning…' : 'Unassign ticket'}
            </button>
          </>
        }
      >
        {unassignTarget ? (
          <p className={styles.description}>
            <strong>{ticketReference(unassignTarget)}</strong> — {unassignTarget.subject}
            <br />
            Currently assigned to <strong>{ticketAgentName(unassignTarget) || 'an agent'}</strong>.
          </p>
        ) : null}
      </AdminModal>

      <SupportTicketDrawer
        ticketId={openTicketId}
        onClose={closeTicket}
        onAssign={(ticket) => setAssignTarget(ticket)}
        onUnassign={(ticket) => {
          closeTicket();
          setUnassignTarget(ticket);
        }}
      />
    </div>
  );
}

function SlaCell({ ticket }) {
  if (ticket.firstResponseBreached || ticket.resolutionBreached) {
    return <span className={styles.slaBreach}>Breached</span>;
  }
  if (!ticket.firstResponseAt) {
    return <span className={styles.slaCell}>Reply due {formatDateTime(ticket.firstResponseDueAt)}</span>;
  }
  return <span className={styles.slaCell}>Resolve by {formatDateTime(ticket.slaDueAt)}</span>;
}

const STATUS_PILL = {
  OPEN: 'pillInfo',
  IN_PROGRESS: 'pillInfo',
  WAITING_FOR_CUSTOMER: 'pillDraft',
  RESOLVED: 'pillActive',
  CLOSED: 'pillNeutral',
};

const STATUS_TEXT = {
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  WAITING_FOR_CUSTOMER: 'Waiting for customer',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
};

function StatusPill({ status }) {
  const key = String(status || '').toUpperCase();
  return <span className={`${styles.pill} ${styles[STATUS_PILL[key]] || styles.pillNeutral}`}>{STATUS_TEXT[key] || key || '—'}</span>;
}
