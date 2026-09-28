import './CheckOutButton.css';

export default function CheckOutButton({ 
  onCheckOut, 
  isLoading = false, 
  disabled = false,
  location,
  requirePhoto = false,
  requireLocation = true,
  hoursWorked = 0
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
        alert('Location access is required for check-out. Please enable location permissions.');
        return;
      }
    }
    
    let photo = null;
    if (requirePhoto) {
      photo = await capturePhoto();
      if (!photo) return;
    }
    
    onCheckOut({ 
      timestamp: new Date().toISOString(),
      location: position ? {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy
      } : location,
      photo,
      hoursWorked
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

  const formatHours = (hours) => {
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    return `${h}h ${m}m`;
  };

  return (
    <button 
      className={`btn-checkout ${disabled ? 'disabled' : ''} ${isLoading ? 'loading' : ''}`}
      onClick={handleClick}
      disabled={disabled || isLoading}
      aria-label="Check out"
    >
      <span className="btn-icon">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="6" x2="12" y2="18" />
          <line x1="6" y1="12" x2="18" y2="12" />
        </svg>
      </span>
      <span className="btn-content">
        <span className="btn-text">
          {isLoading ? 'Checking Out...' : 'Check Out'}
        </span>
        {hoursWorked > 0 && !isLoading && (
          <span className="btn-subtext">Worked {formatHours(hoursWorked)}</span>
        )}
      </span>
      {isLoading && <span className="btn-spinner" aria-hidden="true"></span>}
    </button>
  );
}