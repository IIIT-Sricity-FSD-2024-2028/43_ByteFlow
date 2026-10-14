export default function ActionCard({
  icon,
  title,
  description,
  buttonLabel,
  onClick,
  className = '',
}) {
  return (
    <div className={`action-card ${className}`}>
      <div className="action-header">
        {icon ? <img src={icon} alt="" /> : null}
        <div className="action-title-group">
          <h4 className="action-title">{title}</h4>
          <p className="action-desc">{description}</p>
        </div>
      </div>
      <button className="action-button green-btn" type="button" onClick={onClick}>
        {buttonLabel}
      </button>
    </div>
  );
}
