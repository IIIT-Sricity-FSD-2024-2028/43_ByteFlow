/**
 * SupervisorStatusRoute — server-backed account-state gate for the supervisor area.
 *
 * A supervisor's role alone does not grant dashboard access. This guard reads the
 * LIVE approval state from the backend (`/verifications/my-status`) and sends any
 * supervisor who is not yet approved back to the verification / registration flow
 * instead of rendering the protected supervisor pages.
 *
 * The result is cached per supervisor for a short window (see features/auth/landing)
 * so navigating between supervisor pages costs at most one status request.
 */
import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../features/auth/useAuth';
import {
  SUPERVISOR_VERIFICATION,
  fetchSupervisorApproval,
} from '../features/auth/landing';

export default function SupervisorStatusRoute({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  const [state, setState] = useState('checking');

  useEffect(() => {
    let active = true;
    fetchSupervisorApproval(user?.id)
      .then((approved) => {
        if (active) setState(approved ? 'approved' : 'blocked');
      })
      .catch(() => {
        if (active) setState('blocked');
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  if (state === 'checking') {
    return (
      <div style={{ padding: '48px', textAlign: 'center', color: '#4B5563' }}>
        Checking verification status…
      </div>
    );
  }

  if (state === 'blocked' && location.pathname !== SUPERVISOR_VERIFICATION) {
    return <Navigate to={SUPERVISOR_VERIFICATION} replace />;
  }

  return children;
}
