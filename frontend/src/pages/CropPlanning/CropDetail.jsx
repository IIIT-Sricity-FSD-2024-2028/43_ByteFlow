import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import { cropsSlice, selectCrops } from '../../features/crops/slices';
import './CropDetail.css';

export default function CropDetail({ cropId: propCropId, onBack }) {
  const { cropId: paramCropId } = useParams();
  const cropId = propCropId || paramCropId;
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const cropState = useSelector(selectCrops);

  useEffect(() => {
    if (cropId) {
      dispatch(cropsSlice.fetchOne(cropId));
    } else {
      dispatch(cropsSlice.fetchItems());
    }
    return () => {
      dispatch(cropsSlice.clearDetail());
    };
  }, [cropId, dispatch]);

  const crop =
    (cropId &&
      ((cropState.current && String(cropState.current.id) === String(cropId) && cropState.current) ||
        cropState.items.find((item) => String(item.id) === String(cropId)))) ||
    cropState.items[0] ||
    null;

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    navigate(-1);
  };

  const getStatusClass = (status) => {
    if (status === 'growing') return 'badge-growing';
    if (status === 'ready') return 'badge-ready';
    if (status === 'harvested') return 'badge-harvested';
    return 'badge-planned';
  };

  if (!crop) {
    return (
      <div className="crop-details-page">
        <main className="crop-details-main-content">
          <div className="crop-top-bar">
            <div className="crop-top-bar-left">
              <BackButton onClick={handleBack} />
              <h1 className="crop-page-title">Crop Details</h1>
            </div>
          </div>
          <div style={{ padding: '24px', color: '#64748B' }}>
            {cropState.detailStatus === 'error' || cropState.status === 'error'
              ? cropState.detailError || cropState.error || 'Could not load crop details.'
              : 'Loading crop details...'}
          </div>
        </main>
      </div>
    );
  }

  const cropName = crop.name || crop.cropName || 'Crop';
  const sowingDate = crop.sowingDate || crop.plantingDate || 'N/A';
  const harvestDate = crop.harvestDate || 'N/A';
  const healthScore = Number.isFinite(Number(crop.health)) ? Number(crop.health) : 100;
  const activities = Array.isArray(crop.timeline) ? crop.timeline : Array.isArray(crop.activities) ? crop.activities : [];
  const areaLabel = `${crop.area || 0} ${crop.areaUnit || 'acres'}`;

  let growthDuration = 'N/A';
  let daysRemaining = 'N/A';
  if (crop.sowingDate && crop.harvestDate) {
    const startMs = new Date(crop.sowingDate).getTime();
    const endMs = new Date(crop.harvestDate).getTime();
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs) {
      growthDuration = `${Math.round((endMs - startMs) / 86400000)} days`;
      const rem = Math.max(0, Math.round((endMs - Date.now()) / 86400000));
      daysRemaining = `${rem} days`;
    }
  }

  return (
    <div className="crop-details-page">
      <main className="crop-details-main-content">
        <div className="crop-top-bar">
          <div className="crop-top-bar-left">
            <BackButton onClick={handleBack} />
            <h1 className="crop-page-title">Crop Details</h1>
          </div>

          <div className="crop-header-actions">
            <button
              className="edit-btn"
              type="button"
              onClick={() => navigate(crop.planId ? `/farmer/crop-plans/${crop.planId}/edit` : '/farmer/crops')}
            >
              Edit Crop
            </button>
            <button
              className="manage-btn"
              type="button"
              onClick={() => navigate(`/farmer/crop-timeline?cropId=${encodeURIComponent(crop.id)}`)}
            >
              Manage Timeline
            </button>
          </div>
        </div>

        <div className="crop-info-header">
          <div className="crop-name-area">
            <h2>{cropName}</h2>
            <span className="crop-area">{areaLabel}</span>
          </div>
          <span className={`badge ${getStatusClass(crop.status)}`}>{crop.status || 'growing'}</span>
        </div>

        <div className="details-grid">
          <div className="detail-card">
            <div className="card-header">
              <h3>Timeline</h3>
            </div>
            <div className="card-body">
              <div className="info-row">
                <span className="label">Sowing Date</span>
                <span className="value">{sowingDate}</span>
              </div>
              <div className="info-row">
                <span className="label">Harvest Date</span>
                <span className="value">{harvestDate}</span>
              </div>
              <div className="info-row">
                <span className="label">Growth Duration</span>
                <span className="value">{growthDuration}</span>
              </div>
              <div className="info-row">
                <span className="label">Days Until Harvest</span>
                <span className="value">{daysRemaining}</span>
              </div>
            </div>
          </div>

          <div className="detail-card">
            <div className="card-header">
              <h3>Health &amp; Progress</h3>
            </div>
            <div className="card-body">
              <div className="health-display">
                <div className="health-circle">
                  <svg viewBox="0 0 36 36" className="circular-chart" aria-label={`${healthScore}% health score`}>
                    <path className="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    <path
                      className="circle"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      strokeDasharray={`${healthScore}, 100`}
                    />
                    <text x="18" y="20.35" className="percentage">{healthScore}%</text>
                  </svg>
                </div>
                <span className="health-label">Crop Health Score</span>
              </div>

              <div className="info-row">
                <span className="label">Growth Stage</span>
                <span className="value">{crop.stage || crop.status || 'N/A'}</span>
              </div>
              <div className="info-row">
                <span className="label">Timeline Status</span>
                <span className="value">{crop.timelineStatus || 'pending'}</span>
              </div>
            </div>
          </div>

          <div className="detail-card">
            <div className="card-header">
              <h3>Field Information</h3>
            </div>
            <div className="card-body">
              <div className="info-row">
                <span className="label">Total Area</span>
                <span className="value">{areaLabel}</span>
              </div>
              <div className="info-row">
                <span className="label">Soil Type</span>
                <span className="value">{crop.soilType || 'N/A'}</span>
              </div>
              <div className="info-row">
                <span className="label">Irrigation Method</span>
                <span className="value">{crop.irrigationType || 'N/A'}</span>
              </div>
            </div>
          </div>

          <div className="detail-card">
            <div className="card-header">
              <h3>Season &amp; Category</h3>
            </div>
            <div className="card-body">
              <div className="info-row">
                <span className="label">Season</span>
                <span className="value">{crop.season || 'N/A'}</span>
              </div>
              <div className="info-row">
                <span className="label">Field</span>
                <span className="value">{crop.field || 'N/A'}</span>
              </div>
              <div className="info-row">
                <span className="label">Variety</span>
                <span className="value">{crop.variety || 'N/A'}</span>
              </div>
              <div className="info-row">
                <span className="label">Expected Yield</span>
                <span className="value">{crop.expectedYield ? `${crop.expectedYield} qtl` : 'N/A'}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="activities-section">
          <div className="section-header">
            <h3>Recent Activities</h3>
          </div>

          <div className="activities-list">
            {activities.length === 0 ? (
              <div className="activity-item">
                <div className="activity-details">
                  <span className="activity-name">No scheduled activities yet.</span>
                </div>
              </div>
            ) : (
              activities.map((activity, idx) => (
                <div className="activity-item" key={activity.id || `${activity.title || activity.name}-${idx}`}>
                  <div className={`activity-icon activity-${activity.type || 'other'}`} aria-hidden="true" />
                  <div className="activity-details">
                    <span className="activity-name">{activity.title || activity.name}</span>
                    <span className="activity-date">{activity.date || activity.start || 'N/A'}</span>
                  </div>
                  <span className={`activity-status ${activity.status === 'completed' ? 'completed' : ''}`}>
                    {activity.status || 'pending'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
