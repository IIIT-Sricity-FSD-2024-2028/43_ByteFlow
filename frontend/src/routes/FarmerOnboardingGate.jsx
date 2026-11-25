/**
 * FarmerOnboardingGate — client-side step protection for farmer routes that
 * only make sense after the earlier onboarding steps.
 *
 * The backend remains the final authority: every write endpoint re-validates
 * the farm location, the supervisor's eligibility and the 15 km radius. This
 * gate exists so a farmer who types a URL by hand is sent to the step they are
 * actually missing instead of seeing an error they cannot act on.
 *
 * The decision is made from `/onboarding/status` (server-computed), never from
 * cached browser state.
 */
import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { request } from '../services/apiClient';

export default function FarmerOnboardingGate({ requireSupervisor = false, requireUnlocked = false, children }) {
  const location = useLocation();
  const [phase, setPhase] = useState('loading');
  const [status, setStatus] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setPhase('loading');
    request('/onboarding/status')
      .then((data) => {
        if (cancelled) return;
        setStatus(data);
        setPhase('ready');
      })
      .catch((error) => {
        if (cancelled) return;
        setStatus({ error: error?.message || 'Could not check your onboarding status.' });
        setPhase('error');
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, location.pathname, location.search]);

  if (phase === 'loading') {
    return (
      <div style={{ padding: 48, textAlign: 'center', color: '#4B5563' }}>
        Checking your onboarding status…
      </div>
    );
  }

  if (phase === 'error') {
    return (
      <div style={{ padding: 48, textAlign: 'center', color: '#991B1B' }}>
        <p>{status?.error}</p>
        <button
          type="button"
          onClick={() => setAttempt((value) => value + 1)}
          style={{
            padding: '10px 20px',
            borderRadius: 8,
            border: 'none',
            background: '#15803D',
            color: 'white',
            cursor: 'pointer',
          }}
        >
          Try again
        </button>
      </div>
    );
  }

  // An existing accepted relationship is a valid booking: never bounce it.
  if (status?.allocationAccepted) return children;

  if (!status?.farmLocationConfirmed) {
    // Missing step 1: no confirmed farm position, so nothing can be measured.
    return <Navigate to="/farmer/complete-profile" replace />;
  }

  if (requireSupervisor) {
    const selected = new URLSearchParams(location.search).get('supervisorId');
    if (!selected) {
      // Missing step 2: no supervisor chosen from the nearby list.
      return <Navigate to="/farmer/supervisors" replace />;
    }
  }

  // Farm-management pages (crop plans, tasks) are locked by the API until the
  // supervisor accepts AND the plan is paid. Send the farmer to the step they
  // are actually missing instead of rendering a form every request will refuse.
  if (requireUnlocked) {
    if (!status?.allocationAccepted) {
      if (!status?.hasRequestedSupervisor) {
        return <Navigate to="/farmer/supervisors" replace />;
      }
      return <Navigate to="/farmer/my-plans" replace />;
    }
    if (status?.paymentStatus !== 'paid') {
      return <Navigate to="/farmer/my-plans" replace />;
    }
  }

  return children;
}
