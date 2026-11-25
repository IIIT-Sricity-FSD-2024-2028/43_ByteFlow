import React, { useState, useEffect, useMemo } from 'react';
import api from '../../../services/apiClient';
import { cropPlanningApi } from '../../../features/cropPlanning/api';
import { goTo } from '../../../services/navigation';
import { CropWorkspaceTabs } from '../../../features/cropPlanning/components';
import { IRRIGATION_TYPES, SOIL_TYPES } from '../../../features/farmWeather/constants';
import { allowSaved, harvestLimits, sowingLimits } from '../../../utils/dateLimits';
import './CropPlanning.css';

const cropEmojis = {
  Wheat: '🌾',
  Rice: '🍚',
  Corn: '🌽',
  Tomatoes: '🍅',
  Cotton: '🧵',
  Sugarcane: '🎋',
  Potatoes: '🥔',
  Onions: '🧅',
};

export default function CropPlanning({ onBack, onNavigate }) {
  const [crops, setCrops] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal states
  const [showAddEditModal, setShowAddEditModal] = useState(false);
  const [editingCrop, setEditingCrop] = useState(null);
  const [detailsCrop, setDetailsCrop] = useState(null);

  // Form states
  const [cropName, setCropName] = useState('');
  const [cropArea, setCropArea] = useState('');
  const [sowingDate, setSowingDate] = useState('');
  const [harvestDate, setHarvestDate] = useState('');
  const [cropSeason, setCropSeason] = useState('Rabi');
  const [cropStatus, setCropStatus] = useState('growing');
  const [cropSoil, setCropSoil] = useState('');
  const [cropIrrigation, setCropIrrigation] = useState('');
  const [cropFormError, setCropFormError] = useState('');
  const [land, setLand] = useState(null);

  const fetchCrops = async () => {
    setLoading(true);
    try {
      const data = await api.getCrops();
      setCrops(data || []);
    } catch (err) {
      console.error('Failed to load crops:', err);
    } finally {
      setLoading(false);
    }
  };

  // The farmer's registered landholding and what the other crops have left free,
  // in acres, which is the unit this legacy form records crops in.
  const loadLand = async (cropId) => {
    try {
      setLand(await cropPlanningApi.land({ unit: 'Acres', cropId }));
    } catch {
      setLand(null);
    }
  };

  useEffect(() => {
    fetchCrops();
    loadLand();
  }, []);

  const stats = useMemo(() => {
    const total = crops.length;
    const growing = crops.filter((c) => c.status === 'growing').length;
    const ready = crops.filter((c) => c.status === 'ready').length;
    const totalArea = crops.reduce((sum, c) => sum + (parseFloat(c.area) || 0), 0);

    return {
      total,
      growing,
      ready,
      totalArea: totalArea.toFixed(1),
    };
  }, [crops]);

  const openEditModal = (crop) => {
    setEditingCrop(crop);
    setCropName(crop.name || crop.cropName || '');
    setCropArea(crop.area || '');
    setSowingDate(crop.sowingDate || crop.plantingDate || '');
    setHarvestDate(crop.harvestDate || '');
    setCropSeason(crop.season || 'Rabi');
    setCropStatus(crop.status || 'growing');
    setCropSoil(crop.soilType || '');
    setCropIrrigation(crop.irrigationType || '');
    // The crop being edited does not count against its own new area.
    loadLand(crop.id);
    setShowAddEditModal(true);
  };

  /** Land still free for this crop, or null when the profile has no land area yet. */
  const freeLand = land?.registered ? Number(land.remaining ?? 0) : null;

  const handleSaveCrop = async (e) => {
    e.preventDefault();
    setCropFormError('');
    const name = String(cropName || '').trim();
    const area = Number(cropArea);
    if (!name) {
      setCropFormError('Crop name is required.');
      return;
    }
    if (!Number.isFinite(area) || area <= 0 || area > 100000) {
      setCropFormError('Area must be a number between 0 and 100000.');
      return;
    }
    if (freeLand !== null && area > freeLand) {
      const unit = land.registered.unit;
      setCropFormError(
        `Only ${freeLand} ${unit} of your ${land.registered.area} ${unit} is still free` +
          `${land.allocated > 0 ? ` (${land.allocated} ${unit} is already allocated to your other crops)` : ''}. ` +
          `Enter ${freeLand} ${unit} or less.`,
      );
      return;
    }
    if (sowingDate && harvestDate && harvestDate < sowingDate) {
      setCropFormError('Harvest date cannot be before the sowing date.');
      return;
    }
    const payload = {
      name: cropName,
      cropName: cropName,
      area: parseFloat(cropArea) || 0,
      season: cropSeason,
      sowingDate,
      harvestDate,
      status: cropStatus,
      soilType: cropSoil,
      irrigationType: cropIrrigation,
    };

    try {
      if (editingCrop) {
        await api.updateCrop(editingCrop.id, payload);
        window.showToast('Crop updated successfully!', 'success');
      } else {
        await api.createCrop(payload);
        window.showToast('Crop added successfully!', 'success');
      }
      setShowAddEditModal(false);
      fetchCrops();
    } catch (err) {
      setCropFormError(err?.message || 'Failed to save crop.');
    }
  };

  const handleDelete = async (cropId) => {
    if (!window.confirm('Are you sure you want to delete this crop cycle?')) return;
    try {
      await api.deleteCrop(cropId);
      alert('Crop deleted successfully.');
      fetchCrops();
    } catch {
      alert('Failed to delete crop.');
    }
  };

  return (
    <div className="crop-planning-page">
      <div className="container">
        {/* Header */}
        <header className="page-header">
          <div className="header-left">
            <button
              className="back-btn"
              onClick={() => (onBack ? onBack() : onNavigate ? onNavigate('dashboard') : window.history.back())}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
            </button>
            <h1 className="page-title">Crops</h1>
          </div>
          <div>
            <button className="add-crop-btn" onClick={() => goTo('/farmer/crop-plans/new')}>
              <img src="/assets/farmer/add.png" alt="" style={{ width: 14, height: 14 }} />
              Plan a crop
            </button>
          </div>
        </header>

        <CropWorkspaceTabs active="records" />

        {/* Stats Row */}
        <div className="stats-row">
          <div className="stat-card">
            <p className="stat-label">Total Crops</p>
            <h2 className="stat-value">{stats.total}</h2>
          </div>
          <div className="stat-card">
            <p className="stat-label">Growing</p>
            <h2 className="stat-value">{stats.growing}</h2>
          </div>
          <div className="stat-card">
            <p className="stat-label">Ready to Harvest</p>
            <h2 className="stat-value">{stats.ready}</h2>
          </div>
          <div className="stat-card">
            <p className="stat-label">Total Area</p>
            <h2 className="stat-value">{stats.totalArea} acres</h2>
          </div>
        </div>

        {/* Crops Grid */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#6B7280' }}>
            Loading crops...
          </div>
        ) : crops.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#6B7280' }}>
            No crops planned yet. Click "Add Crop" to plan one with your supervisor.
          </div>
        ) : (
          <div className="crops-grid">
            {crops.map((crop) => {
              const name = crop.name || crop.cropName || 'Crop';
              const emoji = cropEmojis[name] || '🌱';
              const statusClass =
                crop.status === 'ready'
                  ? 'badge-ready'
                  : crop.status === 'harvested'
                  ? 'badge-harvested'
                  : 'badge-growing';

              return (
                <div key={crop.id} className="crop-card">
                  <div className="crop-header">
                    <div className="crop-title-row">
                      <div className="crop-icon-box">{emoji}</div>
                      <div>
                        <h3 className="crop-name">{name}</h3>
                        <p className="crop-area">{crop.area || 0} acres</p>
                      </div>
                    </div>
                    <span className={`badge ${statusClass}`}>{crop.status || 'growing'}</span>
                  </div>

                  <div className="crop-body">
                    <div className="date-row">
                      <div>
                        <span className="date-label">Sowing Date</span>
                        <span className="date-value">{crop.sowingDate || crop.plantingDate || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="date-label">Harvest Date</span>
                        <span className="date-value">{crop.harvestDate || 'N/A'}</span>
                      </div>
                    </div>

                    <div className="action-buttons">
                      <button
                        className="btn btn-outline"
                        onClick={() => setDetailsCrop(crop)}
                      >
                        View Details
                      </button>
                      <button
                        className="btn btn-primary"
                        onClick={() => openEditModal(crop)}
                      >
                        Edit
                      </button>
                      <button
                        className="btn btn-danger"
                        onClick={() => handleDelete(crop.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>

      {/* Add / Edit Modal */}
      {showAddEditModal && (
        <div className="modal-overlay active" onClick={() => setShowAddEditModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">{editingCrop ? 'Edit Crop' : 'Plan New Crop'}</h3>
            <form onSubmit={handleSaveCrop}>
              <div className="form-group">
                <label>Crop Name</label>
                <input
                  type="text"
                  value={cropName}
                  onChange={(e) => setCropName(e.target.value)}
                  placeholder="e.g. Wheat, Rice, Corn, Tomatoes"
                  required
                />
              </div>

              <div className="form-group">
                <label>Area (Acres)</label>
                <input
                  type="number"
                  step="0.1"
                  value={cropArea}
                  onChange={(e) => setCropArea(e.target.value)}
                  placeholder="e.g. 5.5"
                  required
                />
                {freeLand !== null && (
                  <small style={{ color: '#6B7280', marginTop: 4, display: 'block' }}>
                    {land.registered.area} {land.registered.unit} registered · {land.allocated} {land.registered.unit} in use ·{' '}
                    {freeLand} {land.registered.unit} free
                  </small>
                )}
              </div>

              <div className="form-group">
                <label>Sowing Date</label>
                <input
                  type="date"
                  {...allowSaved(sowingLimits(), editingCrop?.sowingDate || editingCrop?.plantingDate)}
                  value={sowingDate}
                  onChange={(e) => setSowingDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Harvest Date</label>
                <input
                  type="date"
                  {...harvestLimits(sowingDate, editingCrop?.harvestDate)}
                  value={harvestDate}
                  onChange={(e) => setHarvestDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Season</label>
                <select value={cropSeason} onChange={(e) => setCropSeason(e.target.value)}>
                  <option value="Kharif">Kharif</option>
                  <option value="Rabi">Rabi</option>
                  <option value="Zaid">Zaid</option>
                </select>
              </div>

              <div className="form-group">
                <label>Soil type</label>
                <select value={cropSoil} onChange={(e) => setCropSoil(e.target.value)}>
                  <option value="">Not sure</option>
                  {/* Keep a saved value that is not in the list, e.g. "Alluvial Soil". */}
                  {cropSoil && !SOIL_TYPES.includes(cropSoil) && <option value={cropSoil}>{cropSoil}</option>}
                  {SOIL_TYPES.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </div>

              <div className="form-group">
                <label>Irrigation type</label>
                <select value={cropIrrigation} onChange={(e) => setCropIrrigation(e.target.value)}>
                  <option value="">Not sure</option>
                  {/* Keep a saved value that is not in the list, e.g. "Alluvial Soil". */}
                  {cropIrrigation && !IRRIGATION_TYPES.includes(cropIrrigation) && <option value={cropIrrigation}>{cropIrrigation}</option>}
                  {IRRIGATION_TYPES.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </div>

              <div className="form-group">
                <label>Status</label>
                <select value={cropStatus} onChange={(e) => setCropStatus(e.target.value)}>
                  <option value="growing">Growing</option>
                  <option value="ready">Ready to Harvest</option>
                  <option value="harvested">Harvested</option>
                  <option value="planned">Planned</option>
                </select>
              </div>

              {cropFormError && (
                <div className="form-error" role="alert" style={{ color: '#b91c1c', marginBottom: 10 }}>
                  {cropFormError}
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setShowAddEditModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingCrop ? 'Update Crop' : 'Save Crop'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Crop Details Modal */}
      {detailsCrop && (
        <div className="modal-overlay active" onClick={() => setDetailsCrop(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">
              {detailsCrop.name || detailsCrop.cropName} Details
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '14px' }}>
              <div><strong>Status:</strong> {detailsCrop.status}</div>
              <div><strong>Cultivated Area:</strong> {detailsCrop.area} acres</div>
              <div><strong>Sowing Date:</strong> {detailsCrop.sowingDate || detailsCrop.plantingDate || 'N/A'}</div>
              <div><strong>Target Harvest:</strong> {detailsCrop.harvestDate || 'N/A'}</div>
              <div><strong>Timeline Status:</strong> {detailsCrop.timelineStatus || 'Active'}</div>
              {detailsCrop.timeline && detailsCrop.timeline.length > 0 && (
                <div>
                  <strong>Scheduled Activities:</strong>
                  <ul style={{ margin: '8px 0 0 16px', padding: 0 }}>
                    {detailsCrop.timeline.map((item, idx) => (
                      <li key={idx} style={{ marginBottom: '4px' }}>
                        {item.title} ({item.date}) - {item.status}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div className="modal-actions" style={{ marginTop: '24px' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setDetailsCrop(null);
                  if (onNavigate) onNavigate('crop-timeline');
                }}
              >
                Open in Timeline &rarr;
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setDetailsCrop(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
