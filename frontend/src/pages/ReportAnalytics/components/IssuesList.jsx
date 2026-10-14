import './IssuesList.css';

function IssueItem({ issue }) {
  const severity = issue.priority || issue.severity || 'Medium';
  const severityClass = severity.charAt(0).toUpperCase() + severity.slice(1).toLowerCase();
  const status = issue.status || 'Monitoring';

  return (
    <div className={`issue-item severity-${severityClass.toLowerCase()}`}>
      <div className="issue-icon">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      </div>
      <div className="issue-content">
        <div className="issue-header-row">
          <span className="issue-title">{issue.title || issue.description || 'Issue'}</span>
          <div className="issue-tags">
            <span className={`tag-severity ${severityClass}`}>{severityClass}</span>
            <span className="tag-status">{status}</span>
          </div>
        </div>
        <p className="issue-desc">{issue.description || ''}</p>
      </div>
    </div>
  );
}

export default function IssuesList({ issues = [] }) {
  if (issues.length === 0) {
    return (
      <div className="no-data-msg">No active crop issues reported.</div>
    );
  }

  return (
    <div className="issues-list">
      {issues.map((issue, index) => (
        <IssueItem key={index} issue={issue} />
      ))}
    </div>
  );
}