import './PerformanceScoreCard.css';

function MetricBar({ label, value, percentage }) {
  return (
    <div className="score-metric-item">
      <div className="metric-label-row">
        <span>{label}</span>
        <span>{value}</span>
      </div>
      <div className="metric-bar-bg">
        <div className="metric-bar-fill" style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}

export default function PerformanceScoreCard({ 
  overallScore, 
  statusText, 
  metrics = [] 
}) {
  return (
    <div className="score-card">
      <div className="score-main">
        <div className="score-badge-val">{overallScore !== null ? overallScore : '—'}</div>
        <div className="score-total">/ 100</div>
        <div className="score-status-tag">{statusText}</div>
        <div className="score-title">Overall Score</div>
      </div>
      <div className="score-breakdown-grid">
        {metrics.map((metric, index) => (
          <MetricBar key={index} {...metric} />
        ))}
      </div>
    </div>
  );
}