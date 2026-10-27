import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../components/feedback/ToastProvider';
import { useFarmerLinking, useWorkerRequests } from '../../features/people/hooks';

const STATUS_BADGE = {
  pending: 'badge-warning',
  accepted: 'badge-success',
  rejected: 'badge-danger',
};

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
    <div className="page">
      <div className="page-header">
        <h1>Requests &amp; Invitations</h1>
        <div className="header-spacer" />
        <button type="button" className="btn-secondary" onClick={() => navigate('/worker/find-farmer')}>
          Find a Farmer
        </button>
      </div>

      {error && <div className="error-banner">{error}</div>}
      {loading && <div className="loading-state">Loading requests…</div>}

      <section className="section">
        <div className="section-header">
          <h2>Farmer invitations</h2>
          <span className="section-badge">{invitations.length}</span>
        </div>

        {!loading && invitations.length === 0 && (
          <div className="empty-state">No invitations right now.</div>
        )}

        {invitations.map((invitation) => (
          <div key={invitation.id} className="list-row">
            <div>
              <div className="list-row-title">
                {invitation.farmerName || invitation.farmer?.name || `Farmer #${invitation.farmerId}`}
              </div>
              <div className="list-row-meta">
                Invited {invitation.createdAt ? new Date(invitation.createdAt).toLocaleDateString() : 'recently'}
              </div>
              {Number(invitation.dailyWageRate) > 0 && (
                <div className="list-row-meta invitation-wage">
                  Offered daily wage: ₹{Number(invitation.dailyWageRate).toLocaleString('en-IN')}/day
                </div>
              )}
            </div>

            <div className="badges">
              {String(invitation.status || 'pending') === 'pending' ? (
                <>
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
                </>
              ) : (
                <span className={`badge ${STATUS_BADGE[invitation.status] || 'badge-neutral'}`}>
                  {invitation.status}
                </span>
              )}
            </div>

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
        ))}
      </section>

      <section className="section" style={{ marginTop: 24 }}>
        <div className="section-header">
          <h2>My requests</h2>
          <span className="section-badge">{requests.length}</span>
        </div>

        {!loading && requests.length === 0 && (
          <div className="empty-state">You have not requested any farmer yet.</div>
        )}

        {requests.map((request) => (
          <div key={request.id} className="list-row">
            <div>
              <div className="list-row-title">
                {request.farmerName || request.farmer?.name || `Farmer #${request.farmerId}`}
              </div>
              <div className="list-row-meta">
                Sent {request.createdAt ? new Date(request.createdAt).toLocaleDateString() : 'recently'}
              </div>
            </div>
            <span className={`badge ${STATUS_BADGE[request.status] || 'badge-neutral'}`}>{request.status}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
