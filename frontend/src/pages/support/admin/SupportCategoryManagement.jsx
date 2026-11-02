import { useMemo, useState } from 'react';
import { apiClient as api } from '../../../services/apiClient';
import useSupportQuery from '../components/useSupportQuery';
import EmptyState from '../components/EmptyState';
import SupportMetrics from '../components/SupportMetrics';
import { formatDate, normalizeList } from '../components/formatters';
import AdminTabs from './AdminTabs';
import AdminBanner from './AdminBanner';
import AdminModal from './AdminModal';
import { errorMessage, formatNumber } from './adminHelpers';
import styles from './adminSupport.module.css';

const EMPTY_FORM = { name: '', description: '', isActive: true, displayOrder: '' };

/**
 * SupportCategoryManagement — GET/POST /admin/support/categories and
 * PATCH /admin/support/categories/:id.
 *
 * Deactivating a category only removes it from the customer ticket form
 * (`GET /support/categories` returns active rows). Tickets already filed keep
 * their category_id, so historical reporting is preserved — the confirmation
 * copy says exactly that.
 */
export default function SupportCategoryManagement() {
  const categoriesQuery = useSupportQuery(() => api.getSupportCategoriesAdmin(), []);
  const [banner, setBanner] = useState(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmTarget, setConfirmTarget] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const categories = useMemo(() => {
    const rows = normalizeList(categoriesQuery.data, ['categories']);
    return [...rows].sort((a, b) => {
      const orderDiff = (Number(a.displayOrder) || 0) - (Number(b.displayOrder) || 0);
      if (orderDiff !== 0) return orderDiff;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
  }, [categoriesQuery.data]);

  const activeCount = categories.filter((category) => category.isActive !== false).length;
  const firstLoad = categoriesQuery.loading && !categoriesQuery.data;
  const failed = Boolean(categoriesQuery.error) && !categoriesQuery.data;

  const metrics = [
    { key: 'total', label: 'Categories', value: formatNumber(categories.length) },
    { key: 'active', label: 'Active', value: formatNumber(activeCount), tone: 'success' },
    { key: 'inactive', label: 'Inactive', value: formatNumber(categories.length - activeCount), tone: 'warning' },
  ];

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_FORM, displayOrder: String(nextDisplayOrder(categories)) });
    setFormError('');
    setFormOpen(true);
  }

  function openEdit(category) {
    setEditing(category);
    setForm({
      name: category.name || '',
      description: category.description || '',
      isActive: category.isActive !== false,
      displayOrder: String(category.displayOrder ?? 0),
    });
    setFormError('');
    setFormOpen(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    const name = form.name.trim();
    if (name.length < 2) {
      setFormError('Enter a category name of at least 2 characters.');
      return;
    }
    if (form.displayOrder !== '' && !Number.isInteger(Number(form.displayOrder))) {
      setFormError('Display order must be a whole number.');
      return;
    }
    setSaving(true);
    setFormError('');
    const payload = {
      name,
      description: form.description.trim(),
      isActive: Boolean(form.isActive),
      ...(form.displayOrder !== '' ? { displayOrder: Number(form.displayOrder) } : {}),
    };
    try {
      if (editing) {
        await api.updateSupportCategory(editing.id, payload);
        setBanner({ tone: 'success', title: 'Category updated', text: `"${name}" was saved.` });
      } else {
        await api.createSupportCategory(payload);
        setBanner({ tone: 'success', title: 'Category created', text: `"${name}" is now available on the ticket form.` });
      }
      setFormOpen(false);
      setEditing(null);
      await categoriesQuery.reload({ silent: true });
    } catch (error) {
      setFormError(errorMessage(error, 'The category could not be saved.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle() {
    if (!confirmTarget || confirmBusy) return;
    const nextActive = confirmTarget.isActive === false;
    setConfirmBusy(true);
    try {
      await api.updateSupportCategory(confirmTarget.id, { isActive: nextActive });
      setBanner({
        tone: 'success',
        title: nextActive ? 'Category activated' : 'Category deactivated',
        text: nextActive
          ? `"${confirmTarget.name}" is selectable again on new tickets.`
          : `"${confirmTarget.name}" is hidden from new tickets. Existing tickets keep it.`,
      });
      setConfirmTarget(null);
      await categoriesQuery.reload({ silent: true });
    } catch (error) {
      setConfirmTarget(null);
      setBanner({ tone: 'error', title: 'The category could not be changed.', text: errorMessage(error) });
    } finally {
      setConfirmBusy(false);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <span className={styles.eyebrow}>Support management</span>
          <h1 className={styles.title}>Ticket categories</h1>
          <p className={styles.subtitle}>
            The categories customers pick from when raising a ticket. Deactivating one hides it from the ticket form
            but never rewrites history — earlier tickets keep the category they were filed under.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className="btn-secondary btn-small"
            onClick={() => categoriesQuery.reload()}
            disabled={categoriesQuery.loading}
          >
            Refresh
          </button>
          <button type="button" className="btn-primary btn-small" onClick={openCreate}>
            New category
          </button>
        </div>
      </header>

      <AdminTabs />

      {banner ? (
        <AdminBanner tone={banner.tone} title={banner.title} onDismiss={() => setBanner(null)}>
          {banner.text}
        </AdminBanner>
      ) : null}

      <SupportMetrics items={metrics} loading={firstLoad} emptyMessage="No categories yet." />

      <section className={styles.card} aria-labelledby="category-list-title">
        <div className={styles.cardHead}>
          <h2 id="category-list-title" className={styles.cardTitle}>
            All categories
          </h2>
          <span className={styles.cardHint}>Ordered by display order</span>
        </div>

        {failed ? (
          <EmptyState
            tone="error"
            title="Categories could not be loaded"
            description={categoriesQuery.error}
            actionLabel="Retry"
            onAction={() => categoriesQuery.reload()}
          />
        ) : firstLoad ? (
          <div className={styles.state} role="status" aria-live="polite">
            <span className={styles.spinner} aria-hidden="true" />
            Loading categories…
          </div>
        ) : categories.length === 0 ? (
          <EmptyState
            title="No categories yet"
            description="Customers cannot raise a ticket until at least one active category exists."
            actionLabel="Create the first category"
            onAction={openCreate}
          />
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption className={styles.srOnly}>Support ticket categories</caption>
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col">Category</th>
                  <th scope="col">Description</th>
                  <th scope="col">Status</th>
                  <th scope="col">Updated</th>
                  <th scope="col" className={styles.thRight}>
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {categories.map((category) => {
                  const active = category.isActive !== false;
                  return (
                    <tr key={category.id}>
                      <td className={styles.tableNumeric}>{Number(category.displayOrder) || 0}</td>
                      <td>
                        <div className={styles.cellStack}>
                          <span className={styles.cellStrong}>{category.name}</span>
                          <span className={styles.cellMuted}>#{category.id}</span>
                        </div>
                      </td>
                      <td className={styles.cellMuted}>{category.description || '—'}</td>
                      <td>
                        <span className={`${styles.pill} ${active ? styles.pillActive : styles.pillNeutral}`}>
                          {active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className={styles.cellMuted}>{formatDate(category.updatedAt || category.createdAt)}</td>
                      <td>
                        <div className={styles.rowActions}>
                          <button type="button" className="btn-secondary btn-small" onClick={() => openEdit(category)}>
                            Edit
                          </button>
                          <button
                            type="button"
                            className={`${active ? 'btn-danger' : 'btn-primary'} btn-small`}
                            onClick={() => setConfirmTarget(category)}
                          >
                            {active ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AdminModal
        open={formOpen}
        title={editing ? `Edit "${editing.name}"` : 'New category'}
        description="Names must be unique. Display order controls where the category appears in the customer ticket form."
        size="md"
        busy={saving}
        onClose={() => setFormOpen(false)}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" form="category-form" className="btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save category' : 'Create category'}
            </button>
          </>
        }
      >
        <form id="category-form" className={styles.formGrid} onSubmit={handleSubmit} noValidate>
          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label className={styles.label} htmlFor="category-name">
              Name
              <span className={styles.required} aria-hidden="true">
                *
              </span>
            </label>
            <input
              id="category-name"
              className={styles.input}
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              maxLength={120}
              required
              aria-required="true"
              autoFocus
              disabled={saving}
            />
          </div>

          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label className={styles.label} htmlFor="category-description">
              Description
            </label>
            <textarea
              id="category-description"
              className={styles.textarea}
              value={form.description}
              onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
              maxLength={1000}
              rows={3}
              disabled={saving}
              placeholder="Shown to customers under the category name."
            />
            <span className={styles.hint}>{form.description.length}/1000 characters</span>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="category-order">
              Display order
            </label>
            <input
              id="category-order"
              type="number"
              className={styles.input}
              value={form.displayOrder}
              onChange={(event) => setForm((current) => ({ ...current, displayOrder: event.target.value }))}
              min={0}
              step={1}
              disabled={saving}
            />
            <span className={styles.hint}>Lower numbers appear first.</span>
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Availability</span>
            <label className={styles.checkRow} htmlFor="category-active">
              <input
                id="category-active"
                type="checkbox"
                checked={Boolean(form.isActive)}
                onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))}
                disabled={saving}
              />
              Active — customers can pick this category
            </label>
          </div>

          {formError ? (
            <p className={`${styles.fieldError} ${styles.fieldFull}`} role="alert">
              {formError}
            </p>
          ) : null}
        </form>
      </AdminModal>

      <AdminModal
        open={Boolean(confirmTarget)}
        title={
          confirmTarget?.isActive === false
            ? `Activate "${confirmTarget?.name}"?`
            : `Deactivate "${confirmTarget?.name}"?`
        }
        description={
          confirmTarget?.isActive === false
            ? 'The category becomes selectable on the customer ticket form again.'
            : 'Customers can no longer choose it for new tickets. Tickets already filed keep this category, so historical reports and filters are unaffected.'
        }
        size="sm"
        busy={confirmBusy}
        onClose={() => setConfirmTarget(null)}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setConfirmTarget(null)} disabled={confirmBusy}>
              Cancel
            </button>
            <button
              type="button"
              className={confirmTarget?.isActive === false ? 'btn-primary' : 'btn-danger'}
              onClick={handleToggle}
              disabled={confirmBusy}
            >
              {confirmBusy
                ? 'Saving…'
                : confirmTarget?.isActive === false
                  ? 'Activate category'
                  : 'Deactivate category'}
            </button>
          </>
        }
      >
        {confirmTarget ? (
          <p className={styles.cardHint}>
            {confirmTarget.description || 'This category has no description.'}
          </p>
        ) : null}
      </AdminModal>
    </div>
  );
}

function nextDisplayOrder(categories) {
  return (
    categories.reduce((max, category) => Math.max(max, Number(category.displayOrder) || 0), 0) + 1
  );
}
