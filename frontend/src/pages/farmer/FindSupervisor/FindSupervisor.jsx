import React, { useState, useEffect, useMemo } from 'react';
import api from '../../../services/apiClient';
import RatingInline from '../../../features/ratings/RatingInline';
import { ratingsApi } from '../../../features/ratings/api';
import './FindSupervisor.css';
import { goTo } from '../../../services/navigation';

export default function FindSupervisor({ onBack, onNavigate }) {
  const [supervisors, setSupervisors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [ratingScores, setRatingScores] = useState({});

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [cropFilter, setCropFilter] = useState('');
  const [expFilter, setExpFilter] = useState('');
  const [sortFilter, setSortFilter] = useState('default');

  useEffect(() => {
    const fetchSupervisors = async () => {
      setLoading(true);
      try {
        const data = await api.discoverSupervisors();
        setSupervisors(
          (data || []).filter(
            (supervisor) =>
              supervisor.email?.trim().toLowerCase() !== 'sharma@farmops.com',
          ),
        );
      } catch (err) {
        console.error('Error fetching supervisors:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchSupervisors();
  }, []);

  useEffect(() => {
    const ids = supervisors.map((supervisor) => supervisor.id).filter(Boolean);
    if (!ids.length) return;
    ratingsApi
      .scores(ids)
      .then((map) => setRatingScores(map || {}))
      .catch(() => {});
  }, [supervisors]);

  const filteredSupervisors = useMemo(() => {
    let result = [...supervisors];

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (s) =>
          (s.name || '').toLowerCase().includes(q) ||
          (s.qualification || '').toLowerCase().includes(q) ||
          (s.expertise || '').toLowerCase().includes(q) ||
          (s.bio || '').toLowerCase().includes(q) ||
          (s.serviceArea || '').toLowerCase().includes(q)
      );
    }

    // Crop filter
    if (cropFilter) {
      const c = cropFilter.toLowerCase();
      result = result.filter(
        (s) =>
          (s.expertise || '').toLowerCase().includes(c) ||
          (s.bio || '').toLowerCase().includes(c)
      );
    }

    // Experience filter
    if (expFilter) {
      const minYears = parseInt(expFilter, 10);
      result = result.filter((s) => {
        const years = parseInt(s.experience, 10) || 0;
        return years >= minYears;
      });
    }

    // Sort
    if (sortFilter === 'rating') {
      result.sort(
        (a, b) =>
          Number(ratingScores[String(b.id)] ?? 1000) -
          Number(ratingScores[String(a.id)] ?? 1000),
      );
    } else if (sortFilter === 'experience') {
      result.sort(
        (a, b) =>
          (parseInt(b.experience, 10) || 0) - (parseInt(a.experience, 10) || 0)
      );
    }

    return result;
  }, [supervisors, searchQuery, cropFilter, expFilter, sortFilter, ratingScores]);

  const selectedSupervisor = useMemo(
    () => supervisors.find((s) => s.id === selectedId),
    [supervisors, selectedId]
  );

  const handleResetFilters = () => {
    setSearchQuery('');
    setCropFilter('');
    setExpFilter('');
    setSortFilter('default');
  };

  const handleSelect = (sup) => {
    if (sup.isFullyBooked) {
      alert(`${sup.name} is currently at full capacity (9/9 farmers). Please select another verified supervisor.`);
      return;
    }
    setSelectedId(sup.id === selectedId ? null : sup.id);
  };

  const handleProceed = () => {
    if (!selectedSupervisor) return;
    if (onNavigate) {
      onNavigate('subscribe-plan', { supervisorId: selectedSupervisor.id });
    } else {
      goTo(`/farmer/subscribe?supervisorId=${selectedSupervisor.id}`);
    }
  };

  return (
    <div className="find-supervisors-page">
      <div className="wrapper">
        <button
          className="back-link"
          onClick={() => (onBack ? onBack() : onNavigate ? onNavigate('dashboard') : window.history.back())}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
          Back to Farmer Dashboard
        </button>

        <div className="page-heading">
          <h1 className="page-title">Find Agricultural Supervisors</h1>
          <p className="page-subtitle">
            Discover verified agricultural experts, review supervision schemes, and choose a plan for your farm
          </p>
        </div>

        {/* Search & Filters */}
        <div className="search-filter-card">
          <div className="search-input-wrapper">
            <svg className="search-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              className="search-input"
              placeholder="Search supervisors by name, crop, qualification, expertise, or services offered..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button className="clear-search-btn" onClick={() => setSearchQuery('')}>
                ✕
              </button>
            )}
          </div>

          <div className="filters-row">
            <div className="filter-group">
              <label>Crop Specialization</label>
              <select value={cropFilter} onChange={(e) => setCropFilter(e.target.value)}>
                <option value="">All Crops</option>
                <option value="wheat">Wheat</option>
                <option value="rice">Rice / Paddy</option>
                <option value="cotton">Cotton</option>
                <option value="sugarcane">Sugarcane</option>
                <option value="vegetables">Vegetables</option>
                <option value="fruits">Fruits & Orchards</option>
                <option value="pulses">Pulses / Dal</option>
                <option value="maize">Maize / Corn</option>
              </select>
            </div>

            <div className="filter-group">
              <label>Experience</label>
              <select value={expFilter} onChange={(e) => setExpFilter(e.target.value)}>
                <option value="">All Experience</option>
                <option value="3">3+ Years</option>
                <option value="5">5+ Years</option>
                <option value="10">10+ Years</option>
              </select>
            </div>

            <div className="filter-group">
              <label>Sort By</label>
              <select value={sortFilter} onChange={(e) => setSortFilter(e.target.value)}>
                <option value="default">Default</option>
                <option value="rating">Highest Rated</option>
                <option value="experience">Most Experienced</option>
              </select>
            </div>

            <button className="reset-filters-btn" onClick={handleResetFilters}>
              ↺ Reset Filters
            </button>
          </div>

          <div className="results-meta-bar">
            <span>Showing {filteredSupervisors.length} verified agricultural supervisors</span>
          </div>
        </div>

        {/* Supervisor Cards Grid */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#64748B' }}>
            <p>Loading verified agricultural supervisors...</p>
          </div>
        ) : filteredSupervisors.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#64748B' }}>
            <p>No supervisors found matching your criteria.</p>
            <button className="reset-filters-btn" onClick={handleResetFilters} style={{ marginTop: '12px' }}>
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="supervisor-grid">
            {filteredSupervisors.map((sup) => {
              const isSelected = selectedId === sup.id;
              const cropsList = (sup.expertise || '').split(',').map((c) => c.trim()).filter(Boolean);

              return (
                <div
                  key={sup.id}
                  className={`supervisor-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleSelect(sup)}
                >
                  <div>
                    <div className="supervisor-card-select">
                      <div className="select-circle" />
                      <span className="select-label">
                        {sup.isFullyBooked
                          ? 'Fully Booked (Max 9 Farmers)'
                          : isSelected
                          ? 'Selected'
                          : 'Select Supervisor'}
                      </span>
                    </div>

                    <div className="supervisor-card-header">
                      <div className="supervisor-avatar">
                        {(sup.name || 'S')[0]}
                      </div>
                      <div className="supervisor-info">
                        <div className="supervisor-name-row">
                          <span className="supervisor-name">{sup.name}</span>
                          <RatingInline userId={sup.id} />
                          <span className="verified-badge">✓ Verified</span>
                          {cropsList.length > 0 && (
                            <div className="crop-tags-row supervisor-name-tags">
                              {cropsList.map((crop) => (
                                <span key={crop} className="crop-tag">
                                  {crop}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="supervisor-qual">{sup.qualification}</div>
                      </div>
                    </div>

                    <div className="supervisor-stats-pills">
                      {sup.rating != null && (
                        <span className="stat-pill rating">
                          ★ {sup.rating}
                          {sup.reviewCount != null && ` (${sup.reviewCount})`}
                        </span>
                      )}
                      {sup.experience && <span className="stat-pill">{sup.experience} exp</span>}
                      {sup.serviceArea && <span className="stat-pill">{sup.serviceArea}</span>}
                    </div>

                    {(sup.experience || sup.previousEmployers || sup.expertise) && (
                      <div className="professional-experience">
                        <div className="professional-experience-title">Professional Experience</div>
                        {sup.experience && (
                          <p><strong>Years of experience:</strong> {sup.experience}</p>
                        )}
                        {sup.previousEmployers && (
                          <p><strong>Previous employers:</strong> {sup.previousEmployers}</p>
                        )}
                        {sup.expertise && (
                          <p><strong>Key skills / specialization:</strong> {sup.expertise}</p>
                        )}
                      </div>
                    )}

                    <p className="supervisor-bio">{sup.bio}</p>

                    {sup.plans && sup.plans.length > 0 && (
                      <div className="compact-plans-box">
                        <div className="compact-plans-title">Available Supervision Plans</div>
                        {sup.plans.map((p, idx) => (
                          <div key={idx} className="compact-plan-item">
                            <span>{p.title}</span>
                            <strong>{p.price}</strong>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Sticky Selection Bar */}
      <div className="selection-bar">
        <div className="selection-bar-info">
          <span id="selectedSupervisorName">
            {selectedSupervisor ? `Selected: ${selectedSupervisor.name}` : 'No supervisor selected'}
          </span>
          <span id="selectedSupervisorHint">
            {selectedSupervisor
              ? 'Click Proceed to confirm supervision advisory'
              : 'Tap a supervisor card to select advisory plan'}
          </span>
        </div>
        <button
          className="next-btn"
          disabled={!selectedSupervisor}
          onClick={handleProceed}
        >
          Proceed &rarr;
        </button>
      </div>
    </div>
  );
}
