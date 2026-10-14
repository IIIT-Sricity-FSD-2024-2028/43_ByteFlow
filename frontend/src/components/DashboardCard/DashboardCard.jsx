export default function DashboardCard({ title, className = '', headerRight = null, children }) {
  return (
    <div className={`card ${className}`}>
      <div className="card-header">
        <h3 className="card-title">{title}</h3>
        {headerRight}
      </div>
      {children}
    </div>
  );
}
