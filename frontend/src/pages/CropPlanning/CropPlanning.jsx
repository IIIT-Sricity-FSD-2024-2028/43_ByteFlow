import { useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import { useToast } from '../../components/feedback/ToastProvider';
import { cropsSlice, selectCrops } from '../../features/crops/slices';
import './CropPlanning.css';

const cropMeta = {
  Wheat: { emoji: '🌾', accent: 'wheat' },
  Rice: { emoji: '🍚', accent: 'rice' },
  Corn: { emoji: '🌽', accent: 'corn' },
  Tomatoes: { emoji: '🍅', accent: 'tomato' },
  Cotton: { emoji: '🧵', accent: 'cotton' },
  Sugarcane: { emoji: '🎋', accent: 'sugarcane' },
  Potatoes: { emoji: '🥔', accent: 'potato' },
  Onions: { emoji: '🧅', accent: 'onion' },
};

export default function CropPlanning({ onBack, onViewDetails }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const cropState = useSelector(selectCrops);
  const crops = cropState.items;

  useEffect(() => {
    dispatch(cropsSlice.fetchItems());
  }, [dispatch]);

  const stats = useMemo(() => {
    const totalCrops = crops.length;
    const growing = crops.filter((crop) => crop.status === 'growing').length;
    const ready = crops.filter((crop) => crop.status === 'ready').length;
    const totalArea = crops.reduce((sum, crop) => sum + (Number(crop.area) || 0), 0);

    return [
      { label: 'Total Crops', value: totalCrops },
      { label: 'Growing', value: growing },
      { label: 'Ready to Harvest', value: ready },
      { label: 'Total Area', value: `${totalArea.toFixed(1)} acres` },
    ];
  }, [crops]);

  const plannedCrops = crops.filter((crop) => crop.status === 'planned');

  function handleBack() {
    if (onBack) {
      onBack();
      return;
    }
    navigate(-1);
  }

  function handleAddCrop() {
    navigate('/farmer/crop-plans/new');
  }

  function handleViewCrop(id) {
    if (onViewDetails) {
      onViewDetails(id);
      return;
    }
    navigate(`/farmer/crop-timeline?cropId=${encodeURIComponent(id)}`);
  }

  function handleEditCrop(crop) {
    if (crop?.planId) {
      navigate(`/farmer/crop-plans/${crop.planId}/edit`);
      return;
    }
    navigate('/farmer/crops');
  }

  async function handleDeleteCrop(id) {
    try {
      await dispatch(cropsSlice.deleteItem(id)).unwrap();
      showToast('Crop deleted successfully.', 'success');
    } catch (error) {
      showToast(typeof error === 'string' ? error : error?.message || 'Failed to delete crop.', 'error');
    }
  }

  return (
    <div className="crop-planning-page">
      <header className="crop-page-header">
        <div className="crop-header-left">
          <BackButton onClick={handleBack} />
          <div className="crop-header-title-group">
            <h1 className="crop-page-title">Crop Planning</h1>
          </div>
        </div>

        <div className="crop-header-actions">
          <button className="add-crop-btn" onClick={handleAddCrop} type="button">
            <span className="add-crop-icon" aria-hidden="true">＋</span>
            Add Crop
          </button>
        </div>
      </header>

      <main className="crop-main-content">
        <div className="crop-stats-row">
          {stats.map((stat) => (
            <div className="crop-stat-card" key={stat.label}>
              <p className="crop-stat-label">{stat.label}</p>
              <h1 className="crop-stat-value">{stat.value}</h1>
            </div>
          ))}
        </div>

        {cropState.status === 'error' && (
          <div className="crop-empty-state" role="alert">
            {cropState.error || 'Failed to load crops.'}{' '}
            <button type="button" className="btn btn-outline" onClick={() => dispatch(cropsSlice.fetchItems())}>
              Retry
            </button>
          </div>
        )}

        <div className="crop-cards-grid">
          {crops.map((crop) => {
            const name = crop.name || crop.cropName || 'Crop';
            const meta = cropMeta[name] || { emoji: '🌱', accent: 'default' };
            const statusClass =
              crop.status === 'harvested'
                ? 'badge-harvested'
                : crop.status === 'ready'
                  ? 'badge-ready'
                  : crop.status === 'planned'
                    ? 'badge-planned'
                    : 'badge-growing';

            return (
              <article className="crop-card" key={crop.id}>
                <div className="crop-card-header">
                  <div className="crop-title-row">
                    <span className={`crop-icon ${meta.accent}`} aria-hidden="true">
                      {meta.emoji}
                    </span>
                    <div className="crop-info">
                      <h3 className="crop-name">{name}</h3>
                    </div>
                  </div>
                  <span className={`crop-badge ${statusClass}`}>{crop.status}</span>
                </div>

                <div className="crop-card-body">
                  <div className="crop-date-row">
                    <div className="crop-date-item">
                      <span className="crop-date-label">Sowing Date</span>
                      <span className="crop-date-value">{crop.sowingDate || crop.plantingDate || 'N/A'}</span>
                    </div>
                    <div className="crop-date-item">
                      <span className="crop-date-label">Harvest Date</span>
                      <span className="crop-date-value">{crop.harvestDate || 'N/A'}</span>
                    </div>
                  </div>

                  <div className="crop-summary-row">
                    <span className="crop-area">{crop.area || 0} acres</span>
                    <span className="crop-season">{crop.season || 'N/A'}</span>
                  </div>

                  <div className="action-buttons">
                    <button className="btn btn-outline" onClick={() => handleViewCrop(crop.id)} type="button">
                      View Details
                    </button>
                    <button className="btn btn-primary" onClick={() => handleEditCrop(crop)} type="button">
                      Edit
                    </button>
                    <button className="btn btn-danger" onClick={() => handleDeleteCrop(crop.id)} type="button">
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <section className="crop-schedule-section">
          <div className="crop-schedule-header">
            <h2 className="crop-schedule-title">Upcoming Planting Schedule</h2>
          </div>

          <div className="crop-schedule-list">
            {plannedCrops.length === 0 ? (
              <div className="crop-empty-state">No crops planned yet. Add a new crop to get started.</div>
            ) : (
              plannedCrops.map((crop) => {
                const name = crop.name || crop.cropName || 'Crop';
                const meta = cropMeta[name] || { emoji: '🌱', accent: 'default' };

                return (
                  <div className="crop-schedule-item" key={crop.id}>
                    <div className="crop-schedule-info">
                      <span className={`crop-schedule-icon ${meta.accent}`} aria-hidden="true">
                        {meta.emoji}
                      </span>
                      <div className="crop-schedule-details">
                        <span className="crop-schedule-name">{name} ({crop.season || 'Season N/A'})</span>
                        <span className="crop-schedule-date">Planned: {crop.sowingDate || crop.plantingDate || 'N/A'}</span>
                      </div>
                    </div>
                    <span className="crop-schedule-badge">Planned</span>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
