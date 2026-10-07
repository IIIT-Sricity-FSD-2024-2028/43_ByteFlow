export default function QuickActionButton({ icon, label, onClick, className = '' }) {
  return (
    <button className={`quick-action-btn ${className}`} type="button" onClick={onClick}>
      {icon ? <img src={icon} alt="" /> : null}
      {label}
    </button>
  );
}
