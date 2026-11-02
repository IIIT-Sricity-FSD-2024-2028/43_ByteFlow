import styles from './Pagination.module.css';

/**
 * Pagination — server-side pagination controls.
 * Props:
 *  - page: current 1-based page
 *  - totalPages: last page (>= 1)
 *  - total, limit: optional; when both are supplied a "Showing x–y of n" summary renders
 *  - onPageChange(nextPage): called with the requested page
 *  - disabled: disables every control (e.g. while a request is in flight)
 *
 * The component never paginates data itself; the caller re-fetches from the API.
 */
export default function Pagination({ page = 1, totalPages = 1, total, limit, onPageChange, disabled = false }) {
  const current = Math.min(Math.max(1, Number(page) || 1), Math.max(1, Number(totalPages) || 1));
  const last = Math.max(1, Number(totalPages) || 1);
  if (last <= 1 && !(Number(total) > 0)) return null;

  const items = buildPages(current, last);
  const hasRange = Number.isFinite(Number(total)) && Number(limit) > 0;
  const firstRow = hasRange && Number(total) > 0 ? (current - 1) * Number(limit) + 1 : 0;
  const lastRow = hasRange ? Math.min(Number(total), current * Number(limit)) : 0;

  return (
    <nav className={styles.wrap} aria-label="Ticket list pagination">
      {hasRange ? (
        <p className={styles.summary}>
          Showing <strong>{firstRow}</strong>–<strong>{lastRow}</strong> of <strong>{Number(total)}</strong>
        </p>
      ) : (
        <span className={styles.summary} />
      )}

      <div className={styles.controls}>
        <button
          type="button"
          className={styles.step}
          onClick={() => onPageChange?.(current - 1)}
          disabled={disabled || current <= 1}
          aria-label="Go to previous page"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className={styles.stepLabel}>Previous</span>
        </button>

        <ul className={styles.pages}>
          {items.map((item, index) =>
            item === 'gap' ? (
              <li key={`gap-${index}`} className={styles.gap} aria-hidden="true">
                …
              </li>
            ) : (
              <li key={item}>
                <button
                  type="button"
                  className={`${styles.page} ${item === current ? styles.current : ''}`}
                  onClick={() => onPageChange?.(item)}
                  disabled={disabled}
                  aria-label={`Go to page ${item}`}
                  aria-current={item === current ? 'page' : undefined}
                >
                  {item}
                </button>
              </li>
            ),
          )}
        </ul>

        <button
          type="button"
          className={styles.step}
          onClick={() => onPageChange?.(current + 1)}
          disabled={disabled || current >= last}
          aria-label="Go to next page"
        >
          <span className={styles.stepLabel}>Next</span>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </nav>
  );
}

/** 1 … 4 5 6 … 20 — always keeps first, last and a window around the current page. */
function buildPages(current, last) {
  if (last <= 7) return Array.from({ length: last }, (_, index) => index + 1);
  const pages = new Set([1, last, current, current - 1, current + 1]);
  if (current <= 4) [2, 3, 4, 5].forEach((page) => pages.add(page));
  if (current >= last - 3) [last - 4, last - 3, last - 2, last - 1].forEach((page) => pages.add(page));
  const sorted = [...pages].filter((page) => page >= 1 && page <= last).sort((a, b) => a - b);
  const withGaps = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) withGaps.push('gap');
    withGaps.push(page);
  });
  return withGaps;
}
