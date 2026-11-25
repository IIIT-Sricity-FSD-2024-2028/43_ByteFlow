/**
 * CropTimelines — Supervisor view for building, editing, and confirming
 * cultivation timelines for assigned farmers' crops.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../components/feedback/ToastProvider';
import { selectAccount } from '../../features/auth/selectors';
import { cropsSlice, selectCrops } from '../../features/crops/slices';
import { fetchSupervisedFarmers, selectCropPlanning } from '../../features/cropPlanning/slices';
import { useCropPlanningPage } from '../../features/cropPlanning/useCropPlanningPage';
import { off, on } from '../../services/socket';
import { allowSaved, isInRange, timelineLimits, today } from '../../utils/dateLimits';
import styles from './CropTimelines.module.css';

function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  try {
    return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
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

function eventLimits(crop, event) {
  return allowSaved(timelineLimits(crop), event.savedDate);
}

export default function CropTimelines({ onNavigate }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const account = useSelector(selectAccount);
  const supervisorId = Number(account?.user?.id);

  const dispatch = useCropPlanningPage(
    (d) => {
      if (!supervisorId) return;
      d(fetchSupervisedFarmers(supervisorId));
      d(cropsSlice.fetchItems());
    },
    [supervisorId],
  );

  const cropState = useSelector(selectCrops);
  const { supervisedFarmers } = useSelector(selectCropPlanning);
  const crops = cropState.items;
  const cropsLoading = cropState.status === 'idle' || cropState.status === 'loading';
  const cropsError = cropState.status === 'error';
  const saving = cropState.mutationStatus === 'saving';

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCropId, setEditingCropId] = useState(null);
  const [eventRows, setEventRows] = useState([]);
  const [viewModal, setViewModal] = useState({ open: false, cropId: null, cropName: 'Timeline Preview' });
  const idCounterRef = useRef(1);

  useEffect(() => {
    if (!supervisorId) {
      if (typeof onNavigate === 'function') onNavigate('supervisor-login');
      else navigate('/login');
    }
  }, [supervisorId, onNavigate, navigate]);

  useEffect(() => {
    if (!supervisorId) return undefined;
    const reload = () => dispatch(cropsSlice.fetchItems());
    on('crops:change', reload);
    return () => {
      off('crops:change', reload);
    };
  }, [dispatch, supervisorId]);

  useEffect(() => {
    return () => {
      dispatch(cropsSlice.clearDetail());
      dispatch(cropsSlice.clearTimeline());
    };
  }, [dispatch]);

  const farmerMap = useMemo(() => {
    const map = {};
    supervisedFarmers.items.forEach((f) => {
      map[f.id] = f;
    });
    return map;
  }, [supervisedFarmers.items]);

  const editingCrop = useMemo(() => {
    if (editingCropId == null) return null;
    return (
      crops.find((c) => String(c.id) === String(editingCropId)) ||
      (cropState.current && String(cropState.current.id) === String(editingCropId) ? cropState.current : null)
    );
  }, [crops, cropState.current, editingCropId]);

  const groupedFarmers = useMemo(() => {
    if (cropsLoading || cropsError || crops.length === 0) return [];
    const grouped = {};
    crops.forEach((crop) => {
      const key = crop.createdBy || 'unknown';
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(crop);
    });
    const farmerIds = Object.keys(grouped).sort((a, b) => {
      const nameA = (farmerMap[parseInt(a, 10)]?.name || grouped[a][0]?.farmerName || 'Unknown').toLowerCase();
      const nameB = (farmerMap[parseInt(b, 10)]?.name || grouped[b][0]?.farmerName || 'Unknown').toLowerCase();
      return nameA.localeCompare(nameB);
    });
    return farmerIds.map((fid) => {
      const farmerCrops = [...grouped[fid]].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      const farmerName = farmerMap[parseInt(fid, 10)]?.name || farmerCrops[0]?.farmerName || `Farmer #${fid}`;
      return { fid, farmerName, farmerCrops };
    });
  }, [crops, cropsLoading, cropsError, farmerMap]);

  function closeEditor() {
    setEditorOpen(false);
    setEditingCropId(null);
    setEventRows([]);
    dispatch(cropsSlice.clearDetail());
  }

  function closeView() {
    setViewModal({ open: false, cropId: null, cropName: 'Timeline Preview' });
    dispatch(cropsSlice.clearTimeline());
  }

  async function openEditor(cropId) {
    let crop = crops.find((c) => String(c.id) === String(cropId)) || null;
    if (!crop) {
      try {
        crop = await dispatch(cropsSlice.fetchOne(cropId)).unwrap();
      } catch {
        showToast('Could not load crop', 'error');
        return;
      }
    }
    if (!crop) {
      showToast('Could not load crop', 'error');
      return;
    }
    const existing = Array.isArray(crop.timeline)
      ? crop.timeline.map((e) => ({ ...e, savedDate: e.date }))
      : [];
    idCounterRef.current = existing.length + 1;
    setEditingCropId(crop.id);
    setEventRows(existing);
    setEditorOpen(true);
  }

  async function openView(cropId, cropName) {
    setViewModal({ open: true, cropId, cropName: `${cropName} - Timeline` });
    try {
      await dispatch(cropsSlice.fetchTimeline(cropId)).unwrap();
    } catch (error) {
      showToast(typeof error === 'string' ? error : error?.message || 'Failed to load timeline', 'error');
      closeView();
    }
  }

  function addEventRow() {
    const id = 'evt_' + (idCounterRef.current++);
    setEventRows((prev) => [
      ...prev,
      {
        id,
        type: 'irrigation',
        title: 'New Activity',
        date: '',
        description: '',
        status: 'pending',
      },
    ]);
  }

  function updateEventField(index, field, value) {
    setEventRows((prev) => prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row)));
  }

  function removeEventRow(index) {
    setEventRows((prev) => prev.filter((_, idx) => idx !== index));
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
    return templates
      .filter((e) => e.date <= harvest)
      .map((e) => ({
        id: 'evt_' + (idCounterRef.current++) + '_' + Math.random().toString(36).slice(2, 7),
        ...e,
        status: 'pending',
      }));
  }

  function suggestStandard() {
    if (editingCrop) {
      setEventRows(buildSuggestedTimeline(editingCrop));
      showToast('Standard timeline suggested. Adjust dates and confirm.', 'success');
    }
  }

  function collectEvents() {
    return eventRows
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
    if (!editingCrop) return;
    const events = collectEvents();
    if (events.length === 0) {
      showToast('Please add at least one event with a title and date.', 'error');
      return;
    }
    // These inputs are not in a form, so the browser does not check min and max.
    const invalid = eventRows.find((row) => row.date && !isInRange(row.date, eventLimits(editingCrop, row)));
    if (invalid) {
      const { min, max } = eventLimits(editingCrop, invalid);
      showToast(`"${invalid.title || 'Activity'}" must be dated between ${min} and ${max}.`, 'error');
      return;
    }
    try {
      if (confirm) {
        await dispatch(cropsSlice.confirmTimeline({ id: editingCrop.id, timeline: events })).unwrap();
        showToast('Timeline assigned and sent to the farmer!', 'success');
      } else {
        await dispatch(cropsSlice.saveTimeline({ id: editingCrop.id, timeline: events })).unwrap();
        showToast('Timeline draft saved.', 'success');
      }
      closeEditor();
    } catch (error) {
      showToast(typeof error === 'string' ? error : error?.message || 'Failed to save timeline. Please try again.', 'error');
    }
  }

  const total = cropsLoading ? '-' : crops.length;
  const pendingCount = crops.filter((c) => c.timelineStatus !== 'confirmed').length;
  const pending = cropsLoading ? '-' : pendingCount;
  const confirmed = cropsLoading ? '-' : crops.length - pendingCount;

  const timelinePreview = cropState.timelinePreview;
  const previewEvents = timelinePreview?.timeline || [];
  const previewConfirmed = timelinePreview?.timelineStatus === 'confirmed';
  const previewRequested = timelinePreview?.timelineStatus === 'requested';
  const todayStr = new Date().toISOString().split('T')[0];

  const editingBudget = editingCrop?.estimatedBudget
    ? `₹${Number(editingCrop.estimatedBudget).toLocaleString()}`
    : 'N/A';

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
          <p className={styles['page-subtitle']}>Build &amp; confirm cultivation timelines for your farmers&apos; crops</p>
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
            {cropsLoading && <div className={styles.loading}>Loading crops...</div>}
            {!cropsLoading && cropsError && (
              <div className={styles.loading}>Failed to load crops. Please try again.</div>
            )}
            {!cropsLoading && !cropsError && crops.length === 0 && (
              <div className={styles['empty-state']}>
                <p>No crops found for your assigned farmers yet.</p>
                <p className={styles['empty-hint']}>
                  When a farmer adds a crop, it will appear here for you to build and confirm its timeline.
                </p>
              </div>
            )}
            {!cropsLoading && !cropsError && groupedFarmers.length > 0 && (
              <div>
                {groupedFarmers.map(({ fid, farmerName, farmerCrops }) => (
                  <div className={styles['farmer-group']} key={fid}>
                    <div className={styles['farmer-group-header']}>
                      <div className={styles['farmer-avatar']}>{farmerName.charAt(0).toUpperCase()}</div>
                      <div>
                        <h3 className={styles['farmer-name']}>{farmerName}</h3>
                        <span className={styles['farmer-crop-count']}>
                          {farmerCrops.length} crop{farmerCrops.length > 1 ? 's' : ''}
                        </span>
                      </div>
                    </div>
                    <div className={styles['crop-grid']}>
                      {farmerCrops.map((crop) => {
                        const isConfirmed = crop.timelineStatus === 'confirmed';
                        const isRequested = crop.timelineStatus === 'requested';
                        const hasTimeline = Array.isArray(crop.timeline) && crop.timeline.length > 0;
                        const actionLabel = hasTimeline ? 'Edit Timeline' : 'Assign Timeline';
                        const statusBadgeClass = isConfirmed
                          ? styles['badge-confirmed']
                          : isRequested
                            ? styles['badge-requested']
                            : styles['badge-pending'];
                        const statusBadgeText = isConfirmed ? 'Confirmed' : isRequested ? 'Requested' : 'Pending';
                        const budget = crop.estimatedBudget ? `₹${Number(crop.estimatedBudget).toLocaleString()}` : null;
                        const displayCropName = crop.name || crop.cropName || 'Unnamed Crop';

                        return (
                          <div
                            key={crop.id}
                            className={`${styles['crop-card']} ${isRequested ? styles['crop-card-requested'] : ''}`}
                          >
                            <div className={styles['crop-card-top']}>
                              <div className={styles['crop-card-icon']}>
                                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <path d="M12 22c-4-3-8-7-8-12a8 8 0 0116 0c0 5-4 9-8 12z" />
                                  <circle cx="12" cy="10" r="3" />
                                </svg>
                              </div>
                              <div className={styles['crop-card-title']}>
                                <h4>{displayCropName}</h4>
                                <span className={styles['crop-variety']}>{crop.variety || ''}</span>
                              </div>
                              <span className={`${styles['status-badge']} ${statusBadgeClass}`}>
                                {statusBadgeText}
                              </span>
                            </div>
                            <div className={styles['crop-card-meta']}>
                              <span>Season: {crop.season || 'N/A'}</span>
                              <span>Sowing: {crop.sowingDate || crop.plantingDate || 'N/A'}</span>
                              <span>Area: {crop.area || 0} {crop.areaUnit || 'acres'}</span>
                              {crop.field && <span>Field: {crop.field}</span>}
                              {crop.irrigationType && <span>Irrigation: {crop.irrigationType}</span>}
                              {crop.soilType && <span>Soil: {crop.soilType}</span>}
                              {budget && <span>Budget: {budget}</span>}
                              {crop.expectedYield ? <span>Exp. Yield: {crop.expectedYield} qtl</span> : null}
                              {crop.harvestDate && <span>Harvest: {crop.harvestDate}</span>}
                            </div>
                            {isRequested && (
                              <div className={styles['crop-request-note']}>
                                Activity timeline requested by the farmer — review the crop plan, assign a timeline, and send it to the farmer.
                              </div>
                            )}
                            {crop.notes && (
                              <div className={styles['crop-notes']}>
                                <span className={styles['crop-notes-label']}>Farmer notes:</span> {crop.notes}
                              </div>
                            )}
                            <div className={styles['crop-card-footer']}>
                              <span className={styles['crop-events-count']}>
                                {hasTimeline ? `${crop.timeline.length} timeline events` : 'No timeline yet'}
                              </span>
                              <div className={styles['crop-card-actions']}>
                                <button
                                  type="button"
                                  className={styles['btn-view']}
                                  onClick={() => openView(crop.id, displayCropName)}
                                >
                                  View
                                </button>
                                <button
                                  type="button"
                                  className={styles['btn-build']}
                                  onClick={() => openEditor(crop.id)}
                                >
                                  {actionLabel}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      <div className={`${styles['modal-overlay']} ${editorOpen ? styles.active : ''}`} id="timelineModal">
        <div className={`${styles.modal} ${styles['large-modal']}`}>
          <div className={styles['modal-header']}>
            <h3 id="modalTitle">
              {editingCrop ? `${editingCrop.name || editingCrop.cropName || 'Crop'} - Timeline` : 'Assign Crop Timeline'}
            </h3>
            <button type="button" className={styles['modal-close']} id="closeModal" onClick={closeEditor}>
              &times;
            </button>
          </div>
          {editingCrop && (
            <div className={styles['crop-summary']} id="cropSummary">
              <div className={styles['summary-item']}>
                <span className={styles['summary-label']}>Crop</span>
                <span className={styles['summary-value']}>{editingCrop.name || editingCrop.cropName || 'N/A'}</span>
              </div>
              <div className={styles['summary-item']}>
                <span className={styles['summary-label']}>Variety</span>
                <span className={styles['summary-value']}>{editingCrop.variety || 'N/A'}</span>
              </div>
              <div className={styles['summary-item']}>
                <span className={styles['summary-label']}>Sowing Date</span>
                <span className={styles['summary-value']}>{editingCrop.sowingDate || editingCrop.plantingDate || 'N/A'}</span>
              </div>
              <div className={styles['summary-item']}>
                <span className={styles['summary-label']}>Season</span>
                <span className={styles['summary-value']}>{editingCrop.season || 'N/A'}</span>
              </div>
              <div className={styles['summary-item']}>
                <span className={styles['summary-label']}>Area</span>
                <span className={styles['summary-value']}>{editingCrop.area || 0} {editingCrop.areaUnit || 'acres'}</span>
              </div>
              <div className={styles['summary-item']}>
                <span className={styles['summary-label']}>Harvest</span>
                <span className={styles['summary-value']}>{editingCrop.harvestDate || 'N/A'}</span>
              </div>
              <div className={styles['summary-item']}>
                <span className={styles['summary-label']}>Irrigation</span>
                <span className={styles['summary-value']}>{editingCrop.irrigationType || 'N/A'}</span>
              </div>
              <div className={styles['summary-item']}>
                <span className={styles['summary-label']}>Soil</span>
                <span className={styles['summary-value']}>{editingCrop.soilType || 'N/A'}</span>
              </div>
              <div className={styles['summary-item']}>
                <span className={styles['summary-label']}>Budget</span>
                <span className={styles['summary-value']}>{editingBudget}</span>
              </div>
              <div className={styles['summary-item']}>
                <span className={styles['summary-label']}>Exp. Yield</span>
                <span className={styles['summary-value']}>
                  {editingCrop.expectedYield ? `${editingCrop.expectedYield} qtl` : 'N/A'}
                </span>
              </div>
              {editingCrop.notes && (
                <div className={`${styles['summary-item']} ${styles['summary-full']}`}>
                  <span className={styles['summary-label']}>Farmer Notes</span>
                  <span className={styles['summary-value']}>{editingCrop.notes}</span>
                </div>
              )}
            </div>
          )}
          <div className={styles['timeline-editor']}>
            <div className={styles['editor-toolbar']}>
              <button
                type="button"
                className={`${styles.btn} ${styles['btn-secondary']}`}
                id="suggestBtn"
                onClick={suggestStandard}
              >
                Suggest Standard Timeline
              </button>
              <button
                type="button"
                className={`${styles.btn} ${styles['btn-secondary']}`}
                id="addEventBtn"
                onClick={addEventRow}
              >
                + Add Event
              </button>
            </div>
            <div className={styles['events-list']} id="eventsList">
              {eventRows.length === 0 ? (
                <div className={styles['events-empty']}>
                  No events yet. Add an event or use &quot;Suggest Standard Timeline&quot;.
                </div>
              ) : (
                eventRows.map((event, index) => {
                  const limits = eventLimits(editingCrop, event);
                  return (
                    <div className={styles['event-row']} data-index={index} key={event.id || index}>
                      <div className={styles['event-row-head']}>
                        <span className={styles['event-num']}>{index + 1}</span>
                        <select
                          className={styles['event-type']}
                          value={event.type || 'irrigation'}
                          onChange={(e) => updateEventField(index, 'type', e.target.value)}
                        >
                          {eventTypes.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                        <input
                          className={styles['event-title']}
                          type="text"
                          placeholder="Event title"
                          value={event.title || ''}
                          onChange={(e) => updateEventField(index, 'title', e.target.value)}
                        />
                        <input
                          className={styles['event-date']}
                          type="date"
                          min={limits.min}
                          max={limits.max}
                          value={event.date || ''}
                          onChange={(e) => updateEventField(index, 'date', e.target.value)}
                        />
                        <button
                          type="button"
                          className={styles['event-remove']}
                          title="Remove event"
                          onClick={() => removeEventRow(index)}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                        </button>
                      </div>
                      <textarea
                        className={styles['event-desc']}
                        rows="2"
                        placeholder="Short description / instructions for this activity"
                        value={event.description || ''}
                        onChange={(e) => updateEventField(index, 'description', e.target.value)}
                      />
                    </div>
                  );
                })
              )}
            </div>
          </div>
          <div className={styles['modal-actions']}>
            <button type="button" className={`${styles['modal-btn']} ${styles['modal-btn-cancel']}`} id="cancelBtn" onClick={closeEditor}>
              Cancel
            </button>
            <button
              type="button"
              className={`${styles['modal-btn']} ${styles['modal-btn-secondary']}`}
              id="saveDraftBtn"
              disabled={saving}
              onClick={() => saveTimeline(false)}
            >
              Save Draft
            </button>
            <button
              type="button"
              className={`${styles['modal-btn']} ${styles['modal-btn-confirm']}`}
              id="confirmBtn"
              disabled={saving}
              onClick={() => saveTimeline(true)}
            >
              Assign &amp; Send to Farmer
            </button>
          </div>
        </div>
      </div>

      <div className={`${styles['modal-overlay']} ${viewModal.open ? styles.active : ''}`} id="viewModal">
        <div className={styles.modal}>
          <div className={styles['modal-header']}>
            <h3 id="viewModalTitle">{viewModal.cropName}</h3>
            <button type="button" className={styles['modal-close']} id="closeViewModal" onClick={closeView}>
              &times;
            </button>
          </div>
          <div className={styles['view-timeline']} id="viewTimeline">
            {cropState.timelineStatus === 'loading' ? (
              <div className={styles['events-empty']}>Loading timeline...</div>
            ) : timelinePreview ? (
              <>
                <div className={`${styles['view-banner']} ${previewConfirmed ? styles['banner-confirmed'] : styles['banner-pending']}`}>
                  {previewConfirmed
                    ? `Status: Confirmed${timelinePreview.timelineConfirmedAt ? ` on ${formatDate(timelinePreview.timelineConfirmedAt)}` : ''}`
                    : previewRequested
                      ? 'Status: Activity timeline requested by the farmer — pending your confirmation'
                      : 'Status: Pending confirmation'}
                </div>
                <div className={styles['view-events-list']}>
                  {previewEvents.length > 0 ? (
                    previewEvents.map((e, idx) => {
                      const status = e.status === 'completed' || (e.date && e.date < todayStr) ? 'completed' : 'upcoming';
                      return (
                        <div className={styles['view-event']} key={e.id || idx}>
                          <div className={`${styles['view-event-dot']} ${styles[status]}`} />
                          <div className={styles['view-event-body']}>
                            <div className={styles['view-event-head']}>
                              <span className={styles['view-event-title']}>{e.title}</span>
                              <span className={styles['view-event-date']}>{e.date || 'N/A'}</span>
                            </div>
                            <span className={`${styles['view-event-status']} ${styles[status]}`}>
                              {status === 'completed' ? 'Completed' : 'Upcoming'}
                            </span>
                            {e.description && <p className={styles['view-event-desc']}>{e.description}</p>}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className={styles['events-empty']}>No events in this timeline yet.</div>
                  )}
                </div>
              </>
            ) : null}
          </div>
          <div className={styles['modal-actions']}>
            <button
              type="button"
              className={`${styles['modal-btn']} ${styles['modal-btn-confirm']}`}
              id="closeViewBtn"
              onClick={closeView}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
