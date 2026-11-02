import InspectionStatusPill from '../InspectionStatusPill/InspectionStatusPill';
import styles from './InspectionRequestList.module.css';

function formatDate(value) {
  if (!value) return '';
  const text = String(value);
  // Backend stores preferredDate as a plain varchar (YYYY-MM-DD); keep that
  // readable without letting an invalid Date turn into "Invalid Date".
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? text : parsed.toLocaleDateString();
}

function excerpt(text, max = 160) {
  const value = String(text || '').trim();
  if (!value) return '';
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function typeLabel(value) {
  const text = String(value || 'inspection').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Farmer-facing inspection request history. Rendered by the farmer dashboard
 * card and the farmer inspections page so both surfaces stay identical:
 * farm, type, preferred date, status pill, message excerpt and the
 * supervisor's decline reason when present.
 */
export default function InspectionRequestList({ requests = [], compact = false }) {
  const rows = Array.isArray(requests) ? requests : [];
  if (rows.length === 0) return null;

  return (
    <ul className={`${styles.list}${compact ? ` ${styles.compact}` : ''}`}>
      {rows.map((request) => {
        const id = request.id;
        const status = String(request.status || 'pending').toLowerCase();
        const preferred = formatDate(request.preferredDate);
        const created = formatDate(request.createdAt);
        const message = excerpt(request.message);
        return (
          <li
            key={id}
            className={styles.item}
            data-testid={`farmer-inspection-request-${id}`}
            data-status={status}
          >
            <div className={styles.main}>
              <div className={styles.titleRow}>
                <span className={styles.farm}>{request.farmName || 'Farm not specified'}</span>
                <span className={styles.type}>{typeLabel(request.requestType)}</span>
              </div>
              <div className={styles.meta}>
                {preferred ? `Preferred date: ${preferred}` : 'Preferred date: not specified'}
                {created ? ` · Requested ${created}` : ''}
              </div>
              {message ? <p className={styles.message}>{message}</p> : null}
              {request.responseNote ? (
                <p className={styles.note} data-testid={`farmer-inspection-note-${id}`}>
                  <strong>Supervisor response:</strong> {request.responseNote}
                </p>
              ) : null}
            </div>
            <InspectionStatusPill status={status} />
          </li>
        );
      })}
    </ul>
  );
}
