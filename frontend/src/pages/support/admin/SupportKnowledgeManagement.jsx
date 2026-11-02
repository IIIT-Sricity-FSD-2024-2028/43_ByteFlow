import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient as api } from '../../../services/apiClient';
import useSupportQuery from '../components/useSupportQuery';
import EmptyState from '../components/EmptyState';
import SupportMetrics from '../components/SupportMetrics';
import { formatDate, formatDateTime, normalizeList } from '../components/formatters';
import AdminTabs from './AdminTabs';
import AdminBanner from './AdminBanner';
import AdminModal from './AdminModal';
import { errorMessage, formatNumber } from './adminHelpers';
import styles from './adminSupport.module.css';

const EMPTY_FORM = { title: '', summary: '', body: '', categoryId: '', isPublished: false };

/**
 * SupportKnowledgeManagement — /admin/support/kb/articles.
 *
 * The admin list endpoint returns every article (drafts included) and ignores
 * query parameters, so the search box and category filter narrow the already
 * loaded list; the caption says so. Publish/unpublish are real POSTs and the
 * list is re-read from the server afterwards.
 */
export default function SupportKnowledgeManagement() {
  const articlesQuery = useSupportQuery(() => api.getSupportKbArticles(), []);
  const categoriesQuery = useSupportQuery(() => api.getSupportCategoriesAdmin(), []);

  const [banner, setBanner] = useState(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyArticleId, setBusyArticleId] = useState(null);

  const articles = useMemo(() => {
    const rows = normalizeList(articlesQuery.data, ['articles', 'items']);
    return [...rows].sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
  }, [articlesQuery.data]);

  const categories = normalizeList(categoriesQuery.data, ['categories']);
  const categoryName = (id) => categories.find((category) => Number(category.id) === Number(id))?.name || null;

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return articles.filter((article) => {
      if (statusFilter === 'published' && !article.isPublished) return false;
      if (statusFilter === 'draft' && article.isPublished) return false;
      if (categoryFilter && Number(article.categoryId) !== Number(categoryFilter)) return false;
      if (!term) return true;
      return [article.title, article.summary, article.body, article.slug].some((value) =>
        String(value || '').toLowerCase().includes(term),
      );
    });
  }, [articles, search, categoryFilter, statusFilter]);

  const published = articles.filter((article) => article.isPublished).length;
  const firstLoad = articlesQuery.loading && !articlesQuery.data;
  const failed = Boolean(articlesQuery.error) && !articlesQuery.data;

  const metrics = [
    { key: 'total', label: 'Articles', value: formatNumber(articles.length) },
    { key: 'published', label: 'Published', value: formatNumber(published), tone: 'success' },
    { key: 'draft', label: 'Drafts', value: formatNumber(articles.length - published), tone: 'warning' },
  ];

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_FORM, categoryId: categories[0] ? String(categories[0].id) : '' });
    setFormError('');
    setFormOpen(true);
  }

  function openEdit(article) {
    setEditing(article);
    setForm({
      title: article.title || '',
      summary: article.summary || '',
      body: article.body || '',
      categoryId: article.categoryId ? String(article.categoryId) : '',
      isPublished: Boolean(article.isPublished),
    });
    setFormError('');
    setFormOpen(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    const title = form.title.trim();
    const body = form.body.trim();
    if (title.length < 2) {
      setFormError('Give the article a title of at least 2 characters.');
      return;
    }
    if (title.length > 200) {
      setFormError('The title must be 200 characters or fewer.');
      return;
    }
    if (!body) {
      setFormError('The article body cannot be empty.');
      return;
    }
    if (body.length > 20000) {
      setFormError('The article body must be 20,000 characters or fewer.');
      return;
    }

    setSaving(true);
    setFormError('');
    const payload = {
      title,
      summary: form.summary.trim(),
      body,
      ...(form.categoryId ? { categoryId: Number(form.categoryId) } : {}),
      isPublished: Boolean(form.isPublished),
    };
    try {
      if (editing) {
        await api.updateSupportKbArticle(editing.id, payload);
        setBanner({ tone: 'success', title: 'Article updated', text: `"${title}" was saved.` });
      } else {
        await api.createSupportKbArticle(payload);
        setBanner({
          tone: 'success',
          title: 'Article created',
          text: payload.isPublished ? `"${title}" is live in the knowledge base.` : `"${title}" was saved as a draft.`,
        });
      }
      setFormOpen(false);
      setEditing(null);
      await articlesQuery.reload({ silent: true });
    } catch (error) {
      setFormError(errorMessage(error, 'The article could not be saved.'));
    } finally {
      setSaving(false);
    }
  }

  async function togglePublished(article) {
    if (busyArticleId) return;
    setBusyArticleId(article.id);
    try {
      if (article.isPublished) {
        await api.unpublishSupportKbArticle(article.id);
        setBanner({
          tone: 'success',
          title: 'Article unpublished',
          text: `"${article.title}" is hidden from the customer knowledge base.`,
        });
      } else {
        await api.publishSupportKbArticle(article.id);
        setBanner({
          tone: 'success',
          title: 'Article published',
          text: `"${article.title}" is now visible to customers.`,
        });
      }
      await articlesQuery.reload({ silent: true });
    } catch (error) {
      setBanner({ tone: 'error', title: 'That change failed.', text: errorMessage(error) });
    } finally {
      setBusyArticleId(null);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <span className={styles.eyebrow}>Support management</span>
          <h1 className={styles.title}>Knowledge base</h1>
          <p className={styles.subtitle}>
            Self-service answers customers see on the Help &amp; Support pages. Drafts stay invisible until you publish
            them; the slug is generated from the title by the API.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className="btn-secondary btn-small"
            onClick={() => articlesQuery.reload()}
            disabled={articlesQuery.loading}
          >
            Refresh
          </button>
          <button type="button" className="btn-primary btn-small" onClick={openCreate}>
            New article
          </button>
        </div>
      </header>

      <AdminTabs />

      {banner ? (
        <AdminBanner tone={banner.tone} title={banner.title} onDismiss={() => setBanner(null)}>
          {banner.text}
        </AdminBanner>
      ) : null}

      <SupportMetrics items={metrics} loading={firstLoad} emptyMessage="No articles yet." />

      <section className={styles.card} aria-labelledby="kb-list-title">
        <div className={styles.cardHead}>
          <h2 id="kb-list-title" className={styles.cardTitle}>
            All articles
          </h2>
          <span className={styles.cardHint}>
            {visible.length} of {articles.length} shown
          </span>
        </div>

        <div className={styles.toolbar}>
          <div className={`${styles.toolbarField} ${styles.toolbarFieldGrow}`}>
            <label className={styles.label} htmlFor="kb-search">
              Search articles
            </label>
            <input
              id="kb-search"
              type="search"
              className={styles.input}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Title, summary or body text"
              maxLength={120}
            />
          </div>

          <div className={styles.toolbarField}>
            <label className={styles.label} htmlFor="kb-category">
              Category
            </label>
            <select
              id="kb-category"
              className={styles.select}
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.toolbarField}>
            <label className={styles.label} htmlFor="kb-status">
              Status
            </label>
            <select
              id="kb-status"
              className={styles.select}
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="published">Published</option>
              <option value="draft">Drafts</option>
            </select>
          </div>

          <span className={styles.toolbarSpacer} />
        </div>
        <p className={styles.hint}>
          The admin article endpoint returns the full list and ignores query filters, so search and category narrow the
          loaded list instantly — no extra request is made.
        </p>

        {failed ? (
          <EmptyState
            tone="error"
            title="Articles could not be loaded"
            description={articlesQuery.error}
            actionLabel="Retry"
            onAction={() => articlesQuery.reload()}
          />
        ) : firstLoad ? (
          <div className={styles.state} role="status" aria-live="polite">
            <span className={styles.spinner} aria-hidden="true" />
            Loading articles…
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            title={articles.length ? 'No article matches these filters' : 'No articles yet'}
            description={
              articles.length
                ? 'Clear the search or pick another category to see the rest of the knowledge base.'
                : 'Write the first article so customers can solve common problems without raising a ticket.'
            }
            actionLabel={articles.length ? undefined : 'Write the first article'}
            onAction={articles.length ? undefined : openCreate}
          />
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption className={styles.srOnly}>Knowledge base articles</caption>
              <thead>
                <tr>
                  <th scope="col">Article</th>
                  <th scope="col">Category</th>
                  <th scope="col">Status</th>
                  <th scope="col">Updated</th>
                  <th scope="col" className={styles.thRight}>
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((article) => (
                  <tr key={article.id}>
                    <td>
                      <div className={styles.cellStack}>
                        <span className={styles.cellStrong}>{article.title}</span>
                        <span className={styles.cellMuted}>/kb/{article.slug}</span>
                        {article.summary ? <span className={styles.cellMuted}>{article.summary}</span> : null}
                      </div>
                    </td>
                    <td className={styles.cellMuted}>{categoryName(article.categoryId) || 'Uncategorised'}</td>
                    <td>
                      <span
                        className={`${styles.pill} ${article.isPublished ? styles.pillActive : styles.pillDraft}`}
                      >
                        {article.isPublished ? 'Published' : 'Draft'}
                      </span>
                      {article.isPublished && article.publishedAt ? (
                        <div className={styles.cellMuted}>{formatDate(article.publishedAt)}</div>
                      ) : null}
                    </td>
                    <td className={styles.cellMuted}>{formatDateTime(article.updatedAt)}</td>
                    <td>
                      <div className={styles.rowActions}>
                        <button type="button" className="btn-secondary btn-small" onClick={() => openEdit(article)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className={`${article.isPublished ? 'btn-danger' : 'btn-primary'} btn-small`}
                          onClick={() => togglePublished(article)}
                          disabled={busyArticleId === article.id}
                        >
                          {busyArticleId === article.id
                            ? 'Saving…'
                            : article.isPublished
                              ? 'Unpublish'
                              : 'Publish'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AdminModal
        open={formOpen}
        title={editing ? `Edit "${editing.title}"` : 'New knowledge base article'}
        description={
          editing
            ? `Slug: /kb/${editing.slug} — generated by the API from the title and kept stable.`
            : 'The slug is generated from the title. Publish it now or keep it as a draft.'
        }
        size="lg"
        busy={saving}
        onClose={() => setFormOpen(false)}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" form="kb-form" className="btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save article' : 'Create article'}
            </button>
          </>
        }
      >
        <form id="kb-form" className={styles.formGrid} onSubmit={handleSubmit} noValidate>
          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label className={styles.label} htmlFor="kb-title">
              Title
              <span className={styles.required} aria-hidden="true">
                *
              </span>
            </label>
            <input
              id="kb-title"
              className={styles.input}
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              maxLength={200}
              required
              aria-required="true"
              autoFocus
              disabled={saving}
            />
          </div>

          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label className={styles.label} htmlFor="kb-summary">
              Summary
            </label>
            <input
              id="kb-summary"
              className={styles.input}
              value={form.summary}
              onChange={(event) => setForm((current) => ({ ...current, summary: event.target.value }))}
              maxLength={1000}
              disabled={saving}
              placeholder="One sentence shown in search results."
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="kb-form-category">
              Category
            </label>
            <select
              id="kb-form-category"
              className={styles.select}
              value={form.categoryId}
              onChange={(event) => setForm((current) => ({ ...current, categoryId: event.target.value }))}
              disabled={saving}
            >
              <option value="">Uncategorised</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                  {category.isActive === false ? ' (inactive)' : ''}
                </option>
              ))}
            </select>
            <span className={styles.hint}>
              Categories are managed on the{' '}
              <Link className={styles.refLink} to="/admin/support/categories">
                categories page
              </Link>
              .
            </span>
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Visibility</span>
            <label className={styles.checkRow} htmlFor="kb-published">
              <input
                id="kb-published"
                type="checkbox"
                checked={Boolean(form.isPublished)}
                onChange={(event) => setForm((current) => ({ ...current, isPublished: event.target.checked }))}
                disabled={saving}
              />
              Published — visible to customers
            </label>
            <span className={styles.hint}>Drafts are only visible in this console.</span>
          </div>

          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label className={styles.label} htmlFor="kb-body">
              Body
              <span className={styles.required} aria-hidden="true">
                *
              </span>
            </label>
            <textarea
              id="kb-body"
              className={`${styles.textarea} ${styles.textareaTall}`}
              value={form.body}
              onChange={(event) => setForm((current) => ({ ...current, body: event.target.value }))}
              rows={12}
              required
              aria-required="true"
              maxLength={20000}
              disabled={saving}
              placeholder={'Step-by-step answer.\n\n1. Open the dashboard.\n2. …'}
            />
            <span className={styles.hint}>
              {form.body.length}/20000 characters · plain text, line breaks are preserved.
            </span>
          </div>

          {formError ? (
            <p className={`${styles.fieldError} ${styles.fieldFull}`} role="alert">
              {formError}
            </p>
          ) : null}
        </form>
      </AdminModal>
    </div>
  );
}
