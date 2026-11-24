import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiClient as api } from '../../../services/apiClient';
import { useAuth } from '../../../features/auth/useAuth';
import useSupportQuery from '../components/useSupportQuery';
import TicketStatusBadge from '../components/TicketStatusBadge';
import TicketPriorityBadge from '../components/TicketPriorityBadge';
import EmptyState from '../components/EmptyState';
import SupportMetrics from '../components/SupportMetrics';
import {
  formatDateTime,
  normalizeList,
  roleLabel,
  ticketCategoryName,
  ticketReference,
} from '../components/formatters';
import { supportLinks } from './links';
import styles from './support.module.css';

// Quick links are real KB searches — no dead buttons, no mock navigation.
const FAQ_LINKS = [
  { label: 'How do I reset my password?', q: 'reset password' },
  { label: 'My attendance was not recorded', q: 'attendance' },
  { label: 'A wage payment looks wrong', q: 'wage payment' },
  { label: 'Why is my verification still pending?', q: 'verification' },
  { label: 'How do I add a worker?', q: 'worker' },
  { label: 'Something is not loading correctly', q: 'technical problem' },
];

/**
 * SupportHome — landing page for farmers, workers and supervisors.
 * Calls GET /support/summary, GET /support/categories and GET /support/kb.
 */
