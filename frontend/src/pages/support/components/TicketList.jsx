import { Link } from 'react-router-dom';
import TicketStatusBadge from './TicketStatusBadge';
import TicketPriorityBadge from './TicketPriorityBadge';
import EmptyState from './EmptyState';
import {
  formatDateTime,
  lastResponseAt,
  ticketAgentName,
  ticketCategoryName,
  ticketCustomerName,
  ticketReference,
} from './formatters';
import styles from './TicketList.module.css';

/**
 * TicketList — generic ticket table + compact mobile cards.
 *
 * Props:
 *  - tickets: array of ticket DTOs (required, defaults to [])
 *  - hrefFor: (ticket) => string — detail URL for the subject/reference links.
 *    Ignored when onSelect is supplied.
 *  - onSelect: (ticket) => void — alternative to links (e.g. opening a drawer)
 *  - columns: optional [{ key, header, render(ticket), hideOn: 'sm'|'md' }].
 *    Defaults to the customer/agent queue columns. Custom columns affect the
 *    desktop table; mobile cards always show reference + subject + badges.
 *  - showCustomer: adds a "Customer" column (agent/admin queues)
 *  - loading / error / onRetry: data states
 *  - emptyTitle / emptyDescription / emptyAction / emptyActionHref
 *  - caption: accessible table caption (visually hidden)
 *
 * No fetching happens here — the caller owns the API call.
 */
export default function TicketList({
  tickets = [],
  hrefFor,
  onSelect,
  columns,
  showCustomer = false,
  loading = false,
  error = '',
  onRetry,
  emptyTitle = 'No tickets yet',
  emptyDescription = 'When you raise a support ticket it will show up here.',
  emptyAction,
  emptyActionHref,
  caption = 'Support tickets',
}) {
  const rows = Array.isArray(tickets) ? tickets : [];
  const resolvedColumns = columns || defaultColumns({ showCustomer });

  if (loading) {
    return (
      <div className={styles.loading} role="status" aria-live="polite">
        <span className={styles.spinner} aria-hidden="true" />
        Loading tickets…
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-banner" role="alert">
        <div className={styles.errorRow}>
          <span>{error}</span>
          {onRetry ? (
            <button type="button" className="btn-secondary btn-small" onClick={onRetry}>
              Retry
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  if (!rows.length) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        actionLabel={emptyAction}
        actionHref={emptyActionHref}
      />
    );
  }

  function renderLink(ticket, className) {
    const label = ticket.subject || 'Untitled ticket';
    if (onSelect) {
      return (
        <button type="button" className={className} onClick={() => onSelect(ticket)} title={label}>
          {label}
        </button>
      );
    }
    if (hrefFor) {
      return (
        <Link className={className} to={hrefFor(ticket)} title={label}>
          {label}
        </Link>
      );
    }
    return (
      <span className={className} title={label}>
        {label}
      </span>
    );
  }

  return (
    <div className={styles.wrap}>
      <div className={`table-wrap ${styles.tableWrap}`}>
        <table className="data-table">
          <caption className={styles.srOnly}>{caption}</caption>
          <thead>
            <tr>
              {resolvedColumns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={column.hideOn === 'sm' ? styles.hideSm : column.hideOn === 'md' ? styles.hideMd : ''}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((ticket, index) => (
              <tr key={ticket.id ?? `${ticketReference(ticket)}-${index}`}>
                {resolvedColumns.map((column) => (
                  <td
                    key={column.key}
                    className={column.hideOn === 'sm' ? styles.hideSm : column.hideOn === 'md' ? styles.hideMd : ''}
                  >
                    {column.render
                      ? column.render(ticket, { hrefFor, onSelect, renderLink })
                      : String(ticket[column.key] ?? '')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className={styles.cards} aria-label={caption}>
        {rows.map((ticket, index) => (
          <li key={ticket.id ?? `${ticketReference(ticket)}-${index}`} className={styles.card}>
            <div className={styles.cardTop}>
              <span className={styles.ref}>{ticketReference(ticket)}</span>
              <TicketStatusBadge status={ticket.status} size="sm" />
            </div>
            {renderLink(ticket, styles.cardSubject)}
            <div className={styles.cardMeta}>
              <TicketPriorityBadge priority={ticket.priority} size="sm" />
              {ticketCategoryName(ticket) ? <span>{ticketCategoryName(ticket)}</span> : null}
              <span>Updated {formatDateTime(ticket.updatedAt || lastResponseAt(ticket))}</span>
            </div>
            {showCustomer && ticketCustomerName(ticket) ? (
              <span className={styles.cardAgent}>Customer: {ticketCustomerName(ticket)}</span>
            ) : null}
            {ticketAgentName(ticket) ? <span className={styles.cardAgent}>Agent: {ticketAgentName(ticket)}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function defaultColumns({ showCustomer }) {
  return [
    {
      key: 'reference',
      header: 'Reference',
      render: (ticket, context) =>
        context?.hrefFor || context?.onSelect ? (
          context.onSelect ? (
            <button
              type="button"
              className={`${styles.ref} ${styles.linkButton}`}
              onClick={() => context.onSelect(ticket)}
            >
              {ticketReference(ticket)}
            </button>
          ) : (
            <Link className={styles.ref} to={context.hrefFor(ticket)}>
              {ticketReference(ticket)}
            </Link>
          )
        ) : (
          <span className={styles.ref}>{ticketReference(ticket)}</span>
        ),
    },
    ...(showCustomer
      ? [
          {
            key: 'customer',
            header: 'Customer',
            hideOn: 'md',
            render: (ticket) => ticketCustomerName(ticket) || '—',
          },
        ]
      : []),
    {
      key: 'subject',
      header: 'Subject',
      render: (ticket, context) => (
        <div className={styles.subjectCell}>
          {context?.renderLink
            ? context.renderLink(ticket, styles.subject)
            : ticket.subject || 'Untitled ticket'}
          {ticketCategoryName(ticket) ? <span className={styles.subtle}>{ticketCategoryName(ticket)}</span> : null}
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
      render: (ticket) => ticketAgentName(ticket) || <span className={styles.subtle}>Unassigned</span>,
    },
    {
      key: 'created',
      header: 'Created',
      hideOn: 'md',
      render: (ticket) => formatDateTime(ticket.createdAt),
    },
    {
      key: 'updated',
      header: 'Updated',
      hideOn: 'sm',
      render: (ticket) => formatDateTime(ticket.updatedAt),
    },
    {
      key: 'lastResponse',
      header: 'Last response',
      hideOn: 'md',
      render: (ticket) => formatDateTime(lastResponseAt(ticket)),
    },
  ];
}
