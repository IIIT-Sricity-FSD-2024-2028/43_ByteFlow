import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { useToast } from '../../../components/feedback/ToastProvider';
import { cropsSlice, selectCrops } from '../../../features/crops/slices';
import { TimelineTable } from '../../../features/cropPlanning/components';
import { formatDate } from '../../../features/cropPlanning/logic/sowing';
import { fetchPlanDetail, fetchPlans, saveProgress, selectCropPlanning, uiActions } from '../../../features/cropPlanning/slices';
import { useCropPlanningPage } from '../../../features/cropPlanning/useCropPlanningPage';
import { goTo } from '../../../services/navigation';
import { offSocket, onSocket } from '../../../services/socket';
import './CropTimeline.css';

const cropIcons = {
  Wheat: '🌾',
  Rice: '🍚',
  Corn: '🌽',
  Tomatoes: '🍅',
  Cotton: '🧵',
  Sugarcane: '🎋',
};

const stageIcons = {
  sowing: '🌱',
  irrigation: '💧',
  fertilization: '🧪',
  pest: '🛡️',
  harvesting: '🚜',
  other: '📋',
};

export default function CropTimeline({ onBack, onNavigate, initialCropId }) {
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const requestedCropId = initialCropId || searchParams.get('cropId');
  const planDispatch = useCropPlanningPage((dispatch) => {
    dispatch(cropsSlice.fetchItems());
    dispatch(fetchPlans());
  });
  const cropState = useSelector(selectCrops);
  const crops = cropState.items;
  const cropPlanning = useSelector(selectCropPlanning);
  const { plans: planState, versions, progress, planUi, ui } = cropPlanning;
  const { error: progressError, notice: progressNotice } = ui;

  const [selectedCropId, setSelectedCropId] = useState(requestedCropId || null);
  const [selectionCleared, setSelectionCleared] = useState(false);

  useEffect(() => {
    if (requestedCropId) {
      setSelectedCropId(requestedCropId);
      setSelectionCleared(false);
    }
  }, [requestedCropId]);

  useEffect(() => {
    if (!requestedCropId && !selectionCleared && !selectedCropId && crops.length > 0) {
      setSelectedCropId(crops[0].id);
    }
  }, [crops, requestedCropId, selectedCropId, selectionCleared]);

  const selectedCrop = crops.find((c) => String(c.id) === String(selectedCropId)) || null;
  const selectedPlan =
    selectedCrop?.planId && String(planState.current?.id) === String(selectedCrop.planId) ? planState.current : null;
  const acceptedVersion = selectedPlan
    ? versions.items.find((version) => String(version.id) === String(selectedPlan.acceptedVersionId))
    : null;
  const returnedPlans = planState.items.filter((plan) => plan.status === 'changes_requested');
  const returnedPlansByCrop = returnedPlans.reduce((groups, plan) => {
    const cropName = plan.cropName || 'Other crops';
    (groups[cropName] ||= []).push(plan);
    return groups;
  }, {});

  useEffect(() => {
    if (selectedCrop?.planId) {
      planDispatch(uiActions.setUi({ error: null, notice: null }));
      planDispatch(fetchPlanDetail(selectedCrop.planId));
    }
  }, [planDispatch, selectedCrop?.planId]);

  useEffect(() => {
    const refreshPlan = (payload) => {
      if (selectedCrop?.planId && String(payload?.id) === String(selectedCrop.planId)) {
        planDispatch(fetchPlanDetail(selectedCrop.planId));
      }
      planDispatch(fetchPlans());
    };
    const refreshCrops = () => {
      planDispatch(cropsSlice.fetchItems());
    };
    onSocket('crop-plans:change', refreshPlan);
    onSocket('crops:change', refreshCrops);
    return () => {
      offSocket('crop-plans:change', refreshPlan);
      offSocket('crops:change', refreshCrops);
    };
  }, [planDispatch, selectedCrop?.planId]);

  const saveActivityProgress = async (activityId, body) => {
    if (!selectedPlan) return;
    planDispatch(uiActions.setUi({ error: null, notice: null }));
    try {
      await planDispatch(saveProgress({ id: selectedPlan.id, activityId, ...body })).unwrap();
      planDispatch(uiActions.setUi({ notice: 'Activity progress saved.' }));
    } catch (error) {
      planDispatch(
        uiActions.setUi({
          error: typeof error === 'string' ? error : error?.message || 'Could not save activity progress.',
        }),
      );
    }
  };

  const requesting =
    selectedCrop != null &&
    cropState.mutationStatus === 'saving' &&
    String(cropState.requestingTimelineId) === String(selectedCrop.id);

  const handleRequestTimeline = async () => {
    if (
      !selectedCrop ||
      requesting ||
      selectedCrop.timelineStatus === 'requested' ||
      selectedCrop.timelineStatus === 'confirmed'
    ) {
      return;
    }
    try {
      await planDispatch(cropsSlice.requestTimeline(selectedCrop.id)).unwrap();
      showToast('Timeline request sent to your supervisor!', 'success');
    } catch (err) {
      showToast(typeof err === 'string' ? err : err?.message || 'Failed to send timeline request.', 'error');
    }
  };

  const cropsLoading = cropState.status === 'idle' || cropState.status === 'loading';

  return (
    <div className="crop-timeline-view-page">
      <div className="dashboard-container">
        {/* Header */}
        <header className="main-header">
          <button
            type="button"
            className="back-button"
            onClick={() => {
              if (onBack) onBack();
              else if (onNavigate) onNavigate('dashboard');
              else goTo('/farmer/dashboard');
            }}
            aria-label="Back to Dashboard"
            title="Back to Dashboard"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </button>
          <div className="header-content">
            <h1 className="page-title">Crop Activity Timeline</h1>
          </div>
        </header>

        {/* Crop Selection Boxes */}
        <div className="crops-section">
          <h2 className="section-title">All Crops</h2>
          {cropsLoading ? (
            <div style={{ padding: '20px', color: '#64748B' }}>Loading crops...</div>
          ) : cropState.status === 'error' ? (
            <div className="returned-plans-state returned-plans-error" role="alert">
              <span>{cropState.error || 'Failed to load crops for timeline.'}</span>
              <button type="button" onClick={() => planDispatch(cropsSlice.fetchItems())}>
                Try again
              </button>
            </div>
          ) : (
            <div className="crops-container">
              {crops.map((crop) => {
                const isSelected = String(crop.id) === String(selectedCropId);
                const icon = cropIcons[crop.name] || '🌱';
                return (
                  <div
                    key={crop.id}
                    className={`crop-box ${isSelected ? 'active' : ''}`}
                    onClick={() => {
                      setSelectionCleared(false);
                      setSelectedCropId(crop.id);
                    }}
                  >
                    <div className="crop-icon">{icon}</div>
                    <div className="crop-name">{crop.name}</div>
                    <div className="crop-status">{crop.status || 'Active'}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {(planState.status === 'idle' || planState.status === 'loading') && (
          <div className="returned-plans-state">Checking for supervisor updates…</div>
        )}
        {planState.status === 'error' && (
          <div className="returned-plans-state returned-plans-error" role="alert">
            <span>{planState.error || 'Could not load your crop plans.'}</span>
            <button type="button" onClick={() => planDispatch(fetchPlans())}>
              Try again
            </button>
          </div>
        )}
        {planState.status === 'ready' && returnedPlans.length > 0 && (
          <section className="returned-plans-section">
            <div className="returned-plans-heading">
              <h2 className="section-title">Plans returned by your supervisor</h2>
              <p>Review the feedback and update each plan before resubmitting.</p>
            </div>
            {Object.entries(returnedPlansByCrop).map(([cropName, cropPlans]) => (
              <div className="returned-plan-crop" key={cropName}>
                <h3>{cropName}</h3>
                <div className="returned-plan-list">
                  {cropPlans.map((plan) => (
                    <div className="returned-plan-item" key={plan.id}>
                      <div className="returned-plan-info">
                        <strong>
                          {plan.season || 'Season not set'} · {plan.area} {plan.areaUnit}
                        </strong>
                        <span>Sowing {formatDate(plan.sowingDate)} · Changes requested by your supervisor</span>
                      </div>
                      <button type="button" onClick={() => goTo(`/farmer/crop-plans/${plan.id}`)}>
                        Review feedback
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Timeline Section */}
        {selectedCrop && (
          <div className="timeline-section">
            <div className="timeline-header">
              <h2 className="section-title" style={{ margin: 0 }}>
                {selectedCrop.name} - Activity Timeline
              </h2>
              <button
                className="close-timeline"
                onClick={() => {
                  setSelectionCleared(true);
                  setSelectedCropId(null);
                }}
                title="Hide Timeline"
              >
                &times;
              </button>
            </div>

            {/* Confirmation Banner */}
            <div className="timeline-banner">
              {selectedPlan?.status === 'cancelled' || selectedCrop.timelineStatus === 'cancelled' ? (
                <div className="banner-requested">
                  <span>
                    This crop was cancelled. Completed activities remain in your history; pending activities have stopped.
                  </span>
                </div>
              ) : selectedCrop.timelineStatus === 'confirmed' ? (
                <div className="banner-confirmed">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>
                    Timeline confirmed by your agricultural supervisor. Follow the scheduled cycle below.
                  </span>
                </div>
              ) : selectedCrop.timelineStatus === 'requested' ? (
                <div className="banner-requested">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 6v6l4 2" />
                  </svg>
                  <span>
                    Activity timeline request sent to your supervisor. Once approved, the stage plan will appear here.
                  </span>
                </div>
              ) : (
                <div>
                  <div className="banner-pending">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="10" />
                      <path d="M12 6v6l4 2" />
                    </svg>
                    <span>
                      Crop timeline is pending preparation by your supervisor.
                    </span>
                  </div>
                  <button
                    className="btn-request-timeline"
                    onClick={handleRequestTimeline}
                    disabled={requesting}
                  >
                    {requesting ? 'Sending request...' : 'Request Activity Timeline'}
                  </button>
                </div>
              )}
            </div>

            {/* Crop Info Bar */}
            <div className="crop-info-bar">
              <div className="info-item">
                <span className="info-label">Crop Name</span>
                <span className="info-value">{selectedCrop.name}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Area</span>
                <span className="info-value">{selectedCrop.area} acres</span>
              </div>
              <div className="info-item">
                <span className="info-label">Sowing Date</span>
                <span className="info-value">{selectedCrop.sowingDate || 'N/A'}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Expected Harvest</span>
                <span className="info-value">{selectedCrop.harvestDate || 'N/A'}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Status</span>
                <span className="info-value">{selectedPlan?.status === 'cancelled' ? 'Cancelled' : selectedCrop.status}</span>
              </div>
            </div>

            {/* Timeline Track */}
            {selectedCrop.planId ? (
              planUi.status === 'error' ? (
                <div className="returned-plans-state returned-plans-error" role="alert">
                  <span>{planUi.error || 'Could not load this crop plan timeline.'}</span>
                  <button type="button" onClick={() => planDispatch(fetchPlanDetail(selectedCrop.planId))}>
                    Try again
                  </button>
                </div>
              ) : !selectedPlan || !acceptedVersion ? (
                <div className="returned-plans-state">
                  {planUi.status === 'loading'
                    ? 'Loading the accepted activity timeline…'
                    : 'No accepted activity timeline is available for this crop.'}
                </div>
              ) : (
                <>
                  {progressError && <div className="returned-plans-error" role="alert">{progressError}</div>}
                  {progressNotice && <div className="returned-plans-state" role="status">{progressNotice}</div>}
                  <TimelineTable
                    activities={acceptedVersion.activities}
                    progress={progress.items}
                    onProgress={selectedPlan.status === 'active' ? saveActivityProgress : undefined}
                    completionOnly
                    cancelled={selectedPlan.status === 'cancelled'}
                  />
                </>
              )
            ) : (!selectedCrop.timeline || selectedCrop.timeline.length === 0) ? (
              <div style={{ textAlign: 'center', padding: '30px', color: '#64748B' }}>
                <p>
                  {selectedCrop.timelineStatus === 'requested'
                    ? 'Your supervisor has been notified and is preparing the activity timeline.'
                    : 'No activity milestones generated yet for this crop cycle.'}
                </p>
              </div>
            ) : (
              <div className="timeline-container">
                {selectedCrop.timeline.map((event, idx) => {
                  const isDone = event.status === 'completed';
                  const icon = stageIcons[event.type] || '📋';
                  return (
                    <div
                      key={idx}
                      className={`timeline-item ${event.type || 'other'} ${isDone ? 'completed' : ''}`}
                    >
                      <div className="timeline-card">
                        <div className="timeline-card-header">
                          <div className="timeline-title">
                            <span>{icon}</span>
                            <span>{event.title}</span>
                          </div>
                          <span className="timeline-date">{event.date}</span>
                        </div>
                        {event.description && (
                          <p className="timeline-desc">{event.description}</p>
                        )}
                        <span className={`timeline-status ${isDone ? 'completed' : 'upcoming'}`}>
                          {isDone ? 'Completed' : 'Upcoming'}
                        </span>
                      </div>
                    </div>
                  );
                })}
                <p className="timeline-readonly-note">This legacy timeline is read-only. Use an active crop plan to record activity completion.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
