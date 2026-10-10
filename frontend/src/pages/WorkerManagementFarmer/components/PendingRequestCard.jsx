export default function PendingRequestCard({ request, onAccept, onReject }) {
  const initials = (request.workerName || 'W')
    .split(' ')
    .map(n => n[0] || '')
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="pending-request-card">
      <div className="pending-request-info">
        <div className="pending-request-avatar">{initials}</div>
        <div className="pending-request-details">
          <h3>{request.workerName || 'Unknown Worker'}</h3>
          <p>{request.workerEmail || request.workerPhone || 'No contact info'}</p>
        </div>
      </div>
      <div className="pending-request-actions">
        <button className="btn btn-success" onClick={onAccept}>Accept</button>
        <button className="btn btn-danger" onClick={onReject}>Reject</button>
      </div>
    </div>
  );
}