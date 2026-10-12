import BackButton from '../../components/BackButton/BackButton';
import './CropDetail.css';
import { cropCatalog } from './cropCatalog';

const cropDetails = {
  Wheat: {
    area: '15 acres',
    sowingDate: '2025-11-15',
    harvestDate: '2026-04-20',
    growthDuration: '156 days',
    daysRemaining: '50 days',
    healthScore: 85,
    growthStage: 'Vegetative',
    lastInspection: '2026-03-01',
    fieldArea: '15 acres',
    soilType: 'Loamy',
    irrigationMethod: 'Drip Irrigation',
    season: 'Rabi',
    category: 'Cereal',
    variety: 'HD-2967',
    expectedYield: '45 quintals/acre',
    status: 'growing',
    activities: [
      { name: 'Fertilizer Application', date: '2026-02-28', type: 'fertilizer', status: 'Completed' },
      { name: 'Irrigation', date: '2026-02-25', type: 'irrigation', status: 'Completed' },
      { name: 'Pest Control', date: '2026-02-20', type: 'pest', status: 'Completed' },
      { name: 'Field Inspection', date: '2026-02-15', type: 'inspection', status: 'Completed' }
    ]
  },
  Rice: {
    area: '18 acres',
    sowingDate: '2025-09-05',
    harvestDate: '2025-12-28',
    growthDuration: '114 days',
    daysRemaining: '0 days',
    healthScore: 92,
    growthStage: 'Maturity',
    lastInspection: '2025-12-15',
    fieldArea: '18 acres',
    soilType: 'Clay Loam',
    irrigationMethod: 'Flood Irrigation',
    season: 'Kharif',
    category: 'Cereal',
    variety: 'MTU 7029',
    expectedYield: '52 quintals/acre',
    status: 'ready',
    activities: [
      { name: 'Fertilizer Application', date: '2025-12-20', type: 'fertilizer', status: 'Completed' },
      { name: 'Irrigation', date: '2025-12-18', type: 'irrigation', status: 'Completed' },
      { name: 'Pest Control', date: '2025-12-12', type: 'pest', status: 'Completed' }
    ]
  },
  Corn: {
    area: '9 acres',
    sowingDate: '2025-12-01',
    harvestDate: '2026-04-10',
    growthDuration: '130 days',
    daysRemaining: '74 days',
    healthScore: 78,
    growthStage: 'Flowering',
    lastInspection: '2026-02-22',
    fieldArea: '9 acres',
    soilType: 'Sandy Loam',
    irrigationMethod: 'Sprinkler',
    season: 'Rabi',
    category: 'Grain',
    variety: 'Hybrid 88',
    expectedYield: '40 quintals/acre',
    status: 'planned',
    activities: [
      { name: 'Seed Treatment', date: '2025-11-28', type: 'fertilizer', status: 'Completed' },
      { name: 'Field Inspection', date: '2026-02-18', type: 'inspection', status: 'Completed' }
    ]
  },
  Tomatoes: {
    area: '6 acres',
    sowingDate: '2025-08-18',
    harvestDate: '2025-10-30',
    growthDuration: '105 days',
    daysRemaining: '0 days',
    healthScore: 90,
    growthStage: 'Harvested',
    lastInspection: '2025-10-25',
    fieldArea: '6 acres',
    soilType: 'Loamy',
    irrigationMethod: 'Drip Irrigation',
    season: 'Summer',
    category: 'Vegetable',
    variety: 'Arka Rakshak',
    expectedYield: '32 quintals/acre',
    status: 'harvested',
    activities: [
      { name: 'Harvest', date: '2025-10-30', type: 'fertilizer', status: 'Completed' },
      { name: 'Irrigation', date: '2025-10-28', type: 'irrigation', status: 'Completed' }
    ]
  }
};

