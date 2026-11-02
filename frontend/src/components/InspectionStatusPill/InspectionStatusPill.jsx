/**
 * Status pill shared by the farmer dashboard requests card and the farmer
 * inspections page. The label is always the uppercase status word so the two
 * surfaces (and the e2e harness) read the same text.
 */
const STATUS_STYLES = {
  pending: { background: '#FEF3C7', color: '#92400E' },
  accepted: { background: '#DBEAFE', color: '#1E40AF' },
  rejected: { background: '#FEE2E2', color: '#B91C1C' },
  completed: { background: '#DCFCE7', color: '#166534' },
};

const BASE_STYLE = {
  display: 'inline-flex',
  alignItems: 'center',
  alignSelf: 'flex-start',
  padding: '2px 10px',
  borderRadius: 999,
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.03em',
  textTransform: 'uppercase',
  whiteSpace: 'nowrap',
};

export default function InspectionStatusPill({ status }) {
  const key = String(status || 'pending').toLowerCase();
  const palette = STATUS_STYLES[key] || { background: '#E2E8F0', color: '#475569' };
  return (
    <span style={{ ...BASE_STYLE, ...palette }}>
      {key.toUpperCase()}
    </span>
  );
}
