import { useNavigate } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import { useAuth } from '../../features/auth/useAuth';
import { useMyIssues } from '../../features/issues/hooks';

const STATUS_BADGE = {
  open: 'badge-warning',
  'in-progress': 'badge-info',
  resolved: 'badge-success',
  closed: 'badge-neutral',
};

export default function MyIssues() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { issues, loading, error } = useMyIssues(user?.id);

  return (
    <div className="page">
      <div className="page-header">
        <BackButton onClick={() => navigate('/worker/dashboard')} />
        <h1>My Reported Issues</h1>
        <div className="header-spacer" />
        <button type="button" className="btn-primary" onClick={() => navigate('/worker/issues/new')}>
          Report Issue
        </button>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="card">
        {loading && <div className="loading-state">Loading your issues…</div>}

        {!loading && issues.length === 0 && (
          <div className="empty-state">You have not reported any issues yet.</div>
        )}

        {issues.map((issue) => (
          <div key={issue.id} className="list-row">
            <div>
              <div className="list-row-title">{issue.title}</div>
              <div className="list-row-meta">
                {issue.category} · {issue.location || 'No location'} ·{' '}
                {issue.createdAt ? new Date(issue.createdAt).toLocaleDateString() : '—'}
              </div>
            </div>
            <div className="badges">
              <span className={`priority-badge ${String(issue.priority || 'medium').toLowerCase()}`}>{issue.priority}</span>
              <span className={`badge ${STATUS_BADGE[issue.status] || 'badge-neutral'}`}>{issue.status}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
