import warningsIcon from '../../../assets/farmer-dashboard/warnings.png';

export default function WarningsList({ warnings = [], locked = false, lockedMessage = '', onWarningClick }) {
  if (locked) {
    return (
      <div className="no-data locked-message" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#92400E' }}>
        🔒 {lockedMessage || 'Complete supervisor onboarding to access this feature.'}
      </div>
    );
  }

  if (!warnings.length) {
    return <div className="no-data">No warnings</div>;
  }

  return warnings.map((warning) => (
    <div
      className="warning-item"
      key={warning.id || warning.title}
      onClick={() => onWarningClick?.(warning)}
    >
      <img src={warningsIcon} alt="" />
      <div className="warning-content">
        <span className="warning-title">{warning.title || 'Warning'}</span>
        <span className="warning-desc">{warning.description || warning.message || 'Needs attention'}</span>
      </div>
    </div>
  ));
}
