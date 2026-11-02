import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiClient as api } from '../../../services/apiClient';
import useSupportQuery from '../components/useSupportQuery';
import EmptyState from '../components/EmptyState';
import { formatDateTime, normalizeList } from '../components/formatters';
import { supportLinks } from './links';
import styles from './support.module.css';

/**
 * KnowledgeBase — GET /support/kb?q=&categoryId=. Search and category filter
 * live in the URL and every change hits the API; published articles only.
 */
export default function KnowledgeBase({ roleBase = '/farmer' }) {
  const links = supportLinks(roleBase);
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const categoryId = searchParams.get('categoryId') || '';
  const [search, setSearch] = useState(q);

  const searchKey = searchParams.toString();
  const articlesQuery = useSupportQuery(() => api.getSupportKb({ q, categoryId }), [searchKey]);
  const categoriesQuery = useSupportQuery(() => api.supportCategories(), []);

  const articles = normalizeList(articlesQuery.data, ['articles', 'items']);
  const categories = normalizeList(categoriesQuery.data);
  const categoryName = categories.find((category) => String(category.id) === String(categoryId))?.name;
  const hasFilters = Boolean(q || categoryId);

  useEffect(() => {
    setSearch(q);
  }, [q]);

  function apply(next) {
    const params = new URLSearchParams();
    Object.entries(next).forEach(([key, value]) => {
      if (value) params.set(key, String(value));
    });
    setSearchParams(params, { replace: false });
  }

  function handleSubmit(event) {
    event.preventDefault();
    apply({ q: search.trim(), categoryId });
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.headerText}>
          <Link className={styles.backLink} to={links.home}>
            <span aria-hidden="true">←</span> Help &amp; Support
          </Link>
          <p className={styles.eyebrow}>Knowledge base</p>
          <h1 className={styles.title}>Help articles</h1>
          <p className={styles.subtitle}>
            Step-by-step answers to common questions. If nothing here fits, create a support ticket and the team will
            help directly.
          </p>
        </div>
        <div className={styles.headerActions}>
          <Link className="btn-primary" to={links.create}>
            Create support ticket
          </Link>
        </div>
      </div>

      <form className={styles.kbToolbar} onSubmit={handleSubmit} role="search" aria-label="Search help articles">
        <div className={`${styles.kbToolbarField} ${styles.kbToolbarSearch}`}>
          <label className={styles.kbToolbarLabel} htmlFor="kb-search">
            Search articles
          </label>
          <input
            id="kb-search"
            type="search"
            className="input"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="e.g. reset password, attendance, wages"
            maxLength={120}
          />
        </div>
        <div className={`${styles.kbToolbarField} ${styles.kbToolbarSelect}`}>
          <label className={styles.kbToolbarLabel} htmlFor="kb-category">
            Category
          </label>
          <select
            id="kb-category"
            className="input"
            value={categoryId}
            onChange={(event) => apply({ q: search.trim(), categoryId: event.target.value })}
            disabled={categoriesQuery.loading}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.actionRow}>
          <button type="submit" className="btn-primary">
            Search
          </button>
          {hasFilters ? (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setSearch('');
                setSearchParams({}, { replace: false });
              }}
            >
              Clear
            </button>
          ) : null}
        </div>
      </form>

      <div className={styles.listPanel}>
        <div className={styles.listToolbar}>
          <span className={styles.listCount} role="status" aria-live="polite">
            {articlesQuery.loading
              ? 'Loading articles…'
              : `${articles.length} article${articles.length === 1 ? '' : 's'}${
                  hasFilters ? ` matching ${q ? `“${q}”` : categoryName || 'your filters'}` : ''
                }`}
          </span>
          <Link className={styles.sectionLink} to={links.tickets}>
            My tickets <span aria-hidden="true">→</span>
          </Link>
        </div>

        {articlesQuery.error ? (
          <div className="error-banner" role="alert">
            <div className={styles.listToolbar}>
              <span>{articlesQuery.error}</span>
              <button type="button" className="btn-secondary btn-small" onClick={() => articlesQuery.reload()}>
                Retry
              </button>
            </div>
          </div>
        ) : articlesQuery.loading ? (
          <div className={styles.articleGrid} aria-hidden="true">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className={styles.articleCard}>
                <span className={styles.kbCategory}>Loading</span>
                <span className={styles.articleTitle}>Loading article…</span>
                <span className={styles.articleSummary}>Please wait while we fetch the latest articles.</span>
              </div>
            ))}
          </div>
        ) : articles.length ? (
          <div className={styles.articleGrid}>
            {articles.map((article) => (
              <Link key={article.id ?? article.slug} className={styles.articleCard} to={links.article(article.slug)}>
                {article.categoryName || article.category?.name ? (
                  <span className={styles.kbCategory}>{article.categoryName || article.category?.name}</span>
                ) : null}
                <span className={styles.articleTitle}>{article.title}</span>
                {article.summary ? <span className={styles.articleSummary}>{article.summary}</span> : null}
                <span className={styles.articleMeta}>
                  Updated {formatDateTime(article.updatedAt || article.publishedAt)}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            title={hasFilters ? 'No articles match your search' : 'No articles published yet'}
            description={
              hasFilters
                ? 'Try a different phrase, or clear the category filter. If you still cannot find an answer, raise a ticket.'
                : 'The knowledge base is empty for now. Raise a ticket and the support team will reply.'
            }
            actionLabel={hasFilters ? 'Clear search' : 'Create support ticket'}
            onAction={hasFilters ? () => setSearchParams({}, { replace: false }) : undefined}
            actionHref={hasFilters ? undefined : links.create}
          />
        )}
      </div>
    </div>
  );
}
