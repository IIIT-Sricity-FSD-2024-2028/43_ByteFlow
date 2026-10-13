import './StatsCard.css';

export default function StatsCard({ 
  icon, 
  title, 
  value, 
  subtitle, 
  iconColor = 'var(--color-primary)',
  iconBgColor = 'var(--color-primary-light)'
}) {
  return (
    <div className="stats-card">
      <div className="stats-card-content">
        <div className="stats-icon" style={{ 
          backgroundColor: iconBgColor,
          color: iconColor
        }}>
          {icon}
        </div>
        <div className="stats-info">
          <span className="stats-value">{value}</span>
          <span className="stats-title">{title}</span>
          <span className="stats-subtitle">{subtitle}</span>
        </div>
      </div>
    </div>
  );
}