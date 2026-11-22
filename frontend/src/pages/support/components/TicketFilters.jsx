import { useEffect, useId, useState } from 'react';
import { STATUS_OPTIONS, SORT_OPTIONS, PRIORITY_OPTIONS, normalizeList } from './formatters';
import { historyLimits } from '../../../utils/dateLimits';
import styles from './TicketFilters.module.css';

const EMPTY = { q: '', status: '', categoryId: '', priority: '', from: '', to: '', sort: '' };

/**
 * TicketFilters — the shared filter bar for every ticket queue.
 *
 * Props:
 *  - value: { q, status, categoryId, priority, from, to, sort, page?, limit? }
 *  - onChange(next): called with the complete next filter object. Every filter
 *    change resets `page` to 1, so the caller can pass the object straight to
 *    the API. Search applies on submit (Enter or the Search button).
 *  - categories: [{ id, name }]
 *  - onReset(): clears the filters (the caller also resets the page)
 *  - busy: disables the controls while a request is in flight
 *  - show: { search, status, category, priority, dateRange, sort } — default all true
 *  - statusOptions / priorityOptions / sortOptions: override the option lists
 *  - searchLabel, searchPlaceholder
 *
 * There is no client-side filtering: the parent re-fetches on every change.
 */
export default function TicketFilters({
  value = EMPTY,
  onChange,
  categories = [],
  onReset,
  busy = false,
  show = {},
  statusOptions = STATUS_OPTIONS,
  priorityOptions = PRIORITY_OPTIONS,
  sortOptions = SORT_OPTIONS,
  searchLabel = 'Search tickets',
  searchPlaceholder = 'Search by reference, subject or description…',
}) {
  const visible = {
    search: true,
    status: true,
    category: true,
    priority: true,
    dateRange: true,
    sort: true,
    ...show,
  };
  const [search, setSearch] = useState(value.q || '');
  const [rangeError, setRangeError] = useState('');
  const searchId = useId();
  const rangeErrorId = useId();
  // Accept either a plain array or the API's wrapper object ({ items: [...] }).
  const categoryList = Array.isArray(categories) ? categories : normalizeList(categories);

  // Keep the input in sync when a Reset (or a URL navigation) changes the value.
  useEffect(() => {
    setSearch(value.q || '');
  }, [value.q]);

  function emit(patch) {
    onChange?.({ ...value, ...patch, page: 1 });
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    if (busy) return;
    emit({ q: search.trim() });
  }

  function handleDateChange(field, nextValue) {
    const next = { ...value, [field]: nextValue };
    if (next.from && next.to && next.from > next.to) {
      setRangeError('The "From" date must be on or before the "To" date.');
      return;
    }
    setRangeError('');
    emit({ [field]: nextValue });
  }

  function handleReset() {
    setRangeError('');
    setSearch('');
    if (onReset) onReset();
    else onChange?.({ ...EMPTY, page: 1 });
  }

  return (
    <form className={styles.form} onSubmit={handleSearchSubmit} role="search" aria-label="Filter tickets">
      {visible.search ? (
        <div className={`${styles.field} ${styles.searchField}`}>
          <label htmlFor={searchId} className={styles.label}>
            {searchLabel}
          </label>
          <div className={styles.searchRow}>
            <input
              id={searchId}
              type="search"
              className={`input ${styles.control}`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={searchPlaceholder}
              maxLength={120}
              disabled={busy}
            />
            <button type="submit" className="btn-primary btn-small" disabled={busy}>
              Search
            </button>
          </div>
        </div>
      ) : null}

      {visible.status ? (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="support-filter-status">
            Status
          </label>
          <select
            id="support-filter-status"
            className={`input ${styles.control}`}
            value={value.status || ''}
            onChange={(event) => emit({ status: event.target.value })}
            disabled={busy}
          >
            <option value="">All statuses</option>
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {visible.category ? (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="support-filter-category">
            Category
          </label>
          <select
            id="support-filter-category"
            className={`input ${styles.control}`}
            value={value.categoryId ?? ''}
            onChange={(event) => emit({ categoryId: event.target.value })}
            disabled={busy}
          >
            <option value="">All categories</option>
            {categoryList.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {visible.priority ? (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="support-filter-priority">
            Priority
          </label>
          <select
            id="support-filter-priority"
            className={`input ${styles.control}`}
            value={value.priority || ''}
            onChange={(event) => emit({ priority: event.target.value })}
            disabled={busy}
          >
            <option value="">All priorities</option>
            {priorityOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {visible.dateRange ? (
        <fieldset className={`${styles.field} ${styles.dateField}`}>
          <legend className={styles.label}>Created between</legend>
          <div className={styles.dateRow}>
            <label className={styles.srOnly} htmlFor="support-filter-from">
              From date
            </label>
            <input
              id="support-filter-from"
              type="date"
              className={`input ${styles.control}`}
              {...historyLimits(value.from, value.to).from}
              value={value.from || ''}
              onChange={(event) => handleDateChange('from', event.target.value)}
              disabled={busy}
              aria-invalid={Boolean(rangeError)}
              aria-describedby={rangeError ? rangeErrorId : undefined}
            />
            <span className={styles.dateSeparator} aria-hidden="true">
              →
            </span>
            <label className={styles.srOnly} htmlFor="support-filter-to">
              To date
            </label>
            <input
              id="support-filter-to"
              type="date"
              className={`input ${styles.control}`}
              {...historyLimits(value.from, value.to).to}
              value={value.to || ''}
              onChange={(event) => handleDateChange('to', event.target.value)}
              disabled={busy}
              aria-invalid={Boolean(rangeError)}
              aria-describedby={rangeError ? rangeErrorId : undefined}
            />
          </div>
        </fieldset>
      ) : null}

      {visible.sort ? (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="support-filter-sort">
            Sort by
          </label>
          <select
            id="support-filter-sort"
            className={`input ${styles.control}`}
            value={value.sort || ''}
            onChange={(event) => emit({ sort: event.target.value })}
            disabled={busy}
          >
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className={styles.actions}>
        <button type="button" className="btn-secondary btn-small" onClick={handleReset} disabled={busy}>
          Reset filters
        </button>
      </div>

      {rangeError ? (
        <p id={rangeErrorId} className={styles.rangeError} role="alert">
          {rangeError}
        </p>
      ) : null}
    </form>
  );
}
