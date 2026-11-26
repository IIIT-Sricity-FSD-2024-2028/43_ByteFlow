import { useSelector } from 'react-redux';

export default function PendingRequestCard({ requestId, onAccept, onReject }) {
  const request = useSelector((state) => state.farmerWorkerRequests.items
    .find((item) => String(item.id) === String(requestId)));
  const saving = useSelector((state) => state.farmerWorkerRequests.mutationStatus === 'saving');
  if (!request) return null;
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
        <button className="btn btn-success" disabled={saving} onClick={() => onAccept(request.id)}>Accept</button>
        <button className="btn btn-danger" disabled={saving} onClick={() => onReject(request.id)}>Reject</button>
      </div>
    </div>
  );
}