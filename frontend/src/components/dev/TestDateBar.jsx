import { useDispatch, useSelector } from 'react-redux';
import { selectTestDate } from '../../features/auth/selectors';
import { setClockDate } from '../../features/auth/slices/clockSlice';
import { testDateLimits } from '../../utils/dateLimits';

/**
 * Dev/test-only simulated work date bar.
 *
 * Rendered only when the SPA is built with VITE_ALLOW_TEST_DATE=true, and the
 * backend ignores x-test-date unless ALLOW_TEST_DATE=true. It exists so
 * multi-day attendance can be exercised through the real UI without changing
 * the machine clock or falsifying stored timestamps silently.
 */
export default function TestDateBar() {
  const dispatch = useDispatch();
  const date = useSelector(selectTestDate);

  if (import.meta.env.VITE_ALLOW_TEST_DATE !== 'true') return null;

  function apply(value) {
    // AppLayout remounts the page with the new date; a reload would sign the user out.
    dispatch(setClockDate(value));
  }

  return (
    <div
      data-testid="test-date-bar"
      style={{
        display: 'flex',
        gap: 8,
        alignItems: 'center',
        justifyContent: 'center',
        padding: '6px 12px',
        background: '#fef3c7',
        borderBottom: '1px solid #f59e0b',
        font: '600 13px system-ui, sans-serif',
        color: '#78350f',
      }}
    >
      <span>Test work date:</span>
      <input
        type="date"
        {...testDateLimits()}
        value={date}
        onChange={(e) => apply(e.target.value)}
        data-testid="test-date-input"
        style={{ padding: '2px 6px', borderRadius: 4, border: '1px solid #d97706' }}
      />
      <button
        type="button"
        onClick={() => apply('')}
        data-testid="test-date-clear"
        style={{ padding: '2px 8px', borderRadius: 4, border: '1px solid #d97706', background: '#fff' }}
      >
        Use real date
      </button>
      <span style={{ fontWeight: 400 }}>
        (attendance is recorded on this date; disabled in production)
      </span>
    </div>
  );
}
