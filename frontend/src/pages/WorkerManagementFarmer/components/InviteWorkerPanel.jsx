/**
 * InviteWorkerPanel — farmer invites an already-registered worker by email or
 * phone, then tracks every invitation they sent (pending / accepted /
 * declined / cancelled) and can cancel one that is still pending.
 */
import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { workerRequestsRepository } from '../../../features/farmerWorkers/repositories';
import './InviteWorkerPanel.css';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const STATUS_LABEL = {
  pending: 'Waiting for worker',
  accepted: 'Joined your farm',
  rejected: 'Declined',
  cancelled: 'Cancelled',
};

/** Returns an error message, or null when the email/phone looks valid. */
function validateIdentifier(value) {
  const v = value.trim();
  if (!v) return "Please enter the worker's email or phone number.";
  if (v.includes('@')) {
    return EMAIL_REGEX.test(v) ? null : 'Please enter a valid email address.';
  }
  const digits = v.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) {
    return 'Please enter a valid phone number (10 digits).';
  }
  return null;
}

function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function InviteWorkerPanel() {
  const dispatch = useDispatch();
  const requestsState = useSelector((state) => state.farmerWorkerRequests);
  const [identifier, setIdentifier] = useState('');
  const [dailyWageRate, setDailyWageRate] = useState('');
  const [result, setResult] = useState(null); // { ok, message }
  const [cancellingId, setCancellingId] = useState(null);
  const sending = requestsState.mutationStatus === 'saving';
  const loadingList = requestsState.status === 'idle' || requestsState.status === 'loading';
  const invitations = useMemo(() => requestsState.items
    .filter((request) => request.type === 'farmer_invitation')
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)), [requestsState.items]);

  useEffect(() => {
    if (requestsState.status === 'idle') dispatch(workerRequestsRepository.readAll());
  }, [dispatch, requestsState.status]);

  const handleSend = async (e) => {
    e.preventDefault();
    const problem = validateIdentifier(identifier);
    if (problem) {
      setResult({ ok: false, message: problem });
      return;
    }
    const wageRate = Number(dailyWageRate);
    if (!dailyWageRate || !Number.isFinite(wageRate) || wageRate <= 0) {
      setResult({ ok: false, message: 'Enter a valid daily wage greater than zero.' });
      return;
    }
    setResult(null);
    try {
      const invite = await dispatch(workerRequestsRepository.createOne({
        identifier: identifier.trim(),
        dailyWageRate: wageRate,
      })).unwrap();
      const who = invite?.workerName || identifier.trim();
      setResult({
        ok: true,
        message: `Invitation sent to ${who}. They'll join your farm once they accept it from their dashboard.`,
      });
      setIdentifier('');
      setDailyWageRate('');
    } catch (err) {
      setResult({
        ok: false,
        message: err?.message || String(err) || 'Could not send the invitation. Please try again.',
      });
    }
  };

  const handleCancel = async (invite) => {
    setCancellingId(invite.id);
    try {
      await dispatch(workerRequestsRepository.deleteOne(invite.id)).unwrap();
      setResult(null);
    } catch (err) {
      setResult({ ok: false, message: err?.message || String(err) || 'Could not cancel the invitation.' });
    } finally {
      setCancellingId(null);
    }
  };

  const pendingCount = invitations.filter((i) => i.status === 'pending').length;

  return (
    <section className="invite-panel" data-testid="invite-worker-section">
      <div className="invite-panel-head">
        <div className="invite-panel-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <line x1="19" y1="8" x2="19" y2="14" />
            <line x1="22" y1="11" x2="16" y2="11" />
          </svg>
        </div>
        <div>
          <h2 className="invite-panel-title">Invite an Existing Worker</h2>
          <p className="invite-panel-hint">
            Already registered on FarmOps? Enter their contact and daily wage offer. They join your farm after accepting.
          </p>
        </div>
      </div>

      <form className="invite-panel-form" onSubmit={handleSend} noValidate>
        <input
          type="text"
          value={identifier}
          onChange={(e) => {
            setIdentifier(e.target.value);
            if (result && !result.ok) setResult(null);
          }}
          placeholder="Worker email or phone number"
          aria-label="Worker email or phone number"
          disabled={sending}
        />
        <label className="invite-wage-field">
          <span>Daily wage (₹)</span>
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={dailyWageRate}
            onChange={(e) => {
              setDailyWageRate(e.target.value);
              if (result && !result.ok) setResult(null);
            }}
            placeholder="e.g. 500"
            aria-label="Worker daily wage in rupees"
            required
            disabled={sending}
          />
        </label>
        <button type="submit" className="invite-panel-send" disabled={sending}>
          {sending ? 'Sending...' : 'Send Invitation'}
        </button>
      </form>

      {result && (
        <div className={`invite-panel-result ${result.ok ? 'ok' : 'err'}`} role={result.ok ? 'status' : 'alert'}>
          {result.message}
        </div>
      )}

      <div className="invite-panel-list">
        <div className="invite-panel-list-head">
          <h3>Sent invitations</h3>
          {pendingCount > 0 && <span className="invite-count-pill">{pendingCount} pending</span>}
        </div>

        {loadingList ? (
          <p className="invite-panel-empty">Loading invitations...</p>
        ) : requestsState.error ? (
          <div className="invite-panel-result err" role="alert">
            {requestsState.error}
            <button type="button" onClick={() => dispatch(workerRequestsRepository.readAll())}>Retry</button>
          </div>
        ) : invitations.length === 0 ? (
          <p className="invite-panel-empty">You haven't invited anyone yet.</p>
        ) : (
          <ul>
            {invitations.map((invite) => (
              <li key={invite.id} className="invite-item">
                <div className="invite-item-info">
                  <span className="invite-item-name">{invite.workerName || `Worker #${invite.workerId}`}</span>
                  <span className="invite-item-meta">
                    {invite.workerPhone || invite.workerEmail || ''}
                    {invite.dailyWageRate ? ` · Offer: ₹${Number(invite.dailyWageRate).toLocaleString('en-IN')}/day` : ''}
                    {invite.createdAt ? ` • Sent ${formatDate(invite.createdAt)}` : ''}
                  </span>
                </div>
                <div className="invite-item-actions">
                  <span className={`invite-status ${invite.status}`}>
                    {STATUS_LABEL[invite.status] || invite.status}
                  </span>
                  {invite.status === 'pending' && (
                    <button
                      type="button"
                      className="invite-cancel-btn"
                      onClick={() => handleCancel(invite)}
                      disabled={cancellingId === invite.id}
                    >
                      {cancellingId === invite.id ? 'Cancelling...' : 'Cancel'}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
