import './NavigationButtons.css';

export default function NavigationButtons({ 
  items = [], 
  activeKey, 
  onNavigate,
  variant = 'tabs',
  size = 'md'
}) {
  if (items.length === 0) return null;

  return (
    <nav className={`nav-buttons nav-${variant} nav-${size}`} role="navigation" aria-label="Navigation">
      {variant === 'tabs' && (
        <div className="nav-tabs" role="tablist">
          {items.map((item) => (
            <button
              key={item.key}
              className={`nav-tab ${activeKey === item.key ? 'active' : ''}`}
              onClick={() => onNavigate(item.key)}
              role="tab"
              aria-selected={activeKey === item.key}
              aria-controls={`panel-${item.key}`}
              id={`tab-${item.key}`}
            >
              {item.icon && <span className="nav-tab-icon" aria-hidden="true">{item.icon}</span>}
              <span className="nav-tab-label">{item.label}</span>
              {item.badge !== undefined && (
                <span className="nav-tab-badge">{item.badge}</span>
              )}
            </button>
          ))}
        </div>
      )}

      {variant === 'pills' && (
        <div className="nav-pills" role="tablist">
          {items.map((item) => (
            <button
              key={item.key}
              className={`nav-pill ${activeKey === item.key ? 'active' : ''}`}
              onClick={() => onNavigate(item.key)}
              role="tab"
              aria-selected={activeKey === item.key}
            >
              {item.icon && <span className="nav-pill-icon" aria-hidden="true">{item.icon}</span>}
              <span className="nav-pill-label">{item.label}</span>
            </button>
          ))}
        </div>
      )}

      {variant === 'breadcrumbs' && (
        <ol className="nav-breadcrumbs" aria-label="Breadcrumb">
          {items.map((item, idx) => (
            <li key={item.key} className="nav-breadcrumb-item">
              {idx > 0 && <span className="nav-breadcrumb-sep" aria-hidden="true">/</span>}
              {idx === items.length - 1 ? (
                <span className="nav-breadcrumb-current" aria-current="page">{item.label}</span>
              ) : (
                <button 
                  className="nav-breadcrumb-link"
                  onClick={() => onNavigate(item.key)}
                >
                  {item.label}
                </button>
              )}
            </li>
          ))}
        </ol>
      )}

      {variant === 'steps' && (
        <ol className="nav-steps" aria-label="Progress steps">
          {items.map((item, idx) => (
            <li key={item.key} className={`nav-step ${activeKey === item.key ? 'active' : ''} ${items.indexOf(item) < items.indexOf(items.find(i => i.key === activeKey)) ? 'completed' : ''}`}>
              <div className="nav-step-circle" aria-hidden="true">
                {items.indexOf(item) < items.indexOf(items.find(i => i.key === activeKey)) ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                ) : (
                  <span>{idx + 1}</span>
                )}
              </div>
              <span className="nav-step-label">{item.label}</span>
              {idx < items.length - 1 && <span className="nav-step-line" aria-hidden="true"></span>}
            </li>
          ))}
        </ol>
      )}

      {variant === 'actions' && (
        <div className="nav-actions" role="group" aria-label="Actions">
          {items.map((item) => (
            <button
              key={item.key}
              className={`nav-action-btn ${item.variant || 'secondary'} ${item.disabled ? 'disabled' : ''}`}
              onClick={() => onNavigate(item.key)}
              disabled={item.disabled}
              aria-label={item.label}
              title={item.tooltip}
            >
              {item.icon && <span className="nav-action-icon" aria-hidden="true">{item.icon}</span>}
              {size !== 'sm' && <span className="nav-action-label">{item.label}</span>}
            </button>
          ))}
        </div>
      )}
    </nav>
  );
}

NavigationButtons.defaultProps = {
  items: [],
  activeKey: null,
  onNavigate: () => {},
  variant: 'tabs',
  size: 'md'
};