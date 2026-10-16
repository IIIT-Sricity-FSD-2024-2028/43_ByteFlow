import { useState, useEffect, useCallback } from 'react';
import BackButton from '../../components/BackButton/BackButton';
import { apiClient } from '../../services/apiClient';
import './AddNewResource.css';

// Maps an onboarding lock state to the page that resolves it (mirrors the
// Resource Management list so a locked farmer gets the same guidance here).
function getLockAction(state) {
  switch (state) {
    case 'profile_incomplete':
      return { view: 'settings', label: 'Complete Profile' };
    case 'no_supervisor':
      return { view: 'find-supervisor', label: 'Choose a Supervisor' };
    case 'payment_pending':
      return { view: 'payment', label: 'Complete Payment' };
    default:
      return null;
  }
}

function looksLikeOnboardingError(message) {
  return /profile|supervisor|payment/i.test(message || '');
}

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

export default function AddNewResource({ onNavigate }) {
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
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [lockInfo, setLockInfo] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  // Resource creation is gated by the backend farmer-onboarding guard. Check the
  // (unguarded) onboarding status up front so a locked farmer is guided to the
  // missing step instead of filling a form only to get a 403 on submit.
  useEffect(() => {
    let cancelled = false;
    apiClient
      .getFarmerProfileStatus()
      .then((status) => {
        if (!cancelled && status?.locked) setLockInfo(status);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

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

    setLoading(true);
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

      await apiClient.createResource(resourceData);
      showToast('Resource added successfully!');
      
      setTimeout(() => {
        onNavigate('resource-management');
      }, 1500);
    } catch (err) {
      console.error('Failed to create resource:', err);
      const message =
        err?.message || 'Failed to add resource. Please try again.';
      // A 403 from the onboarding guard is not a generic failure — surface the
      // actionable onboarding lock and keep the user on the form.
      if (looksLikeOnboardingError(message)) {
        const status = await apiClient
          .getFarmerProfileStatus()
          .catch(() => null);
        if (status?.locked) {
          setLockInfo(status);
          showToast(status.message || 'Complete onboarding to add resources.', 'error');
          return;
        }
      }
      showToast(message, 'error');
    } finally {
      setLoading(false);
    }
  }, [formData, validateForm, showToast, onNavigate]);

  const handleCancel = useCallback(() => {
    onNavigate('resource-management');
  }, [onNavigate]);

  return (
    <div className="add-new-resource-page">
      <header className="page-header">
        <div className="page-header-content">
          <div className="header-left">
            <BackButton onClick={handleCancel} />
            <div className="header-title-group">
              <h1 className="page-title">Add New Resource</h1>
              <p className="page-subtitle">Add inventory items to your farm</p>
            </div>
          </div>
        </div>
      </header>

      <div className="content">
        {lockInfo ? (
          <div className="resource-form-container lock-state">
            <h3 className="state-title">Farm access required</h3>
            <p className="state-desc">
              {lockInfo.message ||
                'Complete the required onboarding steps to unlock your farm resources.'}
            </p>
            <div className="form-actions">
              {getLockAction(lockInfo.state) && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onNavigate(getLockAction(lockInfo.state).view)}
                >
                  {getLockAction(lockInfo.state).label}
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleCancel}
              >
                Back to Resources
              </button>
            </div>
          </div>
        ) : (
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
                disabled={loading}
              >
                {loading ? 'Adding...' : 'Add Resource'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleCancel}
                disabled={loading}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
        )}
      </div>

      {toast && (
        <div className={`toast show ${toast.type === 'error' ? 'error' : ''}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}