import { useState, useEffect, useCallback, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import BackButton from '../../components/BackButton/BackButton';
import useSocketEvent from '../../hooks/useSocketEvent';
import { resourcesSlice } from '../../features/farmerDashboard/farmerDashboardSlices';
import './Pesticides.css';
import { goTo } from '../../services/navigation';

const CATEGORY_CONFIG = {
  insecticides: { label: 'INSECTICIDE', icon: '🐛', class: 'insecticides' },
  herbicides: { label: 'HERBICIDE', icon: '🌾', class: 'herbicides' },
  fungicides: { label: 'FUNGICIDE', icon: '🍄', class: 'fungicides' },
};

// Disease and weed guides (and per-product detail pages) were never converted
// from the old HTML app, so links to them only reached "Not migrated yet".
const TABS = [
  { id: 'pesticides', label: 'Pesticides', active: true },
  { id: 'fertilizers', label: 'Fertilizers' },
];

export default function Pesticides({ onNavigate }) {
  const dispatch = useDispatch();
  const resourcesState = useSelector((state) => state.farmerResources);
  const pesticides = useMemo(
    () => resourcesState.items.filter((resource) => String(resource.type).toLowerCase() === 'pesticide'),
    [resourcesState.items],
  );
  const loading = resourcesState.status === 'idle' || resourcesState.status === 'loading';
  const error = resourcesState.error;
  const [activeTab, setActiveTab] = useState('pesticides');

  const handleBack = useCallback(() => {
    if (onNavigate) {
      onNavigate('resource-management');
    } else {
      goTo('/farmer/pesticides');
    }
  }, [onNavigate]);

  const handleTabChange = useCallback((tabId) => {
    setActiveTab(tabId);
    if (tabId === 'fertilizers') {
      onNavigate('fertilizers');
    }
  }, [onNavigate]);

  const loadResources = useCallback(() => dispatch(resourcesSlice.fetchItems()), [dispatch]);
  useEffect(() => {
    loadResources();
    const intervalId = window.setInterval(loadResources, 30000);
    return () => window.clearInterval(intervalId);
  }, [loadResources]);
  useSocketEvent('resources:change', loadResources);

  const getCategory = useCallback((modeOfAction) => {
    if (!modeOfAction) return 'insecticides';
    const lower = modeOfAction.toLowerCase();
    if (lower.includes('herbicide') || lower.includes('pre-emergence') || lower.includes('post-emergence')) {
      return 'herbicides';
    }
    if (lower.includes('fungicide')) {
      return 'fungicides';
    }
    return 'insecticides';
  }, []);

  if (loading) {
    return (
      <div className="pesticides-page">
        <header className="main-header">
          <BackButton onClick={handleBack} />
          <div className="header-content">
            <svg className="header-icon" width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="#15803D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <h1 className="page-title">Farm Guides</h1>
          </div>
        </header>
        <main className="main-content">
          <nav className="navigation-tabs">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                className={`tab-button ${tab.active ? 'active' : ''}`}
                onClick={() => handleTabChange(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </nav>
          <section className="content-section">
            <div className="section-header">
              <h2 className="section-title">Pesticide Information & Usage Guide</h2>
            </div>
            <div className="pesticide-list">
              <div className="state-container">
                <div className="spinner" />
                <h3 className="state-title">Loading pesticides...</h3>
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="pesticides-page">
        <header className="main-header">
          <BackButton onClick={handleBack} />
          <div className="header-content">
            <svg className="header-icon" width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="#15803D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <h1 className="page-title">Farm Guides</h1>
          </div>
        </header>
        <main className="main-content">
          <nav className="navigation-tabs">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => handleTabChange(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </nav>
          <section className="content-section">
            <div className="section-header">
              <h2 className="section-title">Pesticide Information & Usage Guide</h2>
            </div>
            <div className="pesticide-list">
              <div className="state-container">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                <h3 className="state-title">Unable to load pesticides.</h3>
                <p className="state-desc">{error}</p>
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="pesticides-page">
      <header className="main-header">
        <BackButton onClick={handleBack} />
        <div className="header-content">
          <svg className="header-icon" width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="#15803D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h1 className="page-title">Farm Guides</h1>
        </div>
      </header>

      <main className="main-content">
        <nav className="navigation-tabs">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => handleTabChange(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <section className="content-section">
          <div className="section-header">
            <h2 className="section-title">Pesticide Information & Usage Guide</h2>
          </div>

          <div className="pesticide-list">
            {pesticides.length === 0 ? (
              <div className="no-results">
                <p>No pesticides found</p>
              </div>
            ) : (
              pesticides.map((p) => {
                const category = getCategory(p.modeOfAction);
                const config = CATEGORY_CONFIG[category] || { label: 'PESTICIDE', icon: '🧪', class: 'insecticides' };
                return (
                  <div key={p.id || p.name} className="pesticide-card" data-category={category}>
                    <div className={`category-header ${config.class}`}>
                      <span className="category-icon">{config.icon}</span>
                      <h3 className="category-title">{config.label}</h3>
                    </div>
                    <div className="pesticide-content">
                      <div className="pesticide-header">
                        <div className="pesticide-name-row">
                          <h4 className="pesticide-name">{p.name || 'Unknown'}</h4>
                          <span className={`type-tag ${config.class}-tag`}>{config.label}</span>
                        </div>
                        <p className="brand-name">Brand: {p.brand || 'N/A'}</p>
                      </div>
                      <div className="pesticide-details">
                        <div className="detail-row">
                          <span className="detail-label">Target Pests:</span>
                          <span className="detail-text">{p.targetPests || 'N/A'}</span>
                        </div>
                        <div className="detail-row">
                          <span className="detail-label">Suitable Crops:</span>
                          <span className="detail-text">{p.suitableCrops || 'N/A'}</span>
                        </div>
                        <div className="detail-row">
                          <span className="detail-label">Mode of Action:</span>
                          <span className="detail-text">{p.modeOfAction || 'N/A'}</span>
                        </div>
                        <div className="detail-row">
                          <span className="detail-label">Dosage:</span>
                          <span className="detail-text">{p.dosage || 'N/A'}</span>
                        </div>
                        <div className="detail-row">
                          <span className="detail-label">Pre-Harvest Interval:</span>
                          <span className="detail-text">{p.preHarvestInterval || 'N/A'}</span>
                        </div>
                        <div className="detail-row">
                          <span className="detail-label">Residual Effect:</span>
                          <span className="detail-text">{p.residualEffect || 'N/A'}</span>
                        </div>
                      </div>
                      <div className="effectiveness-badge">
                        <span>Effectiveness: {p.effectiveness || 0}%</span>
                      </div>
                    </div>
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