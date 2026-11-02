import { Link, useSearchParams } from 'react-router-dom';
import { apiClient as api } from '../../../services/apiClient';
import useSupportQuery from '../components/useSupportQuery';
import TicketFilters from '../components/TicketFilters';
import TicketList from '../components/TicketList';
import Pagination from '../components/Pagination';
import { normalizeList, normalizePage } from '../components/formatters';
import { supportLinks } from './links';
import styles from './support.module.css';

const DEFAULTS = { q: '', status: '', categoryId: '', priority: '', from: '', to: '', sort: 'newest', page: 1, limit: 10 };

/** Filters live in the URL so a filtered queue can be linked/bookmarked. */
export function readTicketFilters(searchParams) {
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
  };
}

function filtersToParams(filters) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value === '' || value === null || value === undefined) return;
    if (key === 'page' && Number(value) === 1) return;
    if (key === 'limit' && Number(value) === DEFAULTS.limit) return;
    params.set(key, String(value));
  });
  return params;
}

/**
 * MyTickets — GET /support/tickets. Every filter, sort and page change updates
 * the URL and re-queries the server; nothing is paginated in the browser.
 */
export default function MyTickets({ roleBase = '/farmer' }) {
  const links = supportLinks(roleBase);
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readTicketFilters(searchParams);
  const searchKey = searchParams.toString();

  const ticketsQuery = useSupportQuery(() => api.getSupportTickets(filters), [searchKey]);
  const categoriesQuery = useSupportQuery(() => api.supportCategories(), []);

  const page = normalizePage(ticketsQuery.data, filters.limit);
  const categories = normalizeList(categoriesQuery.data);
  const hasFilters = Boolean(
    filters.q || filters.status || filters.categoryId || filters.priority || filters.from || filters.to,
  );

  function applyFilters(next) {
    setSearchParams(filtersToParams({ ...next, limit: filters.limit }), { replace: false });
  }

  function handlePageChange(nextPage) {
    const params = filtersToParams({ ...filters, page: nextPage });
    setSearchParams(params, { replace: false });
    document.getElementById('my-tickets-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.headerText}>
          <Link className={styles.backLink} to={links.home}>
            <span aria-hidden="true">←</span> Help &amp; Support
          </Link>
          <p className={styles.eyebrow}>Support history</p>
          <h1 className={styles.title}>My support tickets</h1>
          <p className={styles.subtitle}>
            Every ticket you have raised, with its current status and the support agent looking after it.
          </p>
        </div>
        <div className={styles.headerActions}>
          <Link className="btn-primary" to={links.create}>
            Create support ticket
          </Link>
        </div>
      </div>

      <TicketFilters
        value={filters}
        onChange={applyFilters}
        categories={categories}
        onReset={() => setSearchParams({}, { replace: false })}
        busy={ticketsQuery.loading}
      />

      <div id="my-tickets-list" className={styles.listPanel}>
        <div className={styles.listToolbar}>
          <span className={styles.listCount} role="status" aria-live="polite">
            {ticketsQuery.loading
              ? 'Loading tickets…'
              : `${page.total} ticket${page.total === 1 ? '' : 's'}${hasFilters ? ' matching your filters' : ''}`}
          </span>
          {hasFilters ? (
            <button type="button" className="btn-secondary btn-small" onClick={() => setSearchParams({}, { replace: false })}>
              Clear filters
            </button>
          ) : null}
        </div>

        <TicketList
          tickets={page.items}
          hrefFor={(ticket) => links.ticket(ticket.id)}
          loading={ticketsQuery.loading}
          error={ticketsQuery.error}
          onRetry={() => ticketsQuery.reload()}
          caption="My support tickets"
          emptyTitle={hasFilters ? 'No tickets match those filters' : 'No support tickets yet'}
          emptyDescription={
            hasFilters
              ? 'Try widening the date range or clearing the status and priority filters.'
              : 'When you create a support ticket it will appear here with its status and the assigned agent.'
          }
          emptyAction={hasFilters ? undefined : 'Create support ticket'}
          emptyActionHref={hasFilters ? undefined : links.create}
        />

        {!ticketsQuery.loading && !ticketsQuery.error && page.items.length ? (
          <Pagination
            page={page.page}
            totalPages={page.totalPages}
            total={page.total}
            limit={page.limit}
            onPageChange={handlePageChange}
            disabled={ticketsQuery.loading}
          />
        ) : null}
      </div>
    </div>
  );
}
