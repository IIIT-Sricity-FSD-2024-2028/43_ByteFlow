import { useState, useEffect, useCallback } from 'react';
import BackButton from '../../components/BackButton/BackButton';
import { apiClient } from '../../services/apiClient';
import './EditResource.css';

const RESOURCE_TYPES = [
  { value: 'equipment', label: 'Equipment' },
  { value: 'fertilizer', label: 'Fertilizer' },
  { value: 'pesticide', label: 'Pesticide' },
  { value: 'seeds', label: 'Seeds' },
  { value: 'water', label: 'Water' },
];

const UNITS = [
  { value: 'kg', label: 'kg' },
  { value: 'liters', label: 'liters' },
  { value: 'meters', label: 'meters' },
  { value: 'units', label: 'units' },
  { value: 'others', label: 'others' },
];

export default function EditResource({ onNavigate, resourceId }) {
  const [formData, setFormData] = useState({
    type: '',
    name: '',
    quantity: '',
    unit: '',
    threshold: '',
    location: '',
    notes: '',
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const loadResource = useCallback(async () => {
    setLoading(true);
    try {
      const resource = await apiClient.getResource(resourceId);
      if (resource) {
        setFormData({
          type: resource.type || '',
          name: resource.name || '',
          quantity: resource.quantity || '',
          unit: resource.unit || '',
          threshold: resource.threshold || '',
          location: resource.location || '',
          notes: resource.notes || '',
        });
      }
    } catch (err) {
      console.error('Failed to load resource:', err);
      showToast('Failed to load resource data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [resourceId, showToast]);

  useEffect(() => {
    if (resourceId) {
      loadResource();
    }
  }, [resourceId, loadResource]);

  const validateForm = useCallback(() => {
    const newErrors = {};
    if (!formData.type) newErrors.type = 'Please select a resource type';
    if (!formData.name.trim()) newErrors.name = 'Please enter a resource name';
    if (!formData.quantity || parseInt(formData.quantity) <= 0) newErrors.quantity = 'Please enter a valid quantity';
    if (!formData.unit) newErrors.unit = 'Please select a unit';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [formData]);

  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: null }));
    }
  }, [errors]);

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSaving(true);
    try {
      const resourceData = {
        name: formData.name.trim(),
        type: formData.type,
        quantity: parseInt(formData.quantity),
        unit: formData.unit,
        threshold: parseInt(formData.threshold) || 0,
        location: formData.location.trim() || 'Not specified',
        notes: formData.notes.trim() || undefined,
      };

      await apiClient.updateResource(resourceId, resourceData);
      showToast('Resource updated successfully!');
      
      setTimeout(() => {
        onNavigate('resource-management');
      }, 1500);
    } catch (err) {
      console.error('Failed to update resource:', err);
      showToast('Failed to update resource. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  }, [formData, validateForm, showToast, onNavigate, resourceId]);

  const handleCancel = useCallback(() => {
    onNavigate('resource-management');
  }, [onNavigate]);

  if (loading) {
    return (
      <div className="edit-resource-page">
        <header className="page-header">
          <div className="page-header-content">
            <div className="header-left">
              <BackButton onClick={handleCancel} />
              <div className="header-title-group">
                <h1 className="page-title">Edit Resource</h1>
              </div>
            </div>
          </div>
        </header>
        <div className="content">
          <div className="resource-form-container">
            <div className="state-container">
              <div className="spinner" />
              <h3 className="state-title">Loading resource...</h3>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="edit-resource-page">
      <header className="page-header">
        <div className="page-header-content">
          <div className="header-left">
            <BackButton onClick={handleCancel} />
            <div className="header-title-group">
              <h1 className="page-title">Edit Resource</h1>
              <p className="page-subtitle">Update inventory item details</p>
            </div>
          </div>
        </div>
      </header>

      <div className="content">
        <div className="resource-form-container">
          <form className="resource-form" onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="resourceType">Resource Type</label>
              <select
                id="resourceType"
                name="type"
                value={formData.type}
                onChange={handleChange}
                className={errors.type ? 'error' : ''}
                required
              >
                <option value="">Select type...</option>
                {RESOURCE_TYPES.map(({ value, label }) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              {errors.type && <span className="error-message">{errors.type}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="resourceName">Name</label>
              <input
                type="text"
                id="resourceName"
                name="name"
                placeholder="Resource name"
                value={formData.name}
                onChange={handleChange}
                className={errors.name ? 'error' : ''}
                required
              />
              {errors.name && <span className="error-message">{errors.name}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="resourceQuantity">Quantity</label>
              <input
                type="number"
                id="resourceQuantity"
                name="quantity"
                placeholder="0"
                value={formData.quantity}
                onChange={handleChange}
                className={errors.quantity ? 'error' : ''}
                min="1"
                required
              />
              {errors.quantity && <span className="error-message">{errors.quantity}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="resourceUnit">Unit</label>
              <select
                id="resourceUnit"
                name="unit"
                value={formData.unit}
                onChange={handleChange}
                className={errors.unit ? 'error' : ''}
                required
              >
                <option value="">Select unit...</option>
                {UNITS.map(({ value, label }) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              {errors.unit && <span className="error-message">{errors.unit}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="resourceThreshold">Threshold (Alert Level)</label>
              <input
                type="number"
                id="resourceThreshold"
                name="threshold"
                placeholder="Alert when below this"
                value={formData.threshold}
                onChange={handleChange}
                min="0"
              />
            </div>

            <div className="form-group">
              <label htmlFor="resourceLocation">Location</label>
              <input
                type="text"
                id="resourceLocation"
                name="location"
                placeholder="Storage location"
                value={formData.location}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="resourceNotes">Notes</label>
              <textarea
                id="resourceNotes"
                name="notes"
                placeholder="Additional notes..."
                value={formData.notes}
                onChange={handleChange}
                rows={4}
              />
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleCancel}
                disabled={saving}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>

      {toast && (
        <div className={`toast show ${toast.type === 'error' ? 'error' : ''}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}