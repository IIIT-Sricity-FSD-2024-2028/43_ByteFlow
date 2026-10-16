import { useState, useEffect, useCallback, useRef } from 'react';
import BackButton from '../../components/BackButton/BackButton';
import DashboardCard from '../../components/DashboardCard/DashboardCard';
import Modal from '../../components/Modal/Modal';
import { apiClient } from '../../services/apiClient';
import './ResourceManagement.css';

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
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lockInfo, setLockInfo] = useState(null);
  const [toast, setToast] = useState(null);

  const [viewModal, setViewModal] = useState(null);
  const [updateStockModal, setUpdateStockModal] = useState(null);
  const [agriProductModal, setAgriProductModal] = useState(null);
  const [deleteConfirmModal, setDeleteConfirmModal] = useState(null);

  const [agriProducts, setAgriProducts] = useState([]);
  const [agriLoading, setAgriLoading] = useState(false);
  const [agriError, setAgriError] = useState(null);
  const [agriConfig, setAgriConfig] = useState({ demoMode: true, marketplaceUrl: 'https://trade.agribazaar.com/home' });
  const [agriFilters, setAgriFilters] = useState({
    category: 'all',
    query: '',
    sort: '',
  });
  const [agriSearchDebounce, setAgriSearchDebounce] = useState(null);

  const handleOpenFertilizers = useCallback(() => {
    onNavigate('fertilizers');
  }, [onNavigate]);

  const handleOpenPesticides = useCallback(() => {
    onNavigate('pesticides');
  }, [onNavigate]);

  const pollingIntervalRef = useRef(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const handleBack = useCallback(() => {
    if (onNavigate) {
      onNavigate('farmer-dashboard');
    } else {
      window.location.href = '../farmer-dashboard/index.html';
    }
  }, [onNavigate]);

  const handleAddResource = useCallback(() => {
    onNavigate('add-new-resource');
  }, [onNavigate]);

  const loadResources = useCallback(async () => {
    setLoading(true);
    setError(null);
    setLockInfo(null);
    try {
      const data = await apiClient.getResources();
      setResources(data || []);
    } catch (err) {
      console.error('Failed to load resources:', err);
      // Resource Management is gated by the backend farmer-onboarding guard for
      // the Farmer role. When the request is rejected because onboarding is
      // still incomplete, surface actionable guidance (using the unguarded
      // /onboarding/status endpoint) instead of a generic failure.
      let lock = null;
      try {
        const status = await apiClient.getFarmerProfileStatus();
        const looksLikeOnboarding = /profile|supervisor|payment/i.test(err.message || '');
        if (status && status.locked && looksLikeOnboarding) lock = status;
      } catch {
        lock = null;
      }
      if (lock) {
        setLockInfo(lock);
      } else {
        setError(err.message || 'Failed to load resources');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAgriData = useCallback(async () => {
    setAgriLoading(true);
    setAgriError(null);
    try {
      const config = await apiClient.getAgriBazaarConfig().catch(() => null);
      if (config) {
        // Only replace the state when values actually changed — a fresh object
        // identity here used to re-create this callback, which re-fired the
        // mount effect in an endless loop (stuck "Loading resources..." + 429s).
        setAgriConfig((prev) =>
          JSON.stringify(prev) === JSON.stringify(config) ? prev : config,
        );
      }

      const products = await apiClient.getAgriProducts(agriFilters);
      setAgriProducts(products || []);
    } catch (err) {
      console.error('Failed to load agricultural products:', err);
      setAgriError(err.message || 'Failed to load products');
    } finally {
      setAgriLoading(false);
    }
  }, [agriFilters]);

  const handleAgriSearch = useCallback((value) => {
    if (agriSearchDebounce) clearTimeout(agriSearchDebounce);
    const timer = setTimeout(() => {
      setAgriFilters(prev => ({ ...prev, query: value }));
    }, 300);
    setAgriSearchDebounce(timer);
  }, [agriSearchDebounce]);

  const handleAgriSortChange = useCallback((value) => {
    setAgriFilters(prev => ({ ...prev, sort: value }));
  }, []);

  const handleAgriCategoryChange = useCallback((category) => {
    setAgriFilters(prev => ({ ...prev, category }));
  }, []);

  const handleViewResource = useCallback(async (id) => {
    try {
      const resource = await apiClient.getResource(id);
      if (resource) {
        setViewModal(resource);
      }
    } catch (err) {
      console.error('Failed to get resource:', err);
      showToast('Failed to load resource details.', 'error');
    }
  }, [showToast]);

  const handleEditResource = useCallback((id) => {
    onNavigate('edit-resource', { resourceId: id });
  }, [onNavigate]);

  const handleDeleteResource = useCallback((id) => {
    setDeleteConfirmModal(id);
  }, []);

  const confirmDeleteResource = useCallback(async (id) => {
    setDeleteConfirmModal(null);
    try {
      await apiClient.deleteResource(id);
      setResources(prev => prev.filter(r => r.id !== id));
      showToast('Resource deleted successfully!');
    } catch (err) {
      console.error('Failed to delete resource:', err);
      showToast('Failed to delete resource. ' + (err.message || 'Please try again.'), 'error');
    }
  }, [showToast]);

  const handleUpdateStock = useCallback((resource) => {
    setUpdateStockModal({
      ...resource,
      newQuantity: resource.quantity,
    });
  }, []);

  const handleConfirmStockUpdate = useCallback(async () => {
    if (!updateStockModal) return;

    try {
      await apiClient.updateResource(updateStockModal.id, {
        quantity: updateStockModal.newQuantity
      });
      setResources(prev => prev.map(r =>
        r.id === updateStockModal.id ? { ...r, quantity: updateStockModal.newQuantity } : r
      ));
      showToast('Stock updated successfully!');
      setUpdateStockModal(null);
    } catch (err) {
      console.error('Failed to update stock:', err);
      showToast('Failed to update stock. ' + (err.message || 'Please try again.'), 'error');
    }
  }, [updateStockModal, showToast]);

  const adjustQuantity = useCallback((delta) => {
    setUpdateStockModal(prev => prev ? {
      ...prev,
      newQuantity: Math.max(0, prev.newQuantity + delta)
    } : null);
  }, []);

  const handleViewAgriProduct = useCallback(async (productId) => {
    try {
      const product = await apiClient.getAgriProduct(productId);
      if (product) {
        setAgriProductModal(product);
      }
    } catch (err) {
      console.error('Failed to load product details:', err);
      showToast('Failed to load product details.', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadResources();
  }, [loadResources]);

  useEffect(() => {
    // loadAgriData is stable except when the filters change, so this fires on
    // mount and on filter changes only (never in a loop).
    loadAgriData();
  }, [loadAgriData]);

  useEffect(() => {
    return () => {
      if (agriSearchDebounce) clearTimeout(agriSearchDebounce);
    };
  }, [agriSearchDebounce]);

  useEffect(() => {
    let mounted = true;

    const initSocket = async () => {
      try {
        await apiClient.ensureSocketConnected();
        if (mounted) {
          console.log('Socket connected for resource management');
        }
      } catch (e) {
        console.warn('Socket connection failed, real-time updates may be delayed');
      }

      apiClient.on('resources:change', ({ action, data }) => {
        console.log('Resource change received:', action, data);
        if (mounted) {
          loadResources();
        }
      });

      const role = localStorage.getItem('userRole');
      const userId = localStorage.getItem('userId');
      if (role && userId) {
        apiClient.registerSocket(role, userId);
      }
    };

    initSocket();

    pollingIntervalRef.current = setInterval(() => {
      console.log('Auto-refreshing resources...');
      loadResources();
    }, 60000);

    return () => {
      mounted = false;
      apiClient.off('resources:change');
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, [loadResources]);

  const formatPrice = useCallback((price) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(price);
  }, []);

  const getStockStatus = useCallback((resource) => {
    if (resource.threshold && resource.quantity <= resource.threshold) return 'low';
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
        return (
          <div key={key} className="detail-row">
            <span className="detail-label">{label}:</span>
            <span className="detail-value">{value}</span>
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
          <button className="action-btn secondary-btn" onClick={handleOpenFertilizers}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="#15803D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Fertilizer Guide
          </button>
          <button className="action-btn secondary-btn" onClick={handleOpenPesticides}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="#15803D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Pesticide Guide
          </button>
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
                autocomplete="off"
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

      <Modal active={!!viewModal} onClose={() => setViewModal(null)}>
        <div className="view-modal-content">
          <div className="modal-header">
            <h3>Resource Details</h3>
            <button className="close-btn" onClick={() => setViewModal(null)}>&times;</button>
          </div>
          <div className="modal-body">
            <div className="details-list">
              {renderResourceDetails(viewModal)}
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn-close" onClick={() => setViewModal(null)}>Close</button>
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
              <div className="resource-name">{updateStockModal?.name}</div>
              <div className="current-stock">Current Stock: {updateStockModal?.quantity} {updateStockModal?.unit}</div>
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
                  onChange={(e) => setUpdateStockModal(prev => prev ? { ...prev, newQuantity: parseInt(e.target.value) || 0 } : null)}
                />
                <button className="qty-btn" onClick={() => adjustQuantity(1)}>+</button>
                <span className="unit-label" id="quantityUnit">{updateStockModal?.unit}</span>
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button className="cancel-btn" onClick={() => setUpdateStockModal(null)}>Cancel</button>
            <button className="confirm-btn" onClick={handleConfirmStockUpdate}>Update</button>
          </div>
        </div>
      </Modal>

      <Modal active={!!agriProductModal} onClose={() => setAgriProductModal(null)}>
        <div className="view-modal-content agri-product-modal">
          <div className="modal-header">
            <h3>{agriProductModal?.name}</h3>
            <button className="close-btn" onClick={() => setAgriProductModal(null)}>&times;</button>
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
            <button className="btn-close" onClick={() => setAgriProductModal(null)}>Close</button>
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
            <button className="confirm-btn" style={{ background: '#cc3636' }} onClick={() => confirmDeleteResource(deleteConfirmModal)}>Delete</button>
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