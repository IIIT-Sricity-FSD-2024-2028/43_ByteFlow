import { useState, useEffect, useCallback, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import BackButton from '../../components/BackButton/BackButton';
import { resourcesSlice } from '../../features/farmerDashboard/farmerDashboardSlices';
import './EditResource.css';
import { goTo } from '../../services/navigation';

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
  const dispatch = useDispatch();
  const resourceState = useSelector((state) => state.farmerResources);
  const resource = resourceState.items.find((item) => String(item.id) === String(resourceId));
  const validResourceId = /^\d+$/.test(String(resourceId || '')) && Number(resourceId) > 0;
  const loading = !resource && validResourceId && (resourceState.status === 'idle' || resourceState.status === 'loading');
  const saving = resourceState.mutationStatus === 'saving';
  const submittingRef = useRef(false);
  const initializedResourceId = useRef(null);
  const requestedResourceId = useRef(null);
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
  const [toast, setToast] = useState(null);
  const mutationError = resourceState.mutationStatus === 'error' ? resourceState.mutationError : null;

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const navigateToResources = useCallback(() => {
    if (onNavigate) onNavigate('resource-management');
    else goTo('/farmer/resources');
  }, [onNavigate]);

  useEffect(() => {
    initializedResourceId.current = null;
    setErrors({});
    setToast(null);
    dispatch(resourcesSlice.clearMutationState());
    return () => dispatch(resourcesSlice.clearMutationState());
  }, [dispatch, resourceId]);

  useEffect(() => {
    if (!validResourceId || resource) return;
    const id = String(resourceId);
    if (requestedResourceId.current === id) return;
    if (resourceState.status === 'loading') {
      requestedResourceId.current = id;
      return;
    }
    requestedResourceId.current = id;
    dispatch(resourcesSlice.fetchItems());
  }, [dispatch, resource, resourceId, resourceState.status, validResourceId]);

  useEffect(() => {
    if (!resource) return;
    requestedResourceId.current = null;
    if (initializedResourceId.current === String(resourceId)) return;
    setFormData({
      type: resource.type || '',
      name: resource.name || '',
      quantity: resource.quantity ?? '',
      unit: resource.unit || '',
      threshold: resource.threshold ?? '',
      location: resource.location || '',
      notes: resource.notes || '',
    });
    initializedResourceId.current = String(resourceId);
  }, [resource, resourceId]);

  const validateForm = useCallback(() => {
    const newErrors = {};
    const quantity = formData.quantity.trim() === '' ? Number.NaN : Number(formData.quantity);
    const threshold = formData.threshold.trim() === '' ? 0 : Number(formData.threshold);
    if (!formData.type) newErrors.type = 'Please select a resource type';
    if (!formData.name.trim()) newErrors.name = 'Please enter a resource name';
    if (!Number.isFinite(quantity) || quantity < 0) newErrors.quantity = 'Please enter a valid non-negative quantity';
    if (!formData.unit) newErrors.unit = 'Please select a unit';
    if (!Number.isFinite(threshold) || threshold < 0) newErrors.threshold = 'Please enter a valid non-negative threshold';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [formData]);

  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    dispatch(resourcesSlice.clearMutationState());
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: null }));
    }
  }, [dispatch, errors]);

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    if (submittingRef.current || saving) return;
    if (!validateForm()) return;

    submittingRef.current = true;
    try {
      const resourceData = {
        name: formData.name.trim(),
        type: formData.type,
        quantity: Number(formData.quantity),
        unit: formData.unit,
        threshold: formData.threshold.trim() === '' ? 0 : Number(formData.threshold),
        location: formData.location.trim() || 'Not specified',
        notes: formData.notes.trim() || undefined,
      };

      await dispatch(resourcesSlice.updateItem({ id: resourceId, changes: resourceData })).unwrap();
      showToast('Resource updated successfully!');
      
      setTimeout(() => {
        navigateToResources();
      }, 1500);
    } catch {
      // The rejected thunk stores the backend error in Redux for display below.
    } finally {
      submittingRef.current = false;
    }
  }, [dispatch, formData, navigateToResources, validateForm, showToast, resourceId, saving]);

  const handleCancel = useCallback(() => {
    navigateToResources();
  }, [navigateToResources]);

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

  if (!resource) {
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
              <h3 className="state-title">
                {!validResourceId
                  ? 'Invalid resource ID.'
                  : resourceState.error || 'Resource not found or you do not have access to it.'}
              </h3>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => dispatch(resourcesSlice.fetchItems())}
                disabled={!validResourceId || loading}
              >
                Retry
              </button>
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
                min="0"
                step="any"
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
                className={errors.threshold ? 'error' : ''}
                min="0"
                step="any"
              />
              {errors.threshold && <span className="error-message">{errors.threshold}</span>}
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
      {mutationError && (
        <div className="toast show error" role="alert">
          {mutationError}
        </div>
      )}
    </div>
  );
}