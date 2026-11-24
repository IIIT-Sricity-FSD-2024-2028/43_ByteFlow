import logoIcon from '../../../assets/farmer-dashboard/logo.png';
import addIcon from '../../../assets/farmer-dashboard/add.png';
import RatingBadge from '../../../features/ratings/RatingBadge';

export default function FarmerHeader({
  userName,
  highAlerts = 0,
  onAddCrop,
  onAlerts,
  onChat,
  onProfile,
  onLogout,
}) {
  return (
    <header className="main-header">
      <div className="header-left">
        <img src={logoIcon} alt="FarmOps Logo" />
        <div className="header-title-group">
          <h1>Farmer Dashboard</h1>
          <p id="welcomeMessage">Welcome back{userName ? `, ${userName}` : ''}</p>
        </div>
      </div>
      <div className="header-actions">
        <RatingBadge />
        <button
          className="action-btn add-crop-btn"
          id="headerAddCropBtn"
          type="button"
          onClick={onAddCrop}
        >
          <img src={addIcon} alt="" />
          Add Crop
        </button>
        <button
          className="action-btn alert-btn"
          id="alertsBtn"
          type="button"
          onClick={onAlerts}
        >
          Alerts
          {highAlerts > 0 ? (
            <span className="alerts-badge" id="alertsBadge">
              {highAlerts}
            </span>
          ) : null}
        </button>
        <button
          className="icon-btn"
          title="Chat with Supervisor"
          id="chatWithSupervisorBtn"
          type="button"
          onClick={onChat}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        </button>
        <button
          className="icon-btn"
          title="Profile Settings"
          type="button"
          onClick={onProfile}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06A2 2 0 1 1 7 4.34l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06A2 2 0 1 1 19.66 7l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
        <button
          className="icon-btn"
          title="Logout"
          id="logoutBtn"
          type="button"
          onClick={onLogout}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
        </button>
      </div>
    </header>
  );
}
