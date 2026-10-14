import plantIcon from '../../../assets/farmer-dashboard/plant.png';

export default function CropsList({ crops = [], locked = false, lockedMessage = '', onCropClick }) {
  if (locked) {
    return (
      <div className="no-data locked-message" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#92400E' }}>
        🔒 {lockedMessage || 'Complete supervisor onboarding to access this feature.'}
      </div>
    );
  }

  if (!crops.length) {
    return <div className="no-data">No crops found. Add a crop to get started.</div>;
  }

  return crops.slice(0, 4).map((crop) => (
    <div
      className="crop-item"
      key={crop.id || crop.name || crop.cropName}
      onClick={() => onCropClick?.(crop)}
      style={{ cursor: 'pointer' }}
    >
      <div className="crop-icon">
        <img src={plantIcon} alt="Crop" />
      </div>
      <div className="crop-details">
        <span className="crop-name">{crop.name || crop.cropName || 'Unnamed Crop'}</span>
        <span className="crop-info">Status: {crop.status || crop.stage || 'Unknown'}</span>
        <span className="crop-info">
          Sowing Date: {crop.sowingDate || crop.plantingDate ? new Date(crop.sowingDate || crop.plantingDate).toLocaleDateString() : 'Not set'}
          {crop.acreage || crop.area ? ` (${crop.acreage || crop.area} acres)` : ''}
        </span>
      </div>
    </div>
  ));
}
