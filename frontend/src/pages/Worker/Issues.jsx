import { useNavigate, useSearchParams } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import MyIssues from './MyIssues';
import ReportIssue from './ReportIssue';
import './Issues.css';

const TAB_ISSUES = 'issues';
const TAB_NEW = 'new';

function ListIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <line x1="8" y1="6" x2="21" y2="6" />
      <line x1="8" y1="12" x2="21" y2="12" />
      <line x1="8" y1="18" x2="21" y2="18" />
      <line x1="3" y1="6" x2="3.01" y2="6" />
      <line x1="3" y1="12" x2="3.01" y2="12" />
      <line x1="3" y1="18" x2="3.01" y2="18" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

export default function Issues() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === TAB_NEW ? TAB_NEW : TAB_ISSUES;

  function selectTab(tab) {
    const next = new URLSearchParams(searchParams);
    if (tab === TAB_NEW) next.set('tab', TAB_NEW);
    else next.delete('tab');
    setSearchParams(next);
  }

  return (
    <div className="page issues-page">
      <div className="page-header">
        <BackButton onClick={() => navigate('/worker/dashboard')} />
        <h1>Issues</h1>
      </div>

      <div className="page-tabs" role="tablist" aria-label="Issue sections">
        <button
          type="button"
          role="tab"
          id="issues-tab-list"
          aria-controls="issues-panel"
          aria-selected={activeTab === TAB_ISSUES}
          className={`page-tab${activeTab === TAB_ISSUES ? ' active' : ''}`}
          onClick={() => selectTab(TAB_ISSUES)}
        >
          <ListIcon />
          My Reported Issues
        </button>
        <button
          type="button"
          role="tab"
          id="issues-tab-new"
          aria-controls="issues-panel"
          aria-selected={activeTab === TAB_NEW}
          className={`page-tab${activeTab === TAB_NEW ? ' active' : ''}`}
          onClick={() => selectTab(TAB_NEW)}
        >
          <PlusIcon />
          Report Issue
        </button>
      </div>

      <div
        className="tab-panel"
        id="issues-panel"
        role="tabpanel"
        aria-labelledby={activeTab === TAB_ISSUES ? 'issues-tab-list' : 'issues-tab-new'}
        key={activeTab}
      >
        {activeTab === TAB_ISSUES ? (
          <MyIssues embedded onReportIssue={() => selectTab(TAB_NEW)} />
        ) : (
          <ReportIssue
            embedded
            onDone={() => setSearchParams({}, { replace: true })}
            onCancel={() => selectTab(TAB_ISSUES)}
          />
        )}
      </div>
    </div>
  );
}
