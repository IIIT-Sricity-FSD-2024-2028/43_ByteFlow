import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import { useAuth } from '../../features/auth/useAuth';
import { useMyIssues } from '../../features/issues/hooks';
import IssueAttachments from '../../components/Issues/IssueAttachments';
import IssueActionModal from '../../components/Issues/IssueActionModal';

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
  const [actionModal, setActionModal] = useState(null);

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
              <IssueAttachments issueId={issue.id} attachments={issue.attachments} />
              {['resolved', 'closed'].includes(issue.status) && (
                <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                  <button
                    type="button"
                    className="btn-secondary btn-small"
                    onClick={() => setActionModal({ mode: 'reopen', issue })}
                  >
                    Not resolved — Reopen
                  </button>
                  {Number(issue.reopenCount || 0) >= 2 && issue.status !== 'escalated' && (
                    <button
                      type="button"
                      className="btn-secondary btn-small"
                      onClick={() => setActionModal({ mode: 'escalate', issue })}
                    >
                      Escalate complaint
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="badges">
              <span className={`priority-badge ${String(issue.priority || 'medium').toLowerCase()}`}>{issue.priority}</span>
              <span className={`badge ${STATUS_BADGE[issue.status] || 'badge-neutral'}`}>{issue.status}</span>
            </div>
          </div>
        ))}
      </div>
      {actionModal && (
        <IssueActionModal
          mode={actionModal.mode}
          issue={actionModal.issue}
          onClose={() => setActionModal(null)}
          onDone={() => window.location.reload()}
        />
      )}

    </div>
  );
}
