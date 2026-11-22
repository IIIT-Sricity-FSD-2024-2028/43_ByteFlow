/**
 * FindSupervisors — React port of frontend_V0/find-supervisors/.
 * Preserves layout, strings, client-side search/filter/sort, capacity
 * rules, and literal out-of-scope redirects exactly. Price sort options
 * exist but are unimplemented in the original — preserved as-is
 * (selecting them leaves order unchanged). Own local toast; no globals.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from '../../services/endpoints';
import styles from './FindSupervisors.module.css';
import { goTo } from '../../services/navigation';
// NOTE: 'plan-item-full' is a dead class hook from the original template
// (no matching rule in the original stylesheet) — preserved as a literal.

export default function FindSupervisors() {
  const [cachedSupervisors, setCachedSupervisors] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [search, setSearch] = useState('');
  const [crop, setCrop] = useState('');
  const [exp, setExp] = useState('');
  const [sort, setSort] = useState('default');
  const [selectedSupervisorId, setSelectedSupervisorId] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  function showToast(message, type = 'success') {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ message, type });
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }

  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const loadSupervisors = useCallback(async () => {
    try {
      setLoadError(null);
      setCachedSupervisors(null);
      const fetchPromise = api.discoverSupervisors({});
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Request timed out while contacting server')), 30000)
      );
      const data = await Promise.race([fetchPromise, timeoutPromise]);
      setCachedSupervisors(data || []);
    } catch (error) {
      console.error('Failed to discover supervisors:', error);
      setLoadError(error);
    }
  }, []);

  useEffect(() => {
    window.loadSupervisors = loadSupervisors;
    loadSupervisors();
    return () => { delete window.loadSupervisors; };
  }, [loadSupervisors]);

  function getFiltered() {
    if (!cachedSupervisors) return [];
    const q = search.toLowerCase().trim();
    const selectedCrop = crop.toLowerCase();
    const selectedExp = parseInt(exp || '0', 10);

    const filtered = cachedSupervisors.filter((sup) => {
      const name = (sup.name || '').toLowerCase();
      const qual = (sup.qualification || '').toLowerCase();
      const experience = (sup.experience || '').toLowerCase();
      const area = (sup.serviceArea || sup.district || '').toLowerCase();
      const bio = (sup.bio || '').toLowerCase();
      const expertise = (sup.expertise || '').toLowerCase();
      const plans = sup.plans || sup.activePlans || [];

      if (q !== '') {
        const matchesName = name.includes(q);
        const matchesQual = qual.includes(q);
        const matchesExp = experience.includes(q);
        const matchesArea = area.includes(q);
        const matchesBio = bio.includes(q);
        const matchesExpertise = expertise.includes(q);
        const matchesPlanService = plans.some((p) =>
          (p.title || '').toLowerCase().includes(q) ||
          (p.services || []).some((s) => s.toLowerCase().includes(q))
        );
        if (!matchesName && !matchesQual && !matchesExp && !matchesArea && !matchesBio && !matchesExpertise && !matchesPlanService) {
          return false;
        }
      }

      if (selectedCrop !== '') {
        const matchesExp = expertise.includes(selectedCrop);
        const matchesBio = bio.includes(selectedCrop);
        const matchesPlans = plans.some((p) =>
          (p.targetCrops || []).some((c) => c.toLowerCase().includes(selectedCrop))
        );
        if (!matchesExp && !matchesBio && !matchesPlans) return false;
      }

      if (selectedExp > 0) {
        const years = parseInt(experience, 10) || 5;
        if (years < selectedExp) return false;
      }

      return true;
    });

    // NOTE: price-asc / price-desc options exist in the dropdown but were
    // never implemented in the original — selecting them leaves order
    // unchanged. Preserved as-is.
    if (sort === 'rating') {
      filtered.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (sort === 'experience') {
      filtered.sort((a, b) => (parseInt(b.experience, 10) || 0) - (parseInt(a.experience, 10) || 0));
    }

    return filtered;
  }

  const filtered = getFiltered();

  const activeTags = [];
  if (search.trim()) activeTags.push(`Search: "${search.toLowerCase().trim()}"`);
  if (crop) {
    const c = crop.toLowerCase();
    activeTags.push(`Crop: ${c.charAt(0).toUpperCase() + c.slice(1)}`);
  }
  if (parseInt(exp || '0', 10)) activeTags.push(`Experience: ${parseInt(exp, 10)}+ Yrs`);

  function resetFilters() {
    setSearch('');
    setCrop('');
    setExp('');
    setSort('default');
  }

  function isFullyBooked(sup) {
    const totalFarmers = sup.totalFarmersCount || 0;
    const maxCap = sup.maxCapacity || 9;
    return sup.isFullyBooked || totalFarmers >= maxCap;
  }

  function selectSupervisor(id) {
    const sup = (cachedSupervisors || []).find((s) => Number(s.id) === Number(id));
    if (sup && isFullyBooked(sup)) {
      showToast('This supervisor is at full capacity (9/9 farmers). Please select another supervisor.', 'error');
      return;
    }
    setSelectedSupervisorId(Number(id));
  }

  function handleNext() {
    if (selectedSupervisorId == null) {
      showToast('Please select a supervisor first.', 'error');
      return;
    }
    const sup = (cachedSupervisors || []).find((s) => Number(s.id) === Number(selectedSupervisorId));
    if (sup && isFullyBooked(sup)) {
      showToast('This supervisor has reached maximum capacity across all plans.', 'error');
      return;
    }
    goTo(`/farmer/subscribe?supervisorId=${selectedSupervisorId}`);
  }

  const selectedSup = selectedSupervisorId == null
    ? null
    : (cachedSupervisors || []).find((s) => Number(s.id) === Number(selectedSupervisorId));
  const selectedBlocked = selectedSup && isFullyBooked(selectedSup);

  function renderPlansPreview(sup) {
    const plans = sup.plans || sup.activePlans || [];
    if (plans.length === 0) {
      return (
        <div className={styles.compactPlansBox} style={{ textAlign: 'center', color: '#64748B', fontSize: '12px' }}>
          No active schemes published yet
        </div>
      );
    }
    const minPrice = Math.min(...plans.map((p) => Number(p.price) || 0));
    return (
      <div className={styles.compactPlansBox}>
        <div className={styles.compactPlansTitle}>
          <span>Plan Categories ({plans.length})</span>
          <span style={{ color: '#00A955', fontWeight: 600 }}>From ₹{minPrice}</span>
        </div>
        <ul className={styles.compactPlansList}>
          {plans.slice(0, 3).map((p, idx) => {
            const current = p.currentFarmers || 0;
            const cap = p.capacity || 3;
            const planFull = p.isFull || current >= cap;
            const availSlots = p.availableSlots !== undefined ? p.availableSlots : Math.max(0, cap - current);
            return (
              <li key={idx} className={`${styles.compactPlanItem} ${planFull ? 'plan-item-full' : ''}`}>
                <div className={styles.compactPlanMain}>
                  <span className={styles.compactPlanName}>• {p.title}</span>
                  <span className={styles.compactPlanPrice}>
                    ₹{p.price} <span style={{ fontSize: '10px', fontWeight: 400, color: '#64748B' }}>/ {p.duration || '3 mo'}</span>
                  </span>
                </div>
                <span className={`${styles.planCapacityPill} ${planFull ? styles.planCapFull : styles.planCapAvail}`}>
                  {planFull ? '3/3 Full' : `${availSlots}/3 slots open`}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.findSupervisorsWrapper}>
        <a
          href="/farmer/dashboard"
          className={styles.backLink}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#475569', textDecoration: 'none', fontWeight: 600, fontSize: '14px', marginBottom: '14px' }}
        >
          &larr; Back to Dashboard
        </a>
        <div className={styles.pageHeading}>
          <h1 className={styles.pageTitle}>Find Agricultural Supervisors</h1>
          <p className={styles.pageSubtitle}>Discover verified agricultural experts, review supervision schemes, and choose a plan for your farm</p>
        </div>

        <div id="supervisorGridViewSection" className={`${styles.viewSection} ${styles.active}`}>
          <div className={styles.searchFilterCard}>
            <div className={styles.searchInputWrapper}>
              <svg className={styles.searchIcon} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                id="searchInput"
                placeholder="Search supervisors by name, crop, qualification, expertise, or services offered..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button
                className={`${styles.clearSearchBtn} ${search.trim() !== '' ? styles.active : ''}`}
                id="clearSearchBtn"
                title="Clear Search"
                onClick={() => setSearch('')}
              >
                ✕
              </button>
            </div>

            <div className={styles.filtersRow}>
              <div className={styles.filterGroup}>
                <label htmlFor="cropFilter">Crop Specialization</label>
                <select id="cropFilter" value={crop} onChange={(e) => setCrop(e.target.value)}>
                  <option value="">All Crops</option>
                  <option value="wheat">Wheat</option>
                  <option value="rice">Rice / Paddy</option>
                  <option value="cotton">Cotton</option>
                  <option value="sugarcane">Sugarcane</option>
                  <option value="vegetables">Vegetables</option>
                  <option value="fruits">Fruits &amp; Orchards</option>
                  <option value="pulses">Pulses / Dal</option>
                  <option value="maize">Maize / Corn</option>
                </select>
              </div>

              <div className={styles.filterGroup}>
                <label htmlFor="expFilter">Experience</label>
                <select id="expFilter" value={exp} onChange={(e) => setExp(e.target.value)}>
                  <option value="">All Experience</option>
                  <option value="3">3+ Years</option>
                  <option value="5">5+ Years</option>
                  <option value="10">10+ Years</option>
                </select>
              </div>

              <div className={styles.filterGroup}>
                <label htmlFor="sortFilter">Sort By</label>
                <select id="sortFilter" value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="default">Default</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="rating">Highest Rated</option>
                  <option value="experience">Most Experienced</option>
                </select>
              </div>

              <button className={styles.resetFiltersBtn} id="resetFiltersBtn" onClick={resetFilters}>
                ↺ Reset Filters
              </button>
            </div>

            <div className={styles.resultsMetaBar}>
              <span id="resultsCountText">
                {!cachedSupervisors && !loadError
                  ? 'Showing supervisors...'
                  : `Showing ${filtered.length} of ${(cachedSupervisors || []).length} verified supervisors`}
              </span>
              <div id="activeFiltersTags" className={styles.activeFiltersTags}>
                {activeTags.map((t) => (
                  <span key={t} className={styles.filterTag}>{t}</span>
                ))}
              </div>
            </div>
          </div>

          <div id="supervisorGrid" className={styles.supervisorGrid}>
            {!cachedSupervisors && !loadError && (
              <div className={styles.loadingState}>
                <div className={styles.spinner}></div>
                <p>Loading verified agricultural supervisors...</p>
              </div>
            )}
            {loadError && (
              <div className={styles.noData} style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '40px 20px' }}>
                <p style={{ color: '#EF4444', fontSize: '16px', fontWeight: 700, marginBottom: '6px' }}>Failed to load supervisors</p>
                <p style={{ marginBottom: '16px', fontSize: '13px', color: '#64748B' }}>{loadError.message || 'Please check backend connectivity and try again.'}</p>
                <button className={styles.resetFiltersBtn} id="retrySupervisorsBtn" style={{ padding: '8px 18px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }} onClick={loadSupervisors}>↺ Retry</button>
              </div>
            )}
            {cachedSupervisors && filtered.length === 0 && (
              <div className={styles.noData}>
                <p style={{ fontSize: '16px', fontWeight: 700, color: '#0F172A', marginBottom: '6px' }}>No supervisors found</p>
                <p style={{ fontSize: '14px', color: '#64748B', marginBottom: '16px' }}>We couldn&apos;t find any supervisors matching your criteria.</p>
                <button className={styles.resetFiltersBtn} onClick={resetFilters}>↺ Reset Filters</button>
              </div>
            )}
            {cachedSupervisors && filtered.map((sup) => {
              const totalFarmers = sup.totalFarmersCount || 0;
              const maxCap = sup.maxCapacity || 9;
              const booked = isFullyBooked(sup);
              const avatarInitial = (sup.name || 'S').charAt(0).toUpperCase();
              const expertiseList = (sup.expertise || '').split(',').map((s) => s.trim()).filter(Boolean);
              return (
                <div
                  key={sup.id}
                  className={`${styles.supervisorCard} ${booked ? styles.cardFullyBooked : ''} ${Number(selectedSupervisorId) === Number(sup.id) ? styles.selected : ''}`}
                  data-id={sup.id}
                  onClick={() => selectSupervisor(sup.id)}
                >
                  <div className={styles.supervisorCardSelect}>
                    <span className={styles.selectCircle}></span>
                    <span className={styles.selectLabel}>{booked ? 'Full' : 'Select'}</span>
                  </div>
                  <div>
                    <div className={styles.supervisorCardHeader}>
                      <div className={styles.supervisorAvatar}>{avatarInitial}</div>
                      <div className={styles.supervisorInfo}>
                        <div className={styles.supervisorNameRow}>
                          <h3 className={styles.supervisorName}>{sup.name}</h3>
                          <span className={styles.verifiedBadge}>✓ Verified</span>
                        </div>
                        <div className={styles.supervisorQual}>{sup.qualification || 'Qualification not provided'}</div>
                      </div>
                    </div>

                    <div className={styles.supervisorStatsPills}>
                      <span className={styles.statPill}>⭐ {sup.rating ? `${sup.rating} Rating` : 'New'}</span>
                      <span className={styles.statPill}>💼 {sup.experience ? `${sup.experience} Exp` : 'Experience n/a'}</span>
                      <span className={styles.statPill}>📍 {sup.serviceArea || sup.district || 'Location n/a'}</span>
                      <span className={`${styles.statPill} ${styles.capacityStatPill} ${booked ? styles.full : ''}`}>👥 {totalFarmers} / {maxCap} Farmers</span>
                    </div>

                    <div className={styles.cropTagsRow}>
                      {expertiseList.length > 0
                        ? expertiseList.slice(0, 3).map((e) => (
                          <span key={e} className={styles.cropTag}>🌱 {e}</span>
                        ))
                        : <span className={styles.cropTag} style={{ opacity: 0.6 }}>No specializations listed</span>}
                    </div>

                    <p className={styles.supervisorBioShort}>{sup.bio || 'No biography provided yet.'}</p>

                    {renderPlansPreview(sup)}
                  </div>

                  <button
                    className={`${styles.viewProfileBtn} ${booked ? styles.disabled : ''}`}
                    data-id={sup.id}
                    disabled={booked}
                    onClick={(e) => { e.stopPropagation(); selectSupervisor(sup.id); }}
                  >
                    {booked ? 'Fully Booked (9/9)' : 'Select Supervisor & View Plans →'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className={styles.selectionBar} id="selectionBar">
        <div className={styles.selectionBarInfo}>
          <span id="selectedSupervisorName">
            {selectedSupervisorId == null
              ? 'No supervisor selected'
              : selectedBlocked
                ? `Selected: ${selectedSup.name} (Fully Booked)`
                : selectedSup
                  ? `Selected: ${selectedSup.name}`
                  : 'Supervisor selected'}
          </span>
          <span id="selectedSupervisorHint">
            {selectedSupervisorId == null
              ? 'Tap a supervisor card to select it'
              : selectedBlocked
                ? 'This supervisor has no open slots. Please choose another.'
                : 'Continue to choose from available subscription plans'}
          </span>
        </div>
        <button
          className={styles.nextBtn}
          id="nextBtn"
          onClick={handleNext}
          disabled={selectedSupervisorId == null || selectedBlocked}
          style={{ opacity: (selectedSupervisorId == null || selectedBlocked) ? '0.5' : '1' }}
        >
          Next →
        </button>
      </div>

      {toast && (
        <div
          id="toast"
          className={`${styles.toast} ${styles.show}`}
          style={{ background: toast.type === 'error' ? '#EF4444' : '#00A955' }}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
