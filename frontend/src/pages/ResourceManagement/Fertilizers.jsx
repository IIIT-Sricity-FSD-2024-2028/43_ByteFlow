import { useState, useEffect, useCallback, useRef } from 'react';
import BackButton from '../../components/BackButton/BackButton';
import { apiClient } from '../../services/apiClient';
import './Fertilizers.css';

const CATEGORY_CONFIG = {
  nitrogen: { label: 'NITROGEN', icon: '🌱', class: 'nitrogen' },
  phosphorus: { label: 'PHOSPHORUS', icon: '🌿', class: 'phosphorus' },
  potassium: { label: 'POTASSIUM', icon: '🍂', class: 'potassium' },
  complex: { label: 'COMPLEX FERTILIZERS', icon: '⚗️', class: 'complex' },
  micronutrient: { label: 'MICRONUTRIENTS', icon: '🔬', class: 'micronutrient' },
  organic: { label: 'ORGANIC FERTILIZERS', icon: '🌾', class: 'organic' },
};

const TABS = [
  { id: 'diseases', label: 'Diseases' },
  { id: 'pesticides', label: 'Pesticides' },
  { id: 'fertilizers', label: 'Fertilizers', active: true },
  { id: 'weeds', label: 'Weeds' },
];

export default function Fertilizers({ onNavigate }) {
  const [fertilizers, setFertilizers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('fertilizers');
  const pollingIntervalRef = useState(null);

  const handleBack = useCallback(() => {
    if (onNavigate) {
      onNavigate('resource-management');
    } else {
      window.location.href = '../resource-management/index.html';
    }
  }, [onNavigate]);

  const handleTabChange = useCallback((tabId) => {
    setActiveTab(tabId);
    if (tabId === 'diseases') {
      onNavigate('disease-guide');
    } else if (tabId === 'pesticides') {
      onNavigate('pesticides');
    } else if (tabId === 'weeds') {
      onNavigate('view-guide-weeds');
    }
  }, [onNavigate]);

  const loadFertilizers = useCallback(async () => {
    try {
      const data = await apiClient.getFertilizers();
      setFertilizers(data || []);
    } catch (err) {
      console.error('Failed to load fertilizers:', err);
      setError(err.message || 'Failed to load fertilizers');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFertilizers();
  }, [loadFertilizers]);

  useEffect(() => {
    let mounted = true;

    const initSocket = async () => {
      try {
        await apiClient.ensureSocketConnected();
        if (mounted) {
          console.log('Socket connected for fertilizers');
        }
      } catch (e) {
        console.warn('Socket connection failed');
      }

      apiClient.on('resources:change', () => {
        if (mounted) {
          loadFertilizers();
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
      console.log('Auto-refreshing fertilizers...');
      loadFertilizers();
    }, 30000);

    return () => {
      mounted = false;
      apiClient.off('resources:change');
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, [loadFertilizers]);

  const getCategory = useCallback((nutrientContent) => {
    if (!nutrientContent) return 'complex';
    const lower = nutrientContent.toLowerCase();
    if (lower.includes('zn') || lower.includes('iron') || lower.includes('boron') || lower.includes('micronutrient')) {
      return 'micronutrient';
    }
    if (lower.includes('organic') || lower.includes('vermi') || lower.includes('compost')) {
      return 'organic';
    }
    if (lower.includes('n-p') || lower.includes('npk') || (lower.includes('10') && lower.includes('26'))) {
      return 'complex';
    }
    if (lower.includes('k') || lower.includes('potash') || lower.includes('k₂o') || lower.includes('k2o')) {
      return 'potassium';
    }
    if (lower.includes('p') || lower.includes('phosph')) {
      return 'phosphorus';
    }
    if (lower.includes('n') || lower.includes('urea') || lower.includes('nitrogen')) {
      return 'nitrogen';
    }
    return 'complex';
  }, []);

  const escapeHtml = useCallback((text) => {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }, []);

  const viewFertilizerDetail = useCallback((name) => {
    const slug = name.toLowerCase().trim();
    const mappings = {
      'urea': 'urea',
      'dap (diammonium phosphate)': 'dap-diammonium-phosphate',
      'dap diammonium phosphate': 'dap-diammonium-phosphate',
      'mop (muriate of potash)': 'mop-muriate-of-potash',
      'mop muriate of potash': 'mop-muriate-of-potash',
      'npk 10-26-26': 'npk-10-26-26',
      'zinc sulphate': 'zinc-sulphate',
      'vermicompost': 'vermicompost',
    };
    if (mappings[slug]) {
      onNavigate('fertilizer-detail', { fertilizerId: mappings[slug] });
    } else {
      const cleanSlug = slug.replace(/[()]/g, '').replace(/\s+/g, '-').replace(/^-|-$/g, '');
      onNavigate('fertilizer-detail', { fertilizerId: cleanSlug });
    }
  }, [onNavigate]);

  if (loading) {
    return (
      <div className="fertilizers-page">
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
              <h2 className="section-title">Fertilizer Guide & Application Methods</h2>
            </div>
            <div className="fertilizer-categories">
              <div className="state-container">
                <div className="spinner" />
                <h3 className="state-title">Loading fertilizers...</h3>
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="fertilizers-page">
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
              <h2 className="section-title">Fertilizer Guide & Application Methods</h2>
            </div>
            <div className="fertilizer-categories">
              <div className="state-container">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                <h3 className="state-title">Unable to load fertilizers.</h3>
                <p className="state-desc">{error}</p>
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  const grouped = {};
  fertilizers.forEach(f => {
    const category = getCategory(f.nutrientContent);
    if (!grouped[category]) grouped[category] = [];
    grouped[category].push(f);
  });

  return (
    <div className="fertilizers-page">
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
            <h2 className="section-title">Fertilizer Guide & Application Methods</h2>
          </div>

          <div className="fertilizer-categories">
            {Object.keys(grouped).length === 0 ? (
              <div className="no-results">
                <p>No fertilizers found</p>
              </div>
            ) : (
              Object.entries(grouped).map(([category, items]) => {
                const config = CATEGORY_CONFIG[category] || { label: category.toUpperCase(), icon: '⚗️', class: category };
                return (
                  <div key={category} className="category-card" data-category={category}>
                    <div className={`category-header ${config.class}`}>
                      <span className="category-icon">{config.icon}</span>
                      <h3 className="category-title">{config.label}</h3>
                    </div>
                    <div className="fertilizer-list">
                      {items.map((f) => (
                        <article key={f.id || f.name} className="fertilizer-item">
                          <div className="fertilizer-header">
                            <div className="fertilizer-name-row">
                              <h4 className="fertilizer-name">{escapeHtml(f.name || 'Unknown')}</h4>
                              <span className={`nutrient-tag ${config.class}-tag`}>{config.label.split(' ')[0]}</span>
                            </div>
                            <p className="fertilizer-formula">Formula: {escapeHtml(f.nutrientContent || 'N/A')}</p>
                          </div>
                          <div className="nutrients-info">
                            <span className="nutrients-label">Nutrients: {escapeHtml(f.nutrientContent || 'N/A')}</span>
                          </div>
                          <div className="fertilizer-details">
                            <div className="detail-row">
                              <span className="detail-label">Purpose:</span>
                              <span className="detail-text">{escapeHtml(f.cropsStage || 'General purpose')}</span>
                            </div>
                            <div className="detail-row">
                              <span className="detail-label">Suitable Crops:</span>
                              <span className="detail-text">{escapeHtml(f.suitableCrops || 'N/A')}</span>
                            </div>
                            <div className="detail-row">
                              <span className="detail-label">Application Method:</span>
                              <span className="detail-text">{escapeHtml(f.applicationMethod || 'N/A')}</span>
                            </div>
                            <div className="detail-row">
                              <span className="detail-label">Dosage:</span>
                              <span className="detail-text">{escapeHtml(f.dosage || 'N/A')}</span>
                            </div>
                            <div className="detail-row">
                              <span className="detail-label">Application Timing:</span>
                              <span className="detail-text">{escapeHtml(f.timing || 'N/A')}</span>
                            </div>
                            <div className="detail-row">
                              <span className="detail-label">Suitable Soil:</span>
                              <span className="detail-text">{escapeHtml(f.notes || 'All soil types')}</span>
                            </div>
                          </div>
                          <button className="guide-button" onClick={() => viewFertilizerDetail(f.name)}>
                            View Guide
                          </button>
                        </article>
                      ))}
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