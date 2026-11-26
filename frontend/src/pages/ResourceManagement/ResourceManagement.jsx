import { useState, useEffect, useCallback, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import BackButton from '../../components/BackButton/BackButton';
import DashboardCard from '../../components/DashboardCard/DashboardCard';
import Modal from '../../components/Modal/Modal';
import useSocketEvent from '../../hooks/useSocketEvent';
import { resourcesSlice, fetchFarmerProfileStatus } from '../../features/farmerDashboard/farmerDashboardSlices';
import {
  fetchAgriCatalogConfig,
  fetchAgriProduct,
  fetchAgriProducts,
  resetAgriCatalog,
} from '../../features/resources/agriCatalogSlice';
import './ResourceManagement.css';
import { goTo } from '../../services/navigation';

const AGRI_CATEGORIES = [
  { value: 'all', label: 'All' },
  { value: 'seeds', label: 'Seeds' },
  { value: 'fertilizers', label: 'Fertilizers' },
  { value: 'pesticides', label: 'Pesticides' },
  { value: 'equipment', label: 'Equipment' },
  { value: 'irrigation', label: 'Irrigation' },
  { value: 'tools', label: 'Tools' },
];

// Maps an onboarding lock state to the page that resolves it.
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

export default function ResourceManagement({ onNavigate }) {
  const dispatch = useDispatch();
  const resourcesState = useSelector((state) => state.farmerResources);
  const onboardingState = useSelector((state) => state.farmerOnboarding);
  const catalogState = useSelector((state) => state.agriCatalog);
  const resources = resourcesState.items;
  const loading = resourcesState.status === 'idle' || resourcesState.status === 'loading';
  const error = resourcesState.error;
  const lockInfo = onboardingState.status?.locked
    && /profile|supervisor|payment/i.test(error || '')
    ? onboardingState.status
    : null;
  const [toast, setToast] = useState(null);

  const [viewResourceId, setViewResourceId] = useState(null);
  const [updateStockModal, setUpdateStockModal] = useState(null);
  const [agriProductModalId, setAgriProductModalId] = useState(null);
  const [deleteConfirmModal, setDeleteConfirmModal] = useState(null);

  const agriProducts = catalogState.products;
  const agriLoading = catalogState.productsStatus === 'idle' || catalogState.productsStatus === 'loading';
  const agriError = catalogState.productsError;
  const agriConfig = catalogState.config;
  const agriProductModal = catalogState.productDetails[agriProductModalId];
  const savingResource = resourcesState.mutationStatus === 'saving';
  const [agriFilters, setAgriFilters] = useState({
    category: 'all',
    query: '',
    sort: '',
  });
  const agriSearchDebounce = useRef(null);
  const selectedResource = resources.find((resource) => String(resource.id) === String(viewResourceId));
  const stockResource = resources.find(
    (resource) => String(resource.id) === String(updateStockModal?.id),
  );

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const handleBack = useCallback(() => {
    if (onNavigate) {
      onNavigate('farmer-dashboard');
    } else {
      goTo('/farmer/dashboard');
    }
  }, [onNavigate]);

  const handleAddResource = useCallback(() => {
    if (onNavigate) onNavigate('add-new-resource');
    else goTo('/farmer/resources/new');
  }, [onNavigate]);

  const loadResources = useCallback(() => {
    dispatch(resourcesSlice.fetchItems());
  }, [dispatch]);

  const loadAgriData = useCallback(() => {
    dispatch(fetchAgriProducts(agriFilters));
  }, [agriFilters, dispatch]);

  const handleAgriSearch = useCallback((value) => {
    if (agriSearchDebounce.current) clearTimeout(agriSearchDebounce.current);
    agriSearchDebounce.current = setTimeout(() => {
      setAgriFilters(prev => ({ ...prev, query: value }));
    }, 300);
  }, []);

  const handleAgriSortChange = useCallback((value) => {
    setAgriFilters(prev => ({ ...prev, sort: value }));
  }, []);

  const handleAgriCategoryChange = useCallback((category) => {
    setAgriFilters(prev => ({ ...prev, category }));
  }, []);

  const handleViewResource = useCallback(async (id) => {
    const resource = resources.find((item) => String(item.id) === String(id));
    if (resource) setViewResourceId(resource.id);
    else showToast('Resource not found. Refresh the list and try again.', 'error');
  }, [resources, showToast]);

  const handleEditResource = useCallback((id) => {
    if (onNavigate) onNavigate('edit-resource', { resourceId: id });
    else goTo(`/farmer/resources/${id}/edit`);
  }, [onNavigate]);

  const handleDeleteResource = useCallback((id) => {
    setDeleteConfirmModal(id);
  }, []);

  const confirmDeleteResource = useCallback(async (id) => {
    setDeleteConfirmModal(null);
    try {
      await dispatch(resourcesSlice.deleteItem(id)).unwrap();
      showToast('Resource deleted successfully!');
    } catch (err) {
      showToast('Failed to delete resource. ' + (err?.message || (typeof err === 'string' ? err : 'Please try again.')), 'error');
    }
  }, [dispatch, showToast]);

  const handleUpdateStock = useCallback((resource) => {
    setUpdateStockModal({
      id: resource.id,
      newQuantity: resource.quantity,
    });
  }, []);

  const handleConfirmStockUpdate = useCallback(async () => {
    if (!updateStockModal) return;

    try {
      await dispatch(resourcesSlice.updateItem({
        id: updateStockModal.id,
        changes: { quantity: updateStockModal.newQuantity },
      })).unwrap();
      showToast('Stock updated successfully!');
      setUpdateStockModal(null);
    } catch (err) {
      showToast('Failed to update stock. ' + (err?.message || (typeof err === 'string' ? err : 'Please try again.')), 'error');
    }
  }, [dispatch, updateStockModal, showToast]);

  const adjustQuantity = useCallback((delta) => {
    setUpdateStockModal(prev => prev ? {
      ...prev,
      newQuantity: Math.max(0, prev.newQuantity + delta)
    } : null);
  }, []);

  const handleViewAgriProduct = useCallback(async (productId) => {
    try {
      const product = catalogState.productDetails[productId]
        || await dispatch(fetchAgriProduct(productId)).unwrap();
      if (product) {
        setAgriProductModalId(productId);
      }
    } catch (err) {
      showToast(err?.message || (typeof err === 'string' ? err : 'Failed to load product details.'), 'error');
    }
  }, [catalogState.productDetails, dispatch, showToast]);

  useEffect(() => {
    loadResources();
    const refreshInterval = window.setInterval(loadResources, 60000);
    return () => window.clearInterval(refreshInterval);
  }, [loadResources]);

  useEffect(() => {
    loadAgriData();
  }, [loadAgriData]);

  useEffect(() => {
    dispatch(fetchAgriCatalogConfig());
    return () => {
      if (agriSearchDebounce.current) clearTimeout(agriSearchDebounce.current);
      dispatch(resetAgriCatalog());
    };
  }, [dispatch]);

  useEffect(() => {
    if (resourcesState.status === 'error' && onboardingState.requestStatus === 'idle') {
      dispatch(fetchFarmerProfileStatus());
    }
  }, [dispatch, onboardingState.requestStatus, resourcesState.status]);

  useSocketEvent('resources:change', loadResources);

  const formatPrice = useCallback((price) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(price);
  }, []);

  const getStockStatus = useCallback((resource) => {
    const quantity = Number(resource.quantity);
    const threshold = Number(resource.threshold);
    if (resource.status === 'low'
      || (Number.isFinite(quantity) && Number.isFinite(threshold) && quantity <= threshold)) return 'low';
    return 'good';
  }, []);

  const getStockStatusText = useCallback((status) => {
    return status === 'low' ? 'Low' : 'Good';
  }, []);

  const getStockBadgeClass = useCallback((status) => {
    return status === 'low' ? 'status-low' : 'status-good';
  }, []);

  const renderResourceDetails = useCallback((resource) => {
    if (!resource) return null;

    const displayFields = Object.entries(resource)
      .filter(([key, value]) => !['id', 'createdAt', 'updatedAt', 'userId'].includes(key) && value !== null && value !== '')
      .map(([key, value]) => {
        const label = key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
        const displayValue = typeof value === 'object' ? JSON.stringify(value) : String(value);
        return (
          <div key={key} className="detail-row">
            <span className="detail-label">{label}:</span>
            <span className="detail-value">{displayValue}</span>
          </div>
        );
      });

    return displayFields;
  }, []);

  const renderAgriProductCard = useCallback((product) => {
    const buyDisabled = agriConfig.demoMode || !product.productUrl;
    const buyTitle = agriConfig.demoMode
      ? 'Purchase link unavailable in demo mode.'
      : 'Purchase link unavailable.';

    return (
      <article key={product.id} className="agri-product-card" data-product-id={product.id}>
        <div className="agri-product-image-wrap">
          <img
            src={product.image}
            alt={product.name}
            className="agri-product-image"
            loading="lazy"
            onError={(e) => {
              e.target.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect fill="#E7F0DC" width="400" height="300"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#266210" font-family="sans-serif" font-size="16">Product Image</text></svg>');
            }}
          />
        </div>
        <div className="agri-product-body">
          <span className="category-badge agri-product-category">{product.category}</span>
          <h3 className="agri-product-name">{product.name}</h3>
          <p className="agri-product-description">{product.description}</p>
          <div className="agri-product-meta">
            <span className="agri-product-price">{formatPrice(product.price)}</span>
            <span className={`agri-product-stock ${product.available ? 'agri-stock-available' : 'agri-stock-unavailable'}`}>
              {product.stock !== undefined ? (product.available ? `In stock: ${product.stock}` : 'Out of stock') : (product.available ? 'Available' : 'Out of stock')}
            </span>
          </div>
          <div className="agri-product-actions">
            <button
              type="button"
              className="action-btn view-btn"
              onClick={() => handleViewAgriProduct(product.id)}
            >
              View Product
            </button>
            <button
              type="button"
              className={`action-btn buy-btn ${buyDisabled ? 'buy-btn-disabled' : ''}`}
              disabled={buyDisabled}
              title={buyTitle}
              onClick={() => !buyDisabled && window.open(product.productUrl || agriConfig.marketplaceUrl, '_blank', 'noopener,noreferrer')}
            >
              Buy Now
            </button>
          </div>
        </div>
      </article>
    );
  }, [agriConfig, formatPrice, handleViewAgriProduct]);

  if (loading) {
    return (
      <div className="resource-management-page">
        <header className="page-header">
          <div className="header-left">
            <BackButton onClick={handleBack} />
            <div className="header-title-group">
              <h1 className="page-title">Resource Management</h1>
            </div>
          </div>
          <div className="header-actions">
            <button className="add-worker-btn" onClick={handleAddResource}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Add Resource
            </button>
          </div>
        </header>
        <div className="analytics-container">
          <div className="state-container">
            <div className="spinner" />
            <h3 className="state-title">Loading resources...</h3>
          </div>
        </div>
      </div>
    );
  }

  if (lockInfo) {
    const lockAction = getLockAction(lockInfo.state);
    return (
      <div className="resource-management-page">
        <header className="page-header">
          <div className="header-left">
            <BackButton onClick={handleBack} />
            <div className="header-title-group">
              <h1 className="page-title">Resource Management</h1>
            </div>
          </div>
          <div className="header-actions">
            <button className="add-worker-btn" onClick={handleAddResource}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Add Resource
            </button>
          </div>
        </header>
        <div className="analytics-container">
          <div className="state-container">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#266210" strokeWidth="2">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <h3 className="state-title">Resource Management is locked</h3>
            <p className="state-desc">{lockInfo.message || 'Complete the required onboarding steps to unlock your farm resources.'}</p>
            {lockAction && (
              <button className="retry-btn" onClick={() => onNavigate(lockAction.view)}>
                {lockAction.label}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="resource-management-page">
        <header className="page-header">
          <div className="header-left">
            <BackButton onClick={handleBack} />
            <div className="header-title-group">
              <h1 className="page-title">Resource Management</h1>
            </div>
          </div>
          <div className="header-actions">
            <button className="add-worker-btn" onClick={handleAddResource}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Add Resource
            </button>
          </div>
        </header>
        <div className="analytics-container">
          <div className="state-container">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <h3 className="state-title">Unable to load resources.</h3>
            <p className="state-desc">{error}</p>
            <button className="retry-btn" onClick={loadResources}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M23 4v6h-6M1 20v-6h6" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="resource-management-page">
      <header className="page-header">
        <div className="header-left">
          <BackButton onClick={handleBack} />
          <div className="header-title-group">
            <h1 className="page-title">Resource Management</h1>
          </div>
        </div>
        <div className="header-actions">
          <button className="add-worker-btn" onClick={handleAddResource}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Add Resource
          </button>
        </div>
      </header>

      <div className="analytics-container">
        <DashboardCard className="resources-container-card">
          <h2 className="section-title">My Farm Resources</h2>
          <div id="resourcesGrid" className="resources-grid">
            {resources.length === 0 ? (
              <div className="no-resources">
                No resources found. Add a new resource to get started.
              </div>
            ) : (
              resources.map((resource) => {
                const status = getStockStatus(resource);
                return (
                  <div key={resource.id} className="resource-card" data-resource-id={resource.id}>
                    <div className="card-header">
                      <h3 className="resource-name">{resource.name}</h3>
                      <span className={`status-badge ${getStockBadgeClass(status)}`}>
                        {getStockStatusText(status)}
                      </span>
                    </div>
                    <div className="card-body">
                      <p className="resource-meta">
                        <strong>Category:</strong> <span className="category-badge">{resource.type}</span>
                      </p>
                      <p className="resource-meta">
                        <strong>Stock Level:</strong> <span className="stock-value">{resource.quantity} {resource.unit}</span>
                        <span className="stock-threshold">(Threshold: {resource.threshold})</span>
                      </p>
                    </div>
                    <div className="card-actions">
                      <button className="action-btn view-btn" onClick={() => handleViewResource(resource.id)}>View</button>
                      <button className="action-btn edit-btn" onClick={() => handleEditResource(resource.id)}>Edit</button>
                      <button className="action-btn secondary-btn" onClick={() => handleUpdateStock(resource)}>Update Stock</button>
                      <button className="action-btn delete-btn" onClick={() => handleDeleteResource(resource.id)}>Delete</button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </DashboardCard>

        <section className="agri-marketplace-section" id="agriMarketplaceSection">
          <div className="agri-marketplace-header">
            <div className="agri-marketplace-title-group">
              <h2 className="section-title">Agricultural Resources</h2>
              <p className="section-subtitle">Browse seeds, fertilizers, equipment and more from the AgriBazaar marketplace</p>
            </div>
          </div>

          <div className="agri-marketplace-toolbar">
            <div className="agri-search-wrapper">
              <span className="agri-search-icon" aria-hidden="true">🔍</span>
              <input
                type="search"
                id="agriSearchInput"
                className="agri-search-input"
                placeholder="Search agricultural resources..."
                autoComplete="off"
                value={agriFilters.query}
                onChange={(e) => handleAgriSearch(e.target.value)}
              />
            </div>
            <div className="agri-sort-wrapper">
              <label htmlFor="agriSortSelect" className="agri-sort-label">Sort by</label>
              <select
                id="agriSortSelect"
                className="agri-sort-select"
                value={agriFilters.sort}
                onChange={(e) => handleAgriSortChange(e.target.value)}
              >
                <option value="">Default</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          <div className="agri-category-filters" id="agriCategoryFilters" role="tablist" aria-label="Product categories">
            {AGRI_CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                type="button"
                className={`agri-filter-btn ${agriFilters.category === cat.value ? 'active' : ''}`}
                data-category={cat.value}
                onClick={() => handleAgriCategoryChange(cat.value)}
                role="tab"
                aria-selected={agriFilters.category === cat.value}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {agriConfig.demoMode && (
            <div id="agriDemoBanner" className="agri-demo-banner">
              Demo mode — purchase links are unavailable. Product data uses mock catalog until official AgriBazaar API is connected.
            </div>
          )}

          {agriLoading && (
            <div id="agriProductsState" className="agri-products-state agri-state-loading">
              <p>Loading agricultural resources...</p>
            </div>
          )}

          {agriError && (
            <div id="agriProductsState" className="agri-products-state agri-state-error">
              <p>Unable to load resources right now. Please try again.</p>
              <button type="button" className="agri-retry-btn" onClick={loadAgriData}>Retry</button>
            </div>
          )}

          {!agriLoading && !agriError && agriProducts.length === 0 && (
            <div id="agriProductsState" className="agri-products-state agri-state-empty">
              <p>No agricultural resources found.</p>
            </div>
          )}

          <div id="agriProductsGrid" className="agri-products-grid">
            {!agriLoading && !agriError && agriProducts.map(renderAgriProductCard)}
          </div>
        </section>
      </div>

      <Modal active={!!viewResourceId} onClose={() => setViewResourceId(null)}>
        <div className="view-modal-content resource-detail-modal">
          <div className="modal-header">
            <h3>Resource Details</h3>
            <button className="close-btn" onClick={() => setViewResourceId(null)}>&times;</button>
          </div>
          <div className="modal-body">
            <div className="details-list">
              {renderResourceDetails(selectedResource)}
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn-close" onClick={() => setViewResourceId(null)}>Close</button>
          </div>
        </div>
      </Modal>

      <Modal active={!!updateStockModal} onClose={() => setUpdateStockModal(null)}>
        <div className="update-stock-content">
          <div className="modal-header">
            <h3>Update Stock</h3>
            <button className="close-btn" onClick={() => setUpdateStockModal(null)}>&times;</button>
          </div>
          <div className="modal-body">
            <div className="resource-info" id="updateResourceInfo">
              <div className="resource-name">{stockResource?.name}</div>
              <div className="current-stock">Current Stock: {stockResource?.quantity} {stockResource?.unit}</div>
            </div>
            <div className="form-group">
              <label htmlFor="newQuantity">New Quantity</label>
              <div className="quantity-input-group">
                <button className="qty-btn" onClick={() => adjustQuantity(-1)}>-</button>
                <input
                  type="number"
                  id="newQuantity"
                  className="form-input"
                  min="0"
                  value={updateStockModal?.newQuantity || 0}
                  onChange={(e) => setUpdateStockModal(prev => prev ? { ...prev, newQuantity: parseFloat(e.target.value) || 0 } : null)}
                />
                <button className="qty-btn" onClick={() => adjustQuantity(1)}>+</button>
                <span className="unit-label" id="quantityUnit">{stockResource?.unit}</span>
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button className="cancel-btn" onClick={() => setUpdateStockModal(null)}>Cancel</button>
            <button className="confirm-btn" onClick={handleConfirmStockUpdate} disabled={savingResource}>
              {savingResource ? 'Updating...' : 'Update'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal active={!!agriProductModalId} onClose={() => setAgriProductModalId(null)}>
        <div className="view-modal-content agri-product-modal">
          <div className="modal-header">
            <h3>{agriProductModal?.name}</h3>
            <button className="close-btn" onClick={() => setAgriProductModalId(null)}>&times;</button>
          </div>
          <div className="modal-body">
            <img src={agriProductModal?.image} alt={agriProductModal?.name} className="agri-modal-image" />
            <div className="details-list">
              <div className="detail-row"><span className="detail-label">Category</span> <span className="detail-value">{agriProductModal?.category}</span></div>
              {agriProductModal?.resourceType && <div className="detail-row"><span className="detail-label">Type</span> <span className="detail-value">{agriProductModal?.resourceType}</span></div>}
              <div className="detail-row"><span className="detail-label">Price</span> <span className="detail-value">{formatPrice(agriProductModal?.price)}</span></div>
              <div className="detail-row"><span className="detail-label">Availability</span> <span className="detail-value">
                {agriProductModal?.stock !== undefined
                  ? `${agriProductModal?.available ? 'In stock' : 'Out of stock'}${agriProductModal?.available ? ` (${agriProductModal?.stock} units)` : ''}`
                  : agriProductModal?.available ? 'Available' : 'Out of stock'
                }
              </span></div>
              <div className="detail-row detail-row-block"><span className="detail-label">Description</span> <span className="detail-value">{agriProductModal?.description}</span></div>
            </div>
            {agriConfig.demoMode ? (
              <p className="agri-demo-notice">Purchase link unavailable in demo mode.</p>
            ) : agriProductModal?.productUrl ? (
              <p><a href={agriProductModal.productUrl} target="_blank" rel="noopener noreferrer" className="agri-external-link">View on AgriBazaar ↗</a></p>
            ) : (
              <p><a href={agriConfig.marketplaceUrl} target="_blank" rel="noopener noreferrer" className="agri-external-link">Browse AgriBazaar Marketplace ↗</a></p>
            )}
          </div>
          <div className="modal-footer">
            <button className="btn-close" onClick={() => setAgriProductModalId(null)}>Close</button>
          </div>
        </div>
      </Modal>

      <Modal active={!!deleteConfirmModal} onClose={() => setDeleteConfirmModal(null)}>
        <div className="view-modal-content">
          <div className="modal-header">
            <h3>Delete Resource</h3>
            <button className="close-btn" onClick={() => setDeleteConfirmModal(null)}>&times;</button>
          </div>
          <div className="modal-body">
            <p>Are you sure you want to delete this resource? This action cannot be undone.</p>
          </div>
          <div className="modal-footer">
            <button className="cancel-btn" onClick={() => setDeleteConfirmModal(null)}>Cancel</button>
            <button
              className="confirm-btn"
              style={{ background: '#cc3636' }}
              onClick={() => confirmDeleteResource(deleteConfirmModal)}
              disabled={savingResource}
            >
              {savingResource ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>

      {toast && (
        <div className={`toast show ${toast.type === 'error' ? 'error' : ''}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