export default function CropDetail({ cropId = 'crop-1', onBack }) {
  const crop = cropCatalog.find((item) => item.id === cropId) || cropCatalog[0];
  const detail = cropDetails[crop.name] || cropDetails.Wheat;

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    window.history.back();
  };

  const getStatusClass = (status) => {
    if (status === 'growing') return 'badge-growing';
    if (status === 'ready') return 'badge-ready';
    if (status === 'harvested') return 'badge-harvested';
    return 'badge-planned';
  };

  return (
    <div className="crop-details-page">
      <main className="crop-details-main-content">
        <div className="crop-top-bar">
          <div className="crop-top-bar-left">
            <BackButton onClick={handleBack} />
            <h1 className="crop-page-title">Crop Details</h1>
          </div>

          <div className="crop-header-actions">
            <button className="edit-btn" type="button">Edit Crop</button>
            <button className="manage-btn" type="button">Manage Timeline</button>
          </div>
        </div>

        <div className="crop-info-header">
          <div className="crop-name-area">
            <h2>{crop.name}</h2>
            <span className="crop-area">{detail.area}</span>
          </div>
          <span className={`badge ${getStatusClass(detail.status)}`}>{detail.status}</span>
        </div>

        <div className="details-grid">
          <div className="detail-card">
            <div className="card-header">
              <h3>Timeline</h3>
            </div>
            <div className="card-body">
              <div className="info-row">
                <span className="label">Sowing Date</span>
                <span className="value">{detail.sowingDate}</span>
              </div>
              <div className="info-row">
                <span className="label">Harvest Date</span>
                <span className="value">{detail.harvestDate}</span>
              </div>
              <div className="info-row">
                <span className="label">Growth Duration</span>
                <span className="value">{detail.growthDuration}</span>
              </div>
              <div className="info-row">
                <span className="label">Days Until Harvest</span>
                <span className="value">{detail.daysRemaining}</span>
              </div>
            </div>
          </div>

          <div className="detail-card">
            <div className="card-header">
              <h3>Health & Progress</h3>
            </div>
            <div className="card-body">
              <div className="health-display">
                <div className="health-circle">
                  <svg viewBox="0 0 36 36" className="circular-chart" aria-label={`${detail.healthScore}% health score`}>
                    <path className="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    <path
                      className="circle"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      strokeDasharray={`${detail.healthScore}, 100`}
                    />
                    <text x="18" y="20.35" className="percentage">{detail.healthScore}%</text>
                  </svg>
                </div>
                <span className="health-label">Crop Health Score</span>
              </div>

              <div className="info-row">
                <span className="label">Growth Stage</span>
                <span className="value">{detail.growthStage}</span>
              </div>
              <div className="info-row">
                <span className="label">Last Inspection</span>
                <span className="value">{detail.lastInspection}</span>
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
                <span className="value">{detail.fieldArea}</span>
              </div>
              <div className="info-row">
                <span className="label">Soil Type</span>
                <span className="value">{detail.soilType}</span>
              </div>
              <div className="info-row">
                <span className="label">Irrigation Method</span>
                <span className="value">{detail.irrigationMethod}</span>
              </div>
            </div>
          </div>

          <div className="detail-card">
            <div className="card-header">
              <h3>Season & Category</h3>
            </div>
            <div className="card-body">
              <div className="info-row">
                <span className="label">Season</span>
                <span className="value">{detail.season}</span>
              </div>
              <div className="info-row">
                <span className="label">Category</span>
                <span className="value">{detail.category}</span>
              </div>
              <div className="info-row">
                <span className="label">Variety</span>
                <span className="value">{detail.variety}</span>
              </div>
              <div className="info-row">
                <span className="label">Expected Yield</span>
                <span className="value">{detail.expectedYield}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="activities-section">
          <div className="section-header">
            <h3>Recent Activities</h3>
          </div>

          <div className="activities-list">
            {detail.activities.map((activity) => (
              <div className="activity-item" key={`${activity.name}-${activity.date}`}>
                <div className={`activity-icon activity-${activity.type}`} aria-hidden="true" />
                <div className="activity-details">
                  <span className="activity-name">{activity.name}</span>
                  <span className="activity-date">{activity.date}</span>
                </div>
                <span className="activity-status completed">{activity.status}</span>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
