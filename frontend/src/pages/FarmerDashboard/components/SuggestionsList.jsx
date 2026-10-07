export default function SuggestionsList({ suggestions = [], locked = false, lockedMessage = '', onMarkDone }) {
  if (locked) {
    return (
      <div className="no-data locked-message" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#92400E' }}>
        🔒 {lockedMessage || 'Complete supervisor onboarding to access this feature.'}
      </div>
    );
  }

  if (!suggestions.length) {
    return <div className="no-data">No suggestions yet</div>;
  }

  return suggestions.map((suggestion) => {
    const isPending = (suggestion.status || 'pending') === 'pending';
    return (
      <div className={`suggestion-item ${suggestion.status || 'pending'}`} key={suggestion.id}>
        <div className="suggestion-header">
          <span className="suggestion-subject">{suggestion.subject || 'Suggestion'}</span>
          <span className={`suggestion-status ${suggestion.status || 'pending'}`}>{suggestion.status || 'pending'}</span>
        </div>
        <p className="suggestion-message">{suggestion.message}</p>
        <div className="suggestion-footer">
          <span className="suggestion-from">From: {suggestion.supervisorName || 'Supervisor'}</span>
          <span className="suggestion-date">
            {suggestion.createdAt ? new Date(suggestion.createdAt).toLocaleDateString() : ''}
          </span>
          {isPending ? (
            <button className="done-btn" type="button" onClick={() => onMarkDone?.(suggestion.id)}>
              Mark Done
            </button>
          ) : null}
        </div>
      </div>
    );
  });
}
