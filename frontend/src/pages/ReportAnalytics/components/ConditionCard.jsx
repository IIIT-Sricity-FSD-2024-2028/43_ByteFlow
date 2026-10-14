import './ConditionCard.css';

export default function ConditionCard({ icon, label, status, badgeClass = '' }) {
  return (
    <div className="condition-card">
      <div className="condition-icon-wrap">{icon}</div>
      <span className="condition-label">{label}</span>
      <span className={`condition-status-badge ${badgeClass}`}>{status}</span>
    </div>
  );
}