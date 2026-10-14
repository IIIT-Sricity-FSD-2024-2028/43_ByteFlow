export default function StatCard({ className = '', icon, label, value, onClick }) {
  return (
    <div
      className={`stat-card ${className}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
    >
      {icon ? <img src={icon} alt="" /> : null}
      <div className="stat-content">
        <span className="stat-label">{label}</span>
        <span className="stat-value">{value}</span>
      </div>
    </div>
  );
}
