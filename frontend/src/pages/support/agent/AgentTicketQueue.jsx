import { useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { apiClient as api } from '../../../services/apiClient';
import { useAuth } from '../../../features/auth/useAuth';
import useSupportQuery from '../components/useSupportQuery';
import AgentNav from './AgentNav';
import TicketFilters from '../components/TicketFilters';
import TicketList from '../components/TicketList';
import Pagination from '../components/Pagination';
import TicketStatusBadge from '../components/TicketStatusBadge';
import TicketPriorityBadge from '../components/TicketPriorityBadge';
import {
  formatDateTime,
  normalizePage,
  roleLabel,
  ticketAgentName,
  ticketCategoryName,
  ticketCustomerName,
  ticketReference,
} from '../components/formatters';
import styles from './agent.module.css';
import page from './AgentTicketQueue.module.css';

const DEFAULTS = {
  q: '',
  status: '',
  categoryId: '',
  priority: '',
  from: '',
  to: '',
  sort: 'newest',
  page: 1,
  limit: 20,
};

const OTHER_QUEUE = {
  mine: { to: '/care/tickets/unassigned', label: 'Unassigned queue' },
  unassigned: { to: '/care/tickets', label: 'My tickets' },
};

/** Filters live in the URL so a filtered queue can be linked or bookmarked. */
export function readQueueFilters(searchParams, scope) {
  const read = (key) => searchParams.get(key) || '';
  return {
    q: read('q'),
    status: read('status'),
    categoryId: read('categoryId'),
    priority: read('priority'),
    from: read('from'),
    to: read('to'),
    sort: read('sort') || DEFAULTS.sort,
    page: Math.max(1, Number(read('page')) || 1),
    limit: Math.min(100, Math.max(1, Number(read('limit')) || DEFAULTS.limit)),
    // `all` = my tickets + unassigned (the agent API never widens beyond that).
    assignment: scope === 'mine' && read('assignment') === 'all' ? 'all' : 'mine',
  };
}

function filtersToParams(filters, scope) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (key === 'assignment') {
      if (scope === 'mine' && value === 'all') params.set('assignment', 'all');
      return;
    }
    if (value === '' || value === null || value === undefined) return;
    if (key === 'page' && Number(value) === 1) return;
    if (key === 'sort' && value === DEFAULTS.sort) return;
    if (key === 'limit' && Number(value) === DEFAULTS.limit) return;
    params.set(key, String(value));
  });
  return params;
}

/**
 * AgentTicketQueue — server-driven work queue.
 *
 * scope="mine"        → GET /support/agent/tickets (mine | mine + unassigned)
 * scope="unassigned"  → GET /support/agent/tickets/unassigned
 * categories          → GET /support/categories, with a ticket-derived fallback
 *                       because that route is customer-only (403 for agents).
 *
 * Every filter, sort and page change is a new server request; nothing is
 * filtered or paginated in the browser.
 */
export default function AgentTicketQueue({ scope = 'mine' }) {
  const { user } = useAuth();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchKey = searchParams.toString();
  const filters = readQueueFilters(searchParams, scope);
  const isUnassigned = scope === 'unassigned';

  const [actionError, setActionError] = useState('');
  // A ticket workspace can hand a transferred ticket back to this queue with a
  // notice in the router state (the agent no longer has read access to it).
  const [actionNotice, setActionNotice] = useState(location.state?.agentNotice || '');
  const [assigningId, setAssigningId] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const isAgent = String(user?.role || '') === 'CustomerCareAgent';

  const ticketsQuery = useSupportQuery(
    () => {
      // `assignment` is a UI-only filter; the DTO whitelist rejects unknown keys.
      const { assignment, ...params } = filters;
      return isUnassigned
        ? api.getAgentUnassigned(params)
        : api.getAgentTickets({ ...params, scope: assignment });
    },
    [searchKey, scope],
  );

  /**
   * The agent role has no category endpoint: GET /support/categories is
   * restricted to Farmer/Worker/Supervisor, so for agents we derive the filter
   * options from the tickets this queue can actually show. `restricted` drives
   * an honest note under the filters.
   */
  const categoriesQuery = useSupportQuery(async () => {
    try {
      const list = await api.supportCategories();
      return { items: Array.isArray(list) ? list : [], restricted: false };
    } catch (error) {
      if (error?.status !== 403) throw error;
      const payload = isUnassigned
        ? await api.getAgentUnassigned({ limit: 100, sort: 'newest' })
        : await api.getAgentTickets({ limit: 100, scope: filters.assignment, sort: 'newest' });
      const seen = new Map();
      normalizePage(payload, 100).items.forEach((ticket) => {
        const id = Number(ticket?.categoryId);
        if (Number.isFinite(id) && id > 0 && ticket?.categoryName) {
          seen.set(id, { id, name: ticket.categoryName });
        }
      });
      return {
        items: [...seen.values()].sort((left, right) => left.name.localeCompare(right.name)),
        restricted: true,
      };
    }
  }, [scope, filters.assignment]);

  const categories = categoriesQuery.data?.items || [];
  const categoriesRestricted = Boolean(categoriesQuery.data?.restricted);

  const result = normalizePage(ticketsQuery.data, filters.limit);
  const hasFilters = Boolean(
    filters.q ||
      filters.status ||
      filters.categoryId ||
      filters.priority ||
      filters.from ||
      filters.to ||
      (scope === 'mine' && filters.assignment !== 'mine'),
  );

  function applyFilters(next) {
    setSearchParams(filtersToParams({ ...next, limit: filters.limit }, scope), { replace: false });
  }

  function handlePageChange(nextPage) {
    setSearchParams(filtersToParams({ ...filters, page: nextPage }, scope), { replace: false });
    document.getElementById('agent-queue-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleReset() {
    setSearchParams(filtersToParams({ ...DEFAULTS, assignment: 'mine' }, scope), { replace: false });
  }

  async function handleAssignToMe(ticket) {
    setAssigningId(ticket.id);
    setActionError('');
    setActionNotice('');
    try {
      await api.assignAgentTicket(ticket.id);
      await ticketsQuery.reload({ silent: true });
      setActionNotice(`${ticketReference(ticket)} is now assigned to you.`);
    } catch (error) {
      setActionError(error?.message || 'The ticket could not be assigned. Please try again.');
    } finally {
      setAssigningId(null);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    setActionError('');
    try {
      await ticketsQuery.reload({ silent: true });
      await categoriesQuery.reload({ silent: true });
    } finally {
      setRefreshing(false);
    }
  }

  const columns = useMemo(
    () => [
      {
        key: 'reference',
        header: 'Ticket',
        render: (ticket) => (
          <Link className={page.refLink} to={`/care/tickets/${ticket.id}`}>
            {ticketReference(ticket)}
          </Link>
        ),
      },
      {
        key: 'customer',
        header: 'Customer',
        hideOn: 'md',
        render: (ticket) => (
          <div className={page.customerCell}>
            <span className={page.customerName}>{ticketCustomerName(ticket) || '—'}</span>
            {ticket.customerRole ? (
              <span className={page.customerRole}>{roleLabel(ticket.customerRole)}</span>
            ) : null}
          </div>
        ),
      },
      {
        key: 'subject',
        header: 'Subject',
        render: (ticket) => (
          <div className={page.subjectCell}>
            <Link className={page.subjectLink} to={`/care/tickets/${ticket.id}`} title={ticket.subject}>
              {ticket.subject || 'Untitled ticket'}
            </Link>
            {ticketCategoryName(ticket) ? (
              <span className={page.subjectMeta}>{ticketCategoryName(ticket)}</span>
            ) : null}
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
        render: (ticket) => <TicketStatusBadge status={ticket.status} size="sm" />,
      },
      {
        key: 'agent',
        header: 'Assigned agent',
        hideOn: 'sm',
        render: (ticket) =>
          ticketAgentName(ticket) || <span className={page.muted}>Unassigned</span>,
      },
      {
        key: 'created',
        header: 'Created',
        hideOn: 'md',
        render: (ticket) => <span className={page.dateCell}>{formatDateTime(ticket.createdAt)}</span>,
      },
      {
        key: 'updated',
        header: 'Updated',
        hideOn: 'sm',
        render: (ticket) => <span className={page.dateCell}>{formatDateTime(ticket.updatedAt)}</span>,
      },
      {
        key: 'actions',
        header: 'Actions',
        render: (ticket) => (
          <div className={page.rowActions}>
            <Link className="btn-secondary btn-small" to={`/care/tickets/${ticket.id}`}>
              Open
            </Link>
            {isAgent && !ticket.assignedAgentId ? (
              <button
                type="button"
                className="btn-primary btn-small"
                onClick={() => handleAssignToMe(ticket)}
                disabled={assigningId === ticket.id}
                aria-label={`Assign ${ticketReference(ticket)} to me`}
              >
                {assigningId === ticket.id ? 'Assigning…' : 'Assign to me'}
              </button>
            ) : null}
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isAgent, assigningId],
  );

  const title = isUnassigned ? 'Unassigned queue' : 'My tickets';
  const subtitle = isUnassigned
    ? 'Tickets no agent has claimed yet. Open one to read it, or assign it to yourself to start working.'
    : 'Everything assigned to you, plus the tickets you filtered in from the unassigned queue.';
  const other = OTHER_QUEUE[scope] || OTHER_QUEUE.mine;

  return (
    <div className={styles.page} data-testid={`agent-queue-${scope}`}>
      <div>
        <AgentNav />
      </div>

      <header className={styles.header}>
        <div className={styles.headerText}>
          <p className={styles.eyebrow}>Customer care · {isUnassigned ? 'Triage' : 'Workload'}</p>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.subtitle}>{subtitle}</p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className="btn-secondary btn-small"
            onClick={handleRefresh}
            disabled={refreshing || ticketsQuery.loading}
          >
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
          <Link className="btn-secondary btn-small" to={other.to}>
            {other.label}
          </Link>
        </div>
      </header>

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

      <section className={styles.panel} aria-label="Queue filters">
        <div className={page.scopeRow}>
          {isUnassigned ? (
            <p className={page.scopeNote}>
              <span className={`${styles.chip} ${styles.chipWarning}`}>Unassigned only</span>
              This queue is fixed by the server; every ticket here has no agent yet.
            </p>
          ) : (
            <div className={page.scopeField}>
              <label className={page.scopeLabel} htmlFor="agent-queue-assignment">
                Assignment
              </label>
              <select
                id="agent-queue-assignment"
                className="input"
                value={filters.assignment}
                onChange={(event) =>
                  setSearchParams(
                    filtersToParams(
                      { ...filters, assignment: event.target.value, page: 1 },
                      scope,
                    ),
                    { replace: false },
                  )
                }
              >
                <option value="mine">Assigned to me</option>
                <option value="all">Mine + unassigned</option>
              </select>
            </div>
          )}
          <p className={page.scopeHint}>
            {isUnassigned
              ? 'Terminal tickets stay hidden unless you pick a status filter.'
              : 'Resolved and closed tickets stay hidden unless you pick a status filter.'}
          </p>
        </div>

        <TicketFilters
          value={filters}
          onChange={applyFilters}
          categories={categories}
          onReset={handleReset}
          busy={ticketsQuery.loading}
          searchLabel="Search tickets"
          searchPlaceholder="Search by reference, subject or description…"
        />

        {categoriesRestricted ? (
          <p className={page.scopeHint} role="note">
            The category list comes from the tickets in this queue: the agent role cannot call{' '}
            <code>GET /support/categories</code> (customer-only route), so categories that never
            appear in this queue will not be listed.
          </p>
        ) : null}
      </section>

      <div id="agent-queue-list" className={styles.panel}>
        <div className={styles.toolbar}>
          <span className={styles.listCount} role="status" aria-live="polite">
            {ticketsQuery.loading ? (
              'Loading tickets…'
            ) : (
              <>
                <strong>{result.total}</strong> ticket{result.total === 1 ? '' : 's'}
                {hasFilters ? ' matching your filters' : ''}
                {isUnassigned ? ' waiting in the unassigned queue' : ''}
              </>
            )}
          </span>
        </div>

        <TicketList
          tickets={result.items}
          hrefFor={(ticket) => `/care/tickets/${ticket.id}`}
          columns={columns}
          loading={ticketsQuery.loading}
          error={ticketsQuery.error || ''}
          onRetry={() => ticketsQuery.reload()}
          caption={isUnassigned ? 'Unassigned tickets' : 'My support tickets'}
          emptyTitle={hasFilters ? 'No tickets match those filters' : `No tickets in this queue`}
          emptyDescription={
            hasFilters
              ? 'Try widening the date range, clearing the status filter or searching for a different term.'
              : isUnassigned
                ? 'Every ticket has an owner right now. New unassigned tickets will appear here.'
                : 'Claim a ticket from the unassigned queue and it will appear here.'
          }
          emptyAction={hasFilters ? undefined : isUnassigned ? 'My tickets' : 'Unassigned queue'}
          emptyActionHref={hasFilters ? undefined : isUnassigned ? '/care/tickets' : '/care/tickets/unassigned'}
        />

        {!ticketsQuery.loading && !ticketsQuery.error && result.items.length ? (
          <Pagination
            page={result.page}
            totalPages={result.totalPages}
            total={result.total}
            limit={result.limit}
            onPageChange={handlePageChange}
            disabled={ticketsQuery.loading}
          />
        ) : null}
      </div>
    </div>
  );
}
