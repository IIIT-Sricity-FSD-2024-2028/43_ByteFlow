import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient as api } from '../../../services/apiClient';
import AgentNav from './AgentNav';
import EmptyState from '../components/EmptyState';
import { formatDate, normalizeList } from '../components/formatters';
import styles from './agent.module.css';
import page from './AgentKnowledgeBase.module.css';

/**
 * AgentKnowledgeBase — published articles for agents.
 *
 * GET /support/kb?q=&categoryId=   (the only KB read route in the contract)
 * GET /support/categories          (category labels for the filter)
 *
 * Important: the backend mounts both routes on the customer controller with
 * `@Roles(Farmer, Worker, Supervisor)`, so a CustomerCareAgent (and even a
 * Superuser) receives 403. The page shows that server response verbatim instead
 * of pretending the knowledge base is empty, and re-checks on demand.
 */
export default function AgentKnowledgeBase() {
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState({ loading: true, error: null, data: null });
  const [categories, setCategories] = useState([]);

  const load = useCallback(() => {
    let cancelled = false;
    setState((current) => ({ ...current, loading: true, error: null }));
    api
      .getSupportKb({ q: query, categoryId })
      .then((data) => {
        if (cancelled) return;
        setState({ loading: false, error: null, data });
      })
      .catch((error) => {
        if (cancelled) return;
        setState({ loading: false, error, data: null });
      });
    return () => {
      cancelled = true;
    };
  }, [query, categoryId]);

  useEffect(() => load(), [load, reloadKey]);

  useEffect(() => {
    let cancelled = false;
    api
      .supportCategories()
      .then((data) => {
        if (!cancelled) setCategories(normalizeList(data));
      })
      .catch(() => {
        // Categories are customer-only too; the KB page simply hides the filter.
        if (!cancelled) setCategories([]);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const articles = useMemo(() => normalizeList(state.data), [state.data]);
  const categoryNames = useMemo(
    () => new Map(categories.map((category) => [Number(category.id), category.name])),
    [categories],
  );
  const restricted = state.error?.status === 403;
  const errorMessage =
    typeof state.error?.message === 'string' ? state.error.message : state.error ? String(state.error) : '';

  function handleSearch(event) {
    event.preventDefault();
    setQuery(searchInput.trim());
  }

  function handleReset() {
    setSearchInput('');
    setQuery('');
    setCategoryId('');
  }

  return (
    <div className={styles.page} data-testid="agent-kb">
      <div>
        <AgentNav />
      </div>

      <header className={styles.header}>
        <div className={styles.headerText}>
          <p className={styles.eyebrow}>Reference</p>
          <h1 className={styles.title}>Knowledge base</h1>
          <p className={styles.subtitle}>
            Published help articles you can quote back to a customer. Search by keyword or filter by
            category; only published articles are listed.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button type="button" className="btn-secondary btn-small" onClick={() => setReloadKey((key) => key + 1)}>
            Refresh
          </button>
          <Link className="btn-secondary btn-small" to="/care/tickets">
            My tickets
          </Link>
        </div>
      </header>

      {restricted ? (
        <section className={styles.panel} aria-labelledby="kb-restricted-title" data-testid="kb-restricted">
          <h2 id="kb-restricted-title" className={styles.panelTitle}>
            The knowledge base is not exposed to the agent role
          </h2>
          <p className={styles.panelHint}>
            The browser called the contract&apos;s KB endpoint and the server refused it. This is a backend
            permission rule, not an empty knowledge base — nothing is being hidden by the UI.
          </p>
          <dl className={page.diagnostic}>
            <div>
              <dt>Request</dt>
              <dd>
                <code>GET /api/support/kb</code>
              </dd>
            </div>
            <div>
              <dt>Server response</dt>
              <dd>
                <code>403 · {errorMessage || 'Access denied'}</code>
              </dd>
            </div>
            <div>
              <dt>Allowed roles on that route</dt>
              <dd>
                <code>Farmer, Worker, Supervisor</code> — the contract lists no agent KB endpoint, so the
                agent sidebar cannot read it until the backend adds one.
              </dd>
            </div>
          </dl>
          <div className={styles.actionRow}>
            <button
              type="button"
              className="btn-primary btn-small"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Check again
            </button>
            <Link className="btn-secondary btn-small" to="/care/dashboard">
              Back to dashboard
            </Link>
          </div>
        </section>
      ) : (
        <>
          <section className={styles.panel} aria-label="Search the knowledge base">
            <form className={page.searchForm} onSubmit={handleSearch} role="search">
              <div className={page.searchField}>
                <label className={page.searchLabel} htmlFor="agent-kb-search">
                  Search articles
                </label>
                <div className={page.searchRow}>
                  <input
                    id="agent-kb-search"
                    type="search"
                    className="input"
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                    placeholder="Password reset, verification, wages…"
                    maxLength={120}
                    disabled={state.loading}
                  />
                  <button type="submit" className="btn-primary btn-small" disabled={state.loading}>
                    Search
                  </button>
                </div>
              </div>

              {categories.length ? (
                <div className={page.categoryField}>
                  <label className={page.searchLabel} htmlFor="agent-kb-category">
                    Category
                  </label>
                  <select
                    id="agent-kb-category"
                    className="input"
                    value={categoryId}
                    onChange={(event) => setCategoryId(event.target.value)}
                    disabled={state.loading}
                  >
                    <option value="">All categories</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div className={page.searchActions}>
                <button
                  type="button"
                  className="btn-secondary btn-small"
                  onClick={handleReset}
                  disabled={state.loading || (!query && !categoryId && !searchInput)}
                >
                  Clear
                </button>
              </div>
            </form>
          </section>

          <div className={styles.toolbar}>
            <span className={styles.listCount} role="status" aria-live="polite">
              {state.loading
                ? 'Loading articles…'
                : `${articles.length} published article${articles.length === 1 ? '' : 's'}${
                    query ? ` for “${query}”` : ''
                  }`}
            </span>
          </div>

          {state.error ? (
            <div className="error-banner" role="alert">
              <div className={page.errorRow}>
                <span>{errorMessage || 'The knowledge base could not be loaded.'}</span>
                <button type="button" className="btn-secondary btn-small" onClick={() => setReloadKey((key) => key + 1)}>
                  Retry
                </button>
              </div>
            </div>
          ) : state.loading ? (
            <div className={styles.skeletonBlock} aria-hidden="true">
              <div className={styles.skeletonLine} style={{ width: '70%' }} />
              <div className={styles.skeletonLine} style={{ width: '90%' }} />
              <div className={styles.skeletonLine} style={{ width: '60%' }} />
            </div>
          ) : articles.length ? (
            <ul className={page.articleList} aria-label="Published knowledge base articles">
              {articles.map((article) => {
                const name = categoryNames.get(Number(article.categoryId));
                return (
                  <li key={article.id || article.slug} className={page.articleCard}>
                    <div className={page.articleHead}>
                      <h2 className={page.articleTitle}>{article.title}</h2>
                      <span className={styles.chip}>{name || (article.categoryId ? `Category #${article.categoryId}` : 'Uncategorised')}</span>
                    </div>
                    {article.summary ? <p className={page.articleSummary}>{article.summary}</p> : null}
                    <p className={page.articleMeta}>
                      Published {formatDate(article.publishedAt || article.createdAt)}
                      {article.updatedAt ? ` · updated ${formatDate(article.updatedAt)}` : ''}
                    </p>
                    {article.body ? (
                      <details className={page.articleDetails}>
                        <summary className={page.articleSummaryToggle}>Read the article</summary>
                        <div className={page.articleBody}>{article.body}</div>
                      </details>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              title={query || categoryId ? 'No articles match that search' : 'No published articles yet'}
              description={
                query || categoryId
                  ? 'Try a shorter keyword or clear the category filter. Only published articles are searchable.'
                  : 'Once an administrator publishes a knowledge base article it will appear here.'
              }
              actionLabel={query || categoryId ? 'Clear filters' : undefined}
              onAction={query || categoryId ? handleReset : undefined}
            />
          )}
        </>
      )}
    </div>
  );
}
