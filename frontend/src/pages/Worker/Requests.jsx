import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import { useToast } from '../../components/feedback/ToastProvider';
import { useFarmerLinking, useWorkerRequests } from '../../features/people/hooks';
import './Requests.css';

const STATUS_BADGE = {
  pending: 'badge-warning',
  accepted: 'badge-success',
  rejected: 'badge-danger',
};

function farmerLabel(entry) {
  return entry.farmerName || entry.farmer?.name || `Farmer #${entry.farmerId}`;
}

function initials(name) {
  return String(name)
    .replace(/^Farmer #/, '')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function shortDate(value) {
  return value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'recently';
}

export default function Requests() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { requests: allRequests, invitations, loading, error, reload } = useWorkerRequests();
  // The backend returns farmer invitations in this list too; "My requests" is
  // only what the worker sent, so invitations stay in their own section.
  const requests = allRequests.filter((r) => r.type !== 'farmer_invitation');
  const [reason, setReason] = useState('');
  const [rejectingId, setRejectingId] = useState(null);

  const { respond, submitting } = useFarmerLinking(async (_result, action) => {
    showToast(action === 'request' ? 'Request sent' : 'Invitation updated');
    setRejectingId(null);
    setReason('');
    await reload();
  });

  async function handleAccept(invitation) {
    try {
      await respond(invitation.id, 'accepted');
      navigate('/worker/dashboard');
    } catch (err) {
      showToast(err?.message || 'Could not accept the invitation', 'error');
    }
  }

  async function handleReject(invitation) {
    try {
      await respond(invitation.id, 'rejected', reason.trim() || 'Not available');
    } catch (err) {
      showToast(err?.message || 'Could not reject the invitation', 'error');
    }
  }

  return (
    <div className="page worker-requests-page">
      <div className="page-header">
        <BackButton onClick={() => navigate('/worker/dashboard')} />
        <div>
          <h1>Requests &amp; Invitations</h1>
          <p className="muted">Review farmer invitations and follow the requests you sent.</p>
        </div>
        <div className="header-spacer" />
        <button type="button" className="btn-secondary" onClick={() => navigate('/worker/find-farmer')}>
          Find a Farmer
        </button>
      </div>

      {error && <div className="error-banner">{error}</div>}
      {loading && <div className="loading-state">Loading requests…</div>}

      <section className="section">
        <div className="section-header">
          <div className="section-title-group">
            <h2>Farmer invitations</h2>
            <span className="section-badge">{invitations.length}</span>
          </div>
          {invitations.length > 0 && <span className="requests-hint">Accepting links you to that farmer</span>}
        </div>

        {!loading && invitations.length === 0 && (
          <div className="empty-state">No invitations right now.</div>
        )}

        <div className="requests-list">
          {invitations.map((invitation) => {
            const pending = String(invitation.status || 'pending') === 'pending';
            return (
              <div key={invitation.id} className={`request-card${pending ? '' : ' settled'}`}>
                <div className="request-avatar">{initials(farmerLabel(invitation))}</div>
                <div className="request-body">
                  <div className="request-title-row">
                    <div className="request-name">{farmerLabel(invitation)}</div>
                    {!pending && (
                      <span className={`badge ${STATUS_BADGE[invitation.status] || 'badge-neutral'}`}>
                        {invitation.status}
                      </span>
                    )}
                  </div>
                  <div className="request-meta">
                    <span>Invited {shortDate(invitation.createdAt)}</span>
                    {Number(invitation.dailyWageRate) > 0 && (
                      <span className="wage-pill">
                        ₹{Number(invitation.dailyWageRate).toLocaleString('en-IN')}/day
                      </span>
                    )}
                  </div>
                </div>

                {pending && (
                  <div className="request-actions">
                    <button
                      type="button"
                      className="btn-primary btn-small"
                      disabled={submitting}
                      onClick={() => handleAccept(invitation)}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      className="btn-secondary btn-small"
                      disabled={submitting}
                      onClick={() => setRejectingId(rejectingId === invitation.id ? null : invitation.id)}
                    >
                      Reject
                    </button>
                  </div>
                )}

                {rejectingId === invitation.id && (
                  <div className="reject-box">
                    <input
                      className="input"
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      placeholder="Reason (optional)"
                    />
                    <button type="button" className="btn-danger btn-small" onClick={() => handleReject(invitation)}>
                      Confirm reject
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="section requests-section">
        <div className="section-header">
          <div className="section-title-group">
            <h2>My requests</h2>
            <span className="section-badge">{requests.length}</span>
          </div>
        </div>

        {!loading && requests.length === 0 && (
          <div className="empty-state">You have not requested any farmer yet.</div>
        )}

        <div className="requests-list">
          {requests.map((request) => (
            <div key={request.id} className="request-card settled">
              <div className="request-avatar">{initials(farmerLabel(request))}</div>
              <div className="request-body">
                <div className="request-title-row">
                  <div className="request-name">{farmerLabel(request)}</div>
                  <span className={`badge ${STATUS_BADGE[request.status] || 'badge-neutral'}`}>
                    {request.status}
                  </span>
                </div>
                <div className="request-meta">
                  <span>Sent {shortDate(request.createdAt)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