export default function SupportHome({ roleBase = '/farmer' }) {
  const links = supportLinks(roleBase);
  const navigate = useNavigate();
  const { user } = useAuth();
  const [query, setQuery] = useState('');

  const summaryQuery = useSupportQuery(() => api.supportSummary(), []);
  const categoriesQuery = useSupportQuery(() => api.supportCategories(), []);
  const articlesQuery = useSupportQuery(() => api.getSupportKb({}), []);

  const firstName = String(user?.name || '').trim().split(/\s+/)[0] || 'there';
  const summary = summaryQuery.data || {};
  const counts = summary.counts || summary;
  const recentTickets = normalizeList(summary, ['recent', 'recentTickets', 'recent_tickets']).slice(0, 3);
  const categories = normalizeList(categoriesQuery.data).slice(0, 9);
  const articles = normalizeList(articlesQuery.data, ['articles']).slice(0, 4);

  const metrics = [
    { key: 'open', label: 'Open', value: counts.open ?? counts.openTickets ?? 0, tone: 'primary' },
    {
      key: 'inProgress',
      label: 'In progress',
      value: counts.inProgress ?? counts.in_progress ?? 0,
      tone: 'primary',
    },
    { key: 'waiting', label: 'Waiting on you', value: counts.waiting ?? counts.waitingForCustomer ?? 0, tone: 'warning' },
    { key: 'resolved', label: 'Resolved', value: counts.resolved ?? 0, tone: 'success' },
    { key: 'total', label: 'All tickets', value: counts.total ?? 0 },
  ];

  function handleArticleSearch(event) {
    event.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? links.kbSearch(trimmed) : links.kb);
  }

  return (
    <div className={styles.page}>
      <Link className={styles.backLink} to={links.dashboard}>
        <span aria-hidden="true">←</span> Back to dashboard
      </Link>

      <section className={styles.hero} aria-labelledby="support-home-title">
        <div>
          <p className={styles.heroEyebrow}>{roleLabel(user?.role)} · Help &amp; Support</p>
          <h1 id="support-home-title" className={styles.heroTitle}>
            Hello {firstName}, how can we help?
          </h1>
          <p className={styles.heroText}>
            Raise a support ticket, follow its progress, or search the knowledge base for an immediate answer.
            Your tickets are private to you and the support team.
          </p>
          <div className={styles.heroActions}>
            <Link className={styles.heroPrimary} to={links.create}>
              Create support ticket
            </Link>
            <Link className={styles.heroSecondary} to={links.tickets}>
              My tickets
            </Link>
          </div>
        </div>

        <form className={styles.heroSearch} onSubmit={handleArticleSearch} role="search">
          <label htmlFor="support-home-search">Search the knowledge base</label>
          <div className={styles.searchRow}>
            <input
              id="support-home-search"
              type="search"
              className="input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="e.g. reset my password"
              maxLength={120}
            />
            <button type="submit" className="btn-secondary">
              Search
            </button>
          </div>
          <span className={styles.searchHint}>Answers to common questions, available any time.</span>
        </form>
      </section>

      <section className={styles.section} aria-labelledby="support-summary-title">
        <div className={styles.sectionHead}>
          <h2 id="support-summary-title" className={styles.sectionTitle}>
            Your support at a glance
          </h2>
          <Link className={styles.sectionLink} to={links.tickets}>
            View all tickets
            <span aria-hidden="true">→</span>
          </Link>
        </div>
        <SupportMetrics
          items={metrics}
          loading={summaryQuery.loading}
          error={summaryQuery.error}
          onRetry={() => summaryQuery.reload()}
        />
      </section>

      <section className={styles.section} aria-labelledby="support-recent-title">
        <div className={styles.sectionHead}>
          <h2 id="support-recent-title" className={styles.sectionTitle}>
            Recent tickets
          </h2>
          <Link className={styles.sectionLink} to={links.tickets}>
            Open ticket list
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        {summaryQuery.loading ? (
          <p className="muted" role="status">
            Loading your recent tickets…
          </p>
        ) : recentTickets.length ? (
          <ul className={styles.recentList}>
            {recentTickets.map((ticket) => (
              <li key={ticket.id ?? ticketReference(ticket)}>
                <Link className={styles.recentRow} to={links.ticket(ticket.id)}>
                  <span className={styles.recentMain}>
                    <span className={styles.recentSubject}>{ticket.subject || 'Untitled ticket'}</span>
                    <span className={styles.recentMeta}>
                      <span>{ticketReference(ticket)}</span>
                      {ticketCategoryName(ticket) ? <span>{ticketCategoryName(ticket)}</span> : null}
                      <span>Updated {formatDateTime(ticket.updatedAt || ticket.lastActivityAt)}</span>
                    </span>
                  </span>
                  <span className={styles.recentBadges}>
                    <TicketPriorityBadge priority={ticket.priority} size="sm" />
                    <TicketStatusBadge status={ticket.status} size="sm" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="No support tickets yet"
            description="If something needs attention, create a ticket and the support team will pick it up."
            actionLabel="Create support ticket"
            actionHref={links.create}
          />
        )}
      </section>

      <section className={styles.section} aria-labelledby="support-categories-title">
        <div className={styles.sectionHead}>
          <h2 id="support-categories-title" className={styles.sectionTitle}>
            What do you need help with?
          </h2>
          <span className={styles.sectionHint}>Pick a category to start a ticket</span>
        </div>

        {categoriesQuery.loading ? (
          <p className="muted" role="status">
            Loading categories…
          </p>
        ) : categoriesQuery.error ? (
          <div className="error-banner" role="alert">
            <div className={styles.listToolbar}>
              <span>{categoriesQuery.error}</span>
              <button type="button" className="btn-secondary btn-small" onClick={() => categoriesQuery.reload()}>
                Retry
              </button>
            </div>
          </div>
        ) : categories.length ? (
          <div className={styles.tileGrid}>
            {categories.map((category) => (
              <Link
                key={category.id}
                className={styles.tile}
                to={links.createWithCategory(category.id)}
                title={category.description || category.name}
              >
                <span className={styles.tileIcon} aria-hidden="true">
                  {(category.name || '?').slice(0, 1).toUpperCase()}
                </span>
                <span className={styles.tileName}>{category.name}</span>
                {category.description ? <span className={styles.tileDesc}>{category.description}</span> : null}
              </Link>
            ))}
          </div>
        ) : (
          <p className="muted">Support categories are being set up. You can still create a general ticket.</p>
        )}
      </section>

      <section className={styles.section} aria-labelledby="support-faq-title">
        <div className={styles.sectionHead}>
          <h2 id="support-faq-title" className={styles.sectionTitle}>
            Common questions
          </h2>
          <Link className={styles.sectionLink} to={links.kb}>
            Browse all articles
            <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className={styles.faqGrid}>
          {FAQ_LINKS.map((item) => (
            <Link key={item.label} className={styles.faqLink} to={links.kbSearch(item.q)}>
              <span>{item.label}</span>
              <span className={styles.faqArrow} aria-hidden="true">
                →
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="support-articles-title">
        <div className={styles.sectionHead}>
          <h2 id="support-articles-title" className={styles.sectionTitle}>
            Helpful articles
          </h2>
          <Link className={styles.sectionLink} to={links.kb}>
            Knowledge base
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        {articlesQuery.loading ? (
          <p className="muted" role="status">
            Loading articles…
          </p>
        ) : articlesQuery.error ? (
          <p className="muted">
            Articles are unavailable right now.{' '}
            <button type="button" className={styles.sectionLink} onClick={() => articlesQuery.reload()}>
              Try again
            </button>
          </p>
        ) : articles.length ? (
          <div className={styles.articleGrid}>
            {articles.map((article) => (
              <Link key={article.id ?? article.slug} className={styles.articleCard} to={links.article(article.slug)}>
                {article.categoryName || article.category?.name ? (
                  <span className={styles.kbCategory}>{article.categoryName || article.category?.name}</span>
                ) : null}
                <span className={styles.articleTitle}>{article.title}</span>
                {article.summary ? <span className={styles.articleSummary}>{article.summary}</span> : null}
                <span className={styles.articleMeta}>Updated {formatDateTime(article.updatedAt)}</span>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No articles published yet"
            description="The knowledge base is empty for now. If you need help, raise a ticket and the support team will reply."
            actionLabel="Create support ticket"
            actionHref={links.create}
          />
        )}
      </section>
    </div>
  );
}
