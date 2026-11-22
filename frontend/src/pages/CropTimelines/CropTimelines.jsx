/**
 * CropTimelines — React port of frontend_V0/supervisor-crop-timelines/.
 * Lists assigned farmers' crops; supervisor builds/confirms timelines.
 * Crop cards and event rows render via the original HTML strings (inline
 * onclick with quote-escaping preserved exactly) through dangerouslySetInnerHTML.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from '../../services/endpoints';
import { on, off } from '../../services/socket';
import { allowSaved, isInRange, timelineLimits, today } from '../../utils/dateLimits';
import styles from './CropTimelines.module.css';
import { getSession } from '../../services/storage';
import { goTo } from '../../services/navigation';

function showToast(message, type) {
  if (typeof window !== 'undefined' && typeof window.showToast === 'function') {
    window.showToast(message, type || 'success');
  }
}

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(str) {
  return escapeHtml(str);
}

function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  try {
    return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch (e) {
    return dateStr;
  }
}

const eventTypes = [
  { value: 'sowing', label: 'Sowing' },
  { value: 'irrigation', label: 'Irrigation' },
  { value: 'weeding', label: 'Weeding' },
  { value: 'fertilizing', label: 'Fertilizing' },
  { value: 'pest-control', label: 'Pest Control' },
  { value: 'harvesting', label: 'Harvesting' },
  { value: 'other', label: 'Other' },
];

function renderCropCard(crop) {
  const confirmed = crop.timelineStatus === 'confirmed';
  const requested = crop.timelineStatus === 'requested';
  const hasTimeline = Array.isArray(crop.timeline) && crop.timeline.length > 0;
  const actionLabel = hasTimeline ? 'Edit Timeline' : 'Assign Timeline';
  const statusBadgeClass = confirmed ? 'badge-confirmed' : (requested ? 'badge-requested' : 'badge-pending');
  const statusBadgeText = confirmed ? 'Confirmed' : (requested ? 'Requested' : 'Pending');
  const budget = crop.estimatedBudget ? `₹${Number(crop.estimatedBudget).toLocaleString()}` : null;
  return `
      <div class="crop-card ${requested ? 'crop-card-requested' : ''}">
          <div class="crop-card-top">
              <div class="crop-card-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M12 22c-4-3-8-7-8-12a8 8 0 0116 0c0 5-4 9-8 12z"/>
                      <circle cx="12" cy="10" r="3"/>
                  </svg>
              </div>
              <div class="crop-card-title">
                  <h4>${escapeHtml(crop.name || crop.cropName || 'Unnamed Crop')}</h4>
                  <span class="crop-variety">${crop.variety ? escapeHtml(crop.variety) : ''}</span>
              </div>
              <span class="status-badge ${statusBadgeClass}">
                  ${statusBadgeText}
              </span>
          </div>
          <div class="crop-card-meta">
              <span>Season: ${crop.season || 'N/A'}</span>
              <span>Sowing: ${crop.sowingDate || crop.plantingDate || 'N/A'}</span>
              <span>Area: ${crop.area || 0} ${crop.areaUnit || 'acres'}</span>
              ${crop.field ? `<span>Field: ${escapeHtml(crop.field)}</span>` : ''}
              ${crop.irrigationType ? `<span>Irrigation: ${escapeHtml(crop.irrigationType)}</span>` : ''}
              ${crop.soilType ? `<span>Soil: ${escapeHtml(crop.soilType)}</span>` : ''}
              ${budget ? `<span>Budget: ${budget}</span>` : ''}
              ${crop.expectedYield ? `<span>Exp. Yield: ${crop.expectedYield} qtl</span>` : ''}
              ${crop.harvestDate ? `<span>Harvest: ${crop.harvestDate}</span>` : ''}
          </div>
          ${requested ? '<div class="crop-request-note">Activity timeline requested by the farmer — review the crop plan, assign a timeline, and send it to the farmer.</div>' : ''}
          ${crop.notes ? `<div class="crop-notes"><span class="crop-notes-label">Farmer notes:</span> ${escapeHtml(crop.notes)}</div>` : ''}
          <div class="crop-card-footer">
              <span class="crop-events-count">${hasTimeline ? crop.timeline.length + ' timeline events' : 'No timeline yet'}</span>
              <div class="crop-card-actions">
                  <button class="btn-view" onclick="openView(${crop.id}, '${escapeHtml(crop.name || crop.cropName || 'Unnamed Crop')}')">View</button>
                  <button class="btn-build" onclick="openEditor(${crop.id})">${actionLabel}</button>
              </div>
          </div>
      </div>`;
}

function eventLimits(crop, event) {
  return allowSaved(timelineLimits(crop), event.savedDate);
}

function renderEventRowsHtml(eventRows, crop) {
  if (eventRows.length === 0) {
    return '<div class="events-empty">No events yet. Add an event or use "Suggest Standard Timeline".</div>';
  }
  return eventRows.map((event, index) => `
      <div class="event-row" data-index="${index}">
          <div class="event-row-head">
              <span class="event-num">${index + 1}</span>
              <select class="event-type" onchange="updateEventField(${index}, 'type', this.value)">
                  ${eventTypes.map((t) => `<option value="${t.value}" ${event.type === t.value ? 'selected' : ''}>${t.label}</option>`).join('')}
              </select>
              <input class="event-title" type="text" placeholder="Event title" value="${escapeAttr(event.title)}" oninput="updateEventField(${index}, 'title', this.value)">
              <input class="event-date" type="date" min="${eventLimits(crop, event).min}" max="${eventLimits(crop, event).max}" value="${escapeAttr(event.date || '')}" onchange="updateEventField(${index}, 'date', this.value)">
              <button class="event-remove" title="Remove event" onclick="removeEventRow(${index})">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
              </button>
          </div>
          <textarea class="event-desc" rows="2" placeholder="Short description / instructions for this activity" oninput="updateEventField(${index}, 'description', this.value)">${escapeHtml(event.description || '')}</textarea>
      </div>
  `).join('');
}

export default function CropTimelines({ onNavigate }) {
  const supervisorIdRef = useRef(Number(getSession().userId));
  const [crops, setCrops] = useState(null); // null = loading
  const [cropsError, setCropsError] = useState(false);
  const [farmerMap, setFarmerMap] = useState({});
  const [editorOpen, setEditorOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState('Assign Crop Timeline');
  const [cropSummaryHtml, setCropSummaryHtml] = useState('');
  const [eventsVersion, setEventsVersion] = useState(0);
  const [viewTitle, setViewTitle] = useState('Timeline Preview');
  const [viewHtml, setViewHtml] = useState('');
  const [saving, setSaving] = useState(false);

  const cropsRef = useRef([]);
  const farmerMapRef = useRef({});
  const editingCropRef = useRef(null);
  const editingCropIdRef = useRef(null);
  const eventRowsRef = useRef([]);
  const idCounterRef = useRef(1);

  const loadCrops = useCallback(async () => {
    let list = [];
    try {
      list = (await api.getCrops()) || [];
    } catch (error) {
      console.error('Failed to load crops:', error);
      setCropsError(true);
      setCrops([]);
      return;
    }
    setCropsError(false);
    cropsRef.current = list;
    setCrops(list);
  }, []);

  useEffect(() => {
    const supervisorId = supervisorIdRef.current;
    if (!supervisorId) {
      if (typeof onNavigate === 'function') onNavigate('supervisor-login');
      else goTo('/supervisor-login');
      return;
    }
    let farmers = [];
    (async () => {
      try {
        farmers = (await api.getFarmersBySupervisor(supervisorId)) || [];
      } catch (error) {
        console.error('Failed to load farmers:', error);
        farmers = [];
      }
      const map = {};
      farmers.forEach((f) => { map[f.id] = f; });
      farmerMapRef.current = map;
      setFarmerMap(map);
      await loadCrops();
    })();
    const reload = () => loadCrops();
    on('crops:change', reload);
    return () => { off('crops:change', reload); };
  }, [loadCrops, onNavigate]);

  function renderEventRows() {
    setEventsVersion((v) => v + 1);
  }

  function addEventRow() {
    eventRowsRef.current.push({
      id: 'evt_' + (idCounterRef.current++),
      type: 'irrigation',
      title: 'New Activity',
      date: '',
      description: '',
      status: 'pending',
    });
    renderEventRows();
  }

  function buildSuggestedTimeline(crop) {
    const base = crop.sowingDate || crop.plantingDate || today();
    const baseDate = new Date(base);
    const addDays = (n) => {
      const d = new Date(baseDate);
      d.setDate(d.getDate() + n);
      return d.toISOString().split('T')[0];
    };
    const harvest = crop.harvestDate || addDays(90);
    const templates = [
      { type: 'sowing', title: 'Sowing / Planting', date: base, description: 'Sow seeds / plant seedlings in the prepared field.' },
      { type: 'irrigation', title: 'First Irrigation', date: addDays(15), description: 'Provide first irrigation to ensure good germination.' },
      { type: 'fertilizing', title: 'Fertilizer Application 1', date: addDays(20), description: 'Apply basal dose of fertilizer as per crop requirement.' },
      { type: 'weeding', title: 'Weeding', date: addDays(30), description: 'Remove weeds to reduce competition for water and nutrients.' },
      { type: 'irrigation', title: 'Second Irrigation', date: addDays(40), description: 'Maintain soil moisture during the critical growth stage.' },
      { type: 'pest-control', title: 'Pest Control', date: addDays(50), description: 'Monitor for pests and apply control measures if required.' },
      { type: 'fertilizing', title: 'Fertilizer Application 2', date: addDays(60), description: 'Apply top dressing at flowering / fruiting stage.' },
      { type: 'irrigation', title: 'Third Irrigation', date: addDays(75), description: 'Give final irrigation before maturity.' },
      { type: 'harvesting', title: 'Harvesting', date: harvest, description: 'Harvest the crop at maturity.' },
    ];
    // A short crop is harvested before the later standard steps are due.
    return templates.filter((e) => e.date <= harvest).map((e) => ({
      id: 'evt_' + (idCounterRef.current++) + '_' + Math.random().toString(36).slice(2, 7),
      ...e,
      status: 'pending',
    }));
  }

  function suggestStandard() {
    if (editingCropRef.current) {
      eventRowsRef.current = buildSuggestedTimeline(editingCropRef.current);
      renderEventRows();
      showToast('Standard timeline suggested. Adjust dates and confirm.', 'success');
    }
  }

  function collectEvents() {
    return eventRowsRef.current
      .filter((e) => e.title && e.title.trim() && e.date)
      .map((e) => ({
        id: e.id || 'evt_' + (idCounterRef.current++),
        type: e.type || 'irrigation',
        title: e.title.trim(),
        date: e.date,
        description: e.description || '',
        status: e.status || 'pending',
      }));
  }

  async function saveTimeline(confirm) {
    const events = collectEvents();
    if (events.length === 0) {
      showToast('Please add at least one event with a title and date.', 'error');
      return;
    }
    // These inputs are not in a form, so the browser does not check min and max.
    const crop = editingCropRef.current;
    const invalid = eventRowsRef.current.find((row) => row.date && !isInRange(row.date, eventLimits(crop, row)));
    if (invalid) {
      const { min, max } = eventLimits(crop, invalid);
      showToast(`"${invalid.title || 'Activity'}" must be dated between ${min} and ${max}.`, 'error');
      return;
    }
    setSaving(true);
    try {
      if (confirm) {
        await api.confirmCropTimeline(editingCropIdRef.current, events);
        showToast('Timeline assigned and sent to the farmer!', 'success');
      } else {
        await api.saveCropTimeline(editingCropIdRef.current, events);
        showToast('Timeline draft saved.', 'success');
      }
      closeEditor();
      await loadCrops();
    } catch (error) {
      console.error('Failed to save timeline:', error);
      showToast(error.message || 'Failed to save timeline. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  }

  function closeEditor() {
    setEditorOpen(false);
    document.body.style.overflow = '';
    editingCropRef.current = null;
    editingCropIdRef.current = null;
    eventRowsRef.current = [];
  }

  function closeView() {
    setViewOpen(false);
    document.body.style.overflow = '';
  }

  useEffect(() => {
    window.openEditor = async function (cropId) {
      editingCropIdRef.current = cropId;
      let editingCrop = cropsRef.current.find((c) => c.id === cropId) || null;
      if (!editingCrop) {
        try {
          editingCrop = await api.getCrop(cropId);
        } catch (e) {
          showToast('Could not load crop', 'error');
          return;
        }
      }
      editingCropRef.current = editingCrop;

      setModalTitle(`${editingCrop.name || editingCrop.cropName || 'Crop'} - Timeline`);

      const budget = editingCrop.estimatedBudget ? `₹${Number(editingCrop.estimatedBudget).toLocaleString()}` : 'N/A';

      setCropSummaryHtml(`
          <div class="summary-item"><span class="summary-label">Crop</span><span class="summary-value">${escapeHtml(editingCrop.name || editingCrop.cropName || 'N/A')}</span></div>
          <div class="summary-item"><span class="summary-label">Variety</span><span class="summary-value">${escapeHtml(editingCrop.variety || 'N/A')}</span></div>
          <div class="summary-item"><span class="summary-label">Sowing Date</span><span class="summary-value">${editingCrop.sowingDate || editingCrop.plantingDate || 'N/A'}</span></div>
          <div class="summary-item"><span class="summary-label">Season</span><span class="summary-value">${escapeHtml(editingCrop.season || 'N/A')}</span></div>
          <div class="summary-item"><span class="summary-label">Area</span><span class="summary-value">${editingCrop.area || 0} ${editingCrop.areaUnit || 'acres'}</span></div>
          <div class="summary-item"><span class="summary-label">Harvest</span><span class="summary-value">${editingCrop.harvestDate || 'N/A'}</span></div>
          <div class="summary-item"><span class="summary-label">Irrigation</span><span class="summary-value">${escapeHtml(editingCrop.irrigationType || 'N/A')}</span></div>
          <div class="summary-item"><span class="summary-label">Soil</span><span class="summary-value">${escapeHtml(editingCrop.soilType || 'N/A')}</span></div>
          <div class="summary-item"><span class="summary-label">Budget</span><span class="summary-value">${budget}</span></div>
          <div class="summary-item"><span class="summary-label">Exp. Yield</span><span class="summary-value">${editingCrop.expectedYield ? editingCrop.expectedYield + ' qtl' : 'N/A'}</span></div>
          ${editingCrop.notes ? `<div class="summary-item summary-full"><span class="summary-label">Farmer Notes</span><span class="summary-value">${escapeHtml(editingCrop.notes)}</span></div>` : ''}
      `);

      let existing = [];
      if (Array.isArray(editingCrop.timeline)) {
        existing = editingCrop.timeline.map((e) => ({ ...e, savedDate: e.date }));
      }
      eventRowsRef.current = existing.length ? existing : [];
      idCounterRef.current = eventRowsRef.current.length + 1;
      renderEventRows();

      setEditorOpen(true);
      document.body.style.overflow = 'hidden';
    };

    window.updateEventField = function (index, field, value) {
      if (eventRowsRef.current[index]) {
        eventRowsRef.current[index][field] = value;
      }
    };

    window.removeEventRow = function (index) {
      eventRowsRef.current.splice(index, 1);
      renderEventRows();
    };

    window.openView = async function (cropId, cropName) {
      try {
        const timelineData = await api.getCropTimeline(cropId);
        const events = timelineData.timeline || [];
        const confirmed = timelineData.timelineStatus === 'confirmed';
        const requested = timelineData.timelineStatus === 'requested';

        setViewTitle(`${cropName} - Timeline`);

        const today = new Date().toISOString().split('T')[0];
        const eventsHtml = events.length ? events.map((e) => {
          const status = e.status === 'completed' || (e.date && e.date < today) ? 'completed' : 'upcoming';
          return `
                  <div class="view-event">
                      <div class="view-event-dot ${status}"></div>
                      <div class="view-event-body">
                          <div class="view-event-head">
                              <span class="view-event-title">${escapeHtml(e.title)}</span>
                              <span class="view-event-date">${e.date || 'N/A'}</span>
                          </div>
                          <span class="view-event-status ${status}">${status === 'completed' ? 'Completed' : 'Upcoming'}</span>
                          ${e.description ? `<p class="view-event-desc">${escapeHtml(e.description)}</p>` : ''}
                      </div>
                  </div>`;
        }).join('') : '<div class="events-empty">No events in this timeline yet.</div>';

        setViewHtml(`
              <div class="view-banner ${confirmed ? 'banner-confirmed' : 'banner-pending'}">
                  ${confirmed
            ? 'Status: Confirmed' + (timelineData.timelineConfirmedAt ? ' on ' + formatDate(timelineData.timelineConfirmedAt) : '')
            : requested
              ? 'Status: Activity timeline requested by the farmer — pending your confirmation'
              : 'Status: Pending confirmation'}
              </div>
              <div class="view-events-list">${eventsHtml}</div>`);

        setViewOpen(true);
        document.body.style.overflow = 'hidden';
      } catch (error) {
        console.error('Failed to load timeline:', error);
        showToast(error.message || 'Failed to load timeline', 'error');
      }
    };

    return () => {
      delete window.openEditor;
      delete window.updateEventField;
      delete window.removeEventRow;
      delete window.openView;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadCrops]);

  const list = crops || [];
  const total = crops === null ? '-' : list.length;
  const pending = crops === null ? '-' : list.filter((c) => c.timelineStatus !== 'confirmed').length;
  const confirmed = crops === null ? '-' : (list.length - list.filter((c) => c.timelineStatus !== 'confirmed').length);

  let groupsHtml = '';
  if (crops !== null && !cropsError && list.length > 0) {
    const grouped = {};
    list.forEach((crop) => {
      const key = crop.createdBy || 'unknown';
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(crop);
    });
    const farmerIds = Object.keys(grouped).sort((a, b) => {
      const nameA = (farmerMap[parseInt(a)]?.name || 'Unknown').toLowerCase();
      const nameB = (farmerMap[parseInt(b)]?.name || 'Unknown').toLowerCase();
      return nameA.localeCompare(nameB);
    });
    groupsHtml = farmerIds.map((fid) => {
      const farmerName = farmerMap[parseInt(fid)]?.name || `Farmer #${fid}`;
      const farmerCrops = grouped[fid].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      return `
          <div class="farmer-group">
              <div class="farmer-group-header">
                  <div class="farmer-avatar">${farmerName.charAt(0).toUpperCase()}</div>
                  <div>
                      <h3 class="farmer-name">${farmerName}</h3>
                      <span class="farmer-crop-count">${farmerCrops.length} crop${farmerCrops.length > 1 ? 's' : ''}</span>
                  </div>
              </div>
              <div class="crop-grid">
                  ${farmerCrops.map((crop) => renderCropCard(crop)).join('')}
              </div>
          </div>`;
    }).join('');
  }

  // Map original global class names used inside injected HTML to module classes.
  // Only rewrites class attributes, never text content.
  function scopeInjected(html) {
    return String(html || '').replace(/class="([^"]*)"/g, (m, cls) => (
      `class="${cls.split(/\s+/).filter(Boolean).map((c) => styles[c] || c).join(' ')}"`
    ));
  }
  void eventsVersion;

  return (
    <div className={styles['dashboard-wrapper']}>
      <header className={styles['main-header']}>
        <button className={styles['back-button']} onClick={() => onNavigate && onNavigate('supervisor-dashboard')}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </button>
        <div className={styles['header-content']}>
          <h1 className={styles['page-title']}>Crop Timelines</h1>
          <p className={styles['page-subtitle']}>Build & confirm cultivation timelines for your farmers&apos; crops</p>
        </div>
      </header>

      <main className={styles['main-content']}>
        <div className={styles['stats-row']}>
          <div className={`${styles['stat-card']} ${styles['gradient-green']}`}>
            <div className={styles['stat-icon']}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 22c-4-3-8-7-8-12a8 8 0 0116 0c0 5-4 9-8 12z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
            </div>
            <div className={styles['stat-content']}>
              <span className={styles['stat-label']}>Total Crops</span>
              <span className={styles['stat-value']} id="stat-total-crops">{total}</span>
            </div>
          </div>
          <div className={`${styles['stat-card']} ${styles['gradient-amber']}`}>
            <div className={styles['stat-icon']}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 6v6l4 2" />
              </svg>
            </div>
            <div className={styles['stat-content']}>
              <span className={styles['stat-label']}>Timeline Pending</span>
              <span className={styles['stat-value']} id="stat-pending-timelines">{pending}</span>
            </div>
          </div>
          <div className={`${styles['stat-card']} ${styles['gradient-purple']}`}>
            <div className={styles['stat-icon']}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <div className={styles['stat-content']}>
              <span className={styles['stat-label']}>Timeline Confirmed</span>
              <span className={styles['stat-value']} id="stat-confirmed-timelines">{confirmed}</span>
            </div>
          </div>
        </div>

        <div className={styles['crops-section']}>
          <h2 className={styles['section-title']}>Assigned Farmers&apos; Crops</h2>
          <div id="cropsContainer">
            {crops === null && <div className={styles.loading}>Loading crops...</div>}
            {crops !== null && cropsError && <div className={styles.loading}>Failed to load crops. Please try again.</div>}
            {crops !== null && !cropsError && list.length === 0 && (
              <div className={styles['empty-state']}>
                <p>No crops found for your assigned farmers yet.</p>
                <p className={styles['empty-hint']}>When a farmer adds a crop, it will appear here for you to build and confirm its timeline.</p>
              </div>
            )}
            {crops !== null && !cropsError && list.length > 0 && (
              <div dangerouslySetInnerHTML={{ __html: scopeInjected(groupsHtml) }} />
            )}
          </div>
        </div>
      </main>

      <div className={`${styles['modal-overlay']} ${editorOpen ? styles.active : ''}`} id="timelineModal">
        <div className={`${styles.modal} ${styles['large-modal']}`}>
          <div className={styles['modal-header']}>
            <h3 id="modalTitle">{modalTitle}</h3>
            <button className={styles['modal-close']} id="closeModal" onClick={closeEditor}>&times;</button>
          </div>
          <div className={styles['crop-summary']} id="cropSummary" dangerouslySetInnerHTML={{ __html: scopeInjected(cropSummaryHtml) }} />
          <div className={styles['timeline-editor']}>
            <div className={styles['editor-toolbar']}>
              <button type="button" className={`${styles.btn} ${styles['btn-secondary']}`} id="suggestBtn" onClick={suggestStandard}>Suggest Standard Timeline</button>
              <button type="button" className={`${styles.btn} ${styles['btn-secondary']}`} id="addEventBtn" onClick={addEventRow}>+ Add Event</button>
            </div>
            <div className={styles['events-list']} id="eventsList" dangerouslySetInnerHTML={{ __html: scopeInjected(renderEventRowsHtml(eventRowsRef.current, editingCropRef.current)) }} />
          </div>
          <div className={styles['modal-actions']}>
            <button type="button" className={`${styles['modal-btn']} ${styles['modal-btn-cancel']}`} id="cancelBtn" onClick={closeEditor}>Cancel</button>
            <button type="button" className={`${styles['modal-btn']} ${styles['modal-btn-secondary']}`} id="saveDraftBtn" disabled={saving} onClick={() => saveTimeline(false)}>Save Draft</button>
            <button type="button" className={`${styles['modal-btn']} ${styles['modal-btn-confirm']}`} id="confirmBtn" disabled={saving} onClick={() => saveTimeline(true)}>Assign & Send to Farmer</button>
          </div>
        </div>
      </div>

      <div className={`${styles['modal-overlay']} ${viewOpen ? styles.active : ''}`} id="viewModal">
        <div className={styles.modal}>
          <div className={styles['modal-header']}>
            <h3 id="viewModalTitle">{viewTitle}</h3>
            <button className={styles['modal-close']} id="closeViewModal" onClick={closeView}>&times;</button>
          </div>
          <div className={styles['view-timeline']} id="viewTimeline" dangerouslySetInnerHTML={{ __html: scopeInjected(viewHtml) }} />
          <div className={styles['modal-actions']}>
            <button type="button" className={`${styles['modal-btn']} ${styles['modal-btn-confirm']}`} id="closeViewBtn" onClick={closeView}>Close</button>
          </div>
        </div>
      </div>
    </div>
  );
}
