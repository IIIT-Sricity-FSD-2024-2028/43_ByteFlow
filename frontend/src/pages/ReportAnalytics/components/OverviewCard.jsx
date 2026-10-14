import './OverviewCard.css';

export default function OverviewCard({ 
  icon, 
  title, 
  primaryValue, 
  subValue, 
  metrics = [],
  primaryValueClass = '',
  metricValueClasses = {}
}) {
  return (
    <div className="overview-card">
      <div className="overview-card-header">
        <span className="overview-card-title">
          {icon} {title}
        </span>
        <div className="overview-card-icon">{icon}</div>
      </div>
      <div className="overview-card-main">
        <span className={`overview-primary-value ${primaryValueClass}`}>{primaryValue}</span>
        <span className="overview-sub-value">{subValue}</span>
      </div>
      <div className="overview-metrics-list">
        {metrics.map((metric, index) => (
          <div key={index} className="overview-metric-row">
            <span className="metric-name">{metric.name}</span>
            <span className={`metric-val ${metricValueClasses[metric.name] || ''}`}>{metric.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}