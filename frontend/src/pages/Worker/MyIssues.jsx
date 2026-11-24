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

function formatLabel(value) {
  if (!value) return '';
  return String(value)
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function TagIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <line x1="7" y1="7" x2="7.01" y2="7" />
    </svg>
  );
}

function LocationIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function DateIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

export default function MyIssues({ embedded = false, onReportIssue }) {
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

  function openReportForm() {
    if (onReportIssue) onReportIssue();
    else navigate('/worker/issues/new');
  }

  const errorBanner = error ? <div className="error-banner">{error}</div> : null;

  const list = (
    <div className="card">
      {embedded && (
        <div className="issues-toolbar">
          <div>
            <h2>My Reported Issues</h2>
            <p className="muted">Track everything you have reported and close issues once they are fixed.</p>
          </div>
          <button type="button" className="btn-primary" onClick={openReportForm}>
            Report Issue
          </button>
        </div>
      )}

      {loading && <div className="loading-state">Loading your issues…</div>}

      {!loading && issues.length === 0 && (
        <div className="empty-state">You have not reported any issues yet.</div>
      )}

      {issues.map((issue) => (
        <div key={issue.id} className="list-row issue-card">
          <div className="issue-card-main">
            <div className="issue-card-head">
              <div className="issue-card-title">{issue.title}</div>
              <div className="badges">
                <span className={`priority-badge ${String(issue.priority || 'medium').toLowerCase()}`}>
                  {issue.priority || 'Medium'}
                </span>
                <span className={`badge issue-status ${STATUS_BADGE[issue.status] || 'badge-neutral'}`}>
                  <span className="issue-status-dot" aria-hidden="true" />
                  {issue.status}
                </span>
              </div>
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
            <div className="issue-card-meta">
              <span>
                <TagIcon />
                {formatLabel(issue.category) || 'Uncategorised'}
              </span>
              <span>
                <LocationIcon />
                {issue.location || 'No location'}
              </span>
              <span>
                <DateIcon />
                {issue.createdAt ? new Date(issue.createdAt).toLocaleDateString() : '—'}
              </span>
            </div>
            <IssueAttachments issueId={issue.id} attachments={issue.attachments} />
            {!issue.taskId && !['resolved', 'closed', 'escalated'].includes(issue.status) && (
              <div className="issue-card-actions">
                <button type="button" className="btn-primary btn-small" onClick={() => handleResolve(issue)}>
                  Mark as resolved
                </button>
              </div>
            )}
            {['resolved', 'closed'].includes(issue.status) && (
              <div className="issue-card-actions">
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
        </div>
      ))}
    </div>
  );

  const modal = actionModal && (
    <IssueActionModal
      mode={actionModal.mode}
      issue={actionModal.issue}
      onClose={() => setActionModal(null)}
      onDone={reload}
    />
  );

  if (!embedded) {
    return (
      <div className="page">
        <div className="page-header">
          <BackButton onClick={() => navigate('/worker/dashboard')} />
          <h1>My Reported Issues</h1>
          <div className="header-spacer" />
          <button type="button" className="btn-primary" onClick={openReportForm}>
            Report Issue
          </button>
        </div>
        {errorBanner}
        {list}
        {modal}
      </div>
    );
  }

  return (
    <>
      {errorBanner}
      {list}
      {modal}
    </>
  );
}
