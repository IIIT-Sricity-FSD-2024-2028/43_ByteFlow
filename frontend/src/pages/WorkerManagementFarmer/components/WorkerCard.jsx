import { useSelector } from 'react-redux';
import RatingInline from '../../../features/ratings/RatingInline';

export default function WorkerCard({ 
  workerId,
  onViewDetails, 
  onAssignTask,
  onUnassign,
}) {
  const worker = useSelector((state) => state.farmerUsers.items.find((item) => String(item.id) === String(workerId)));
  if (!worker) return null;
  const statusClass = worker.status === 'pending' || worker.status === 'on-leave'
    ? 'on-leave'
    : worker.status === 'active' ? 'active' : 'inactive';
  const statusText = statusClass === 'on-leave' ? 'On Leave' : statusClass === 'active' ? 'Active' : 'Inactive';
  const initials = (worker.name || 'UN').split(' ').map((part) => part[0]).join('').toUpperCase().slice(0, 2);
  const attendanceClass = (worker.attendance || 0) >= 90 ? 'attendance-green' : '';
  const bgColor = statusClass === 'on-leave' ? 'fff3e0' : 'e8f5e9';
  const textColor = statusClass === 'on-leave' ? 'ff9800' : '2e7d32';

  return (
    <div className={`worker-card ${statusClass}`}>
      <div className="worker-header">
        <div className="worker-avatar">
          <img 
            src={`data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect fill='%23${bgColor}' width='100' height='100'/%3E%3Ctext x='50' y='55' text-anchor='middle' font-size='40' fill='%23${textColor}' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E`} 
            alt="Worker" 
          />
        </div>
        <div className="worker-info">
          <div className="worker-name-row">
            <h3 className="worker-name">{worker.name || 'Unknown'}</h3>
            <RatingInline userId={worker.id} />
            <span className={`worker-status ${statusClass}`}>{statusText}</span>
          </div>
          <p className="worker-role">{worker.role || 'Worker'}</p>
          <p className="worker-phone">{worker.phone || worker.phoneNumber || 'N/A'}</p>
        </div>
      </div>
      <div className="worker-divider"></div>
      <div className="worker-body">
        <div className="worker-details-row">
          <div className="detail-item">
            <span className="detail-label">Monthly Attendance</span>
            <span className={`detail-value ${attendanceClass}`}>{worker.attendance || 0}%</span>
          </div>
        </div>
      </div>
      <div className="worker-actions">
        <button className="btn btn-outline" onClick={() => onAssignTask(worker.id)}>Assign Task</button>
        {onUnassign && (
          <button className="btn btn-outline" onClick={onUnassign}>Unassign</button>
        )}
        <button className="btn btn-primary" onClick={() => onViewDetails(worker.id)}>View Details</button>
      </div>
    </div>
  );
}