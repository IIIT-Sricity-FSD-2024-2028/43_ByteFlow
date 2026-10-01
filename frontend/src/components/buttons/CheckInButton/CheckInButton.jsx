import './CheckInButton.css';

export default function CheckInButton({ 
  onCheckIn, 
  isLoading = false, 
  disabled = false,
  location,
  requirePhoto = false,
  requireLocation = true
}) {
  const handleClick = async () => {
    if (disabled || isLoading) return;
    
    let position = null;
    
    if (requireLocation && navigator.geolocation) {
      try {
        position = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
          });
        });
      } catch (err) {
        alert('Location access is required for check-in. Please enable location permissions.');
        return;
      }
    }
    
    let photo = null;
    if (requirePhoto) {
      photo = await capturePhoto();
      if (!photo) return;
    }
    
    onCheckIn({ 
      timestamp: new Date().toISOString(),
      location: position ? {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy
      } : location,
      photo
    });
  };
  
  const capturePhoto = () => {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.capture = 'environment';
      input.style.display = 'none';
      
      input.onchange = (e) => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => resolve(event.target.result);
          reader.readAsDataURL(file);
        } else {
          resolve(null);
        }
      };
      
      document.body.appendChild(input);
      input.click();
      document.body.removeChild(input);
    });
  };

  return (
    <button 
      className={`btn-checkin ${disabled ? 'disabled' : ''} ${isLoading ? 'loading' : ''}`}
      onClick={handleClick}
      disabled={disabled || isLoading}
      aria-label="Check in"
    >
      <span className="btn-icon">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      </span>
      <span className="btn-text">
        {isLoading ? 'Checking In...' : 'Check In'}
      </span>
      {isLoading && <span className="btn-spinner" aria-hidden="true"></span>}
    </button>
  );
}