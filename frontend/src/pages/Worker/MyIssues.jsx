import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import { useToast } from '../../components/feedback/ToastProvider';
import { useAuth } from '../../features/auth/useAuth';
import { useMyIssues } from '../../features/issues/hooks';
import api from '../../services/apiClient';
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
  const { showToast } = useToast();
  const { issues, loading, error, reload } = useMyIssues(user?.id);
  const [actionModal, setActionModal] = useState(null);

  // Task issues: the farmer resolves, then the worker confirms the fix, which lets the task continue.
  async function handleConfirm(issue) {
    try {
      await api.updateIssueStatus(issue.id, 'closed', 'Fix confirmed by the worker');
      showToast(issue.taskId ? 'Fix confirmed — you can continue the task' : 'Fix confirmed');
      await reload();
    } catch (err) {
      showToast(err?.message || 'Could not confirm the fix', 'error');
    }
  }

  async function handleResolve(issue) {
    try {
      await api.updateIssueStatus(issue.id, 'resolved', 'Marked resolved by the worker');
      showToast('Issue marked as resolved');
      await reload();
    } catch (err) {
      showToast(err?.message || 'Could not resolve the issue', 'error');
    }
  }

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
              {issue.taskId && (
                <div className={`issue-task-link ${issue.status === 'closed' ? 'is-done' : ''}`}>
                  {issue.status === 'closed'
                    ? `Task #${issue.taskId}: fix confirmed, you can continue the task.`
                    : issue.status === 'resolved'
                      ? `Task #${issue.taskId} is on hold: your farmer resolved this. Confirm the fix to continue.`
                      : `Task #${issue.taskId} is on hold until your farmer resolves this and you confirm.`}
                  <button type="button" className="btn-link" onClick={() => navigate(`/worker/tasks/${issue.taskId}`)}>
                    Open task
                  </button>
                </div>
              )}
              <IssueAttachments issueId={issue.id} attachments={issue.attachments} />
              {!issue.taskId && !['resolved', 'closed', 'escalated'].includes(issue.status) && (
                <div style={{ marginTop: '8px' }}>
                  <button
                    type="button"
                    className="btn-primary btn-small"
                    onClick={() => handleResolve(issue)}
                  >
                    Mark as resolved
                  </button>
                </div>
              )}
              {['resolved', 'closed'].includes(issue.status) && (
                <div style={{ display: 'flex', gap: '8px', marginTop: '8px', flexWrap: 'wrap' }}>
                  {issue.taskId && issue.status === 'resolved' && (
                    <button type="button" className="btn-primary btn-small" onClick={() => handleConfirm(issue)}>
                      Yes, it’s fixed — confirm
                    </button>
                  )}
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
          onDone={reload}
        />
      )}

    </div>
  );
}
