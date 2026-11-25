import React, { useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useToast } from '../../../components/feedback/ToastProvider';
import { cropsSlice, selectCrops } from '../../../features/crops/slices';
import { CropWorkspaceTabs, ReasonDialog } from '../../../features/cropPlanning/components';
import { STATUS_LABEL, cropIcon } from '../../../features/cropPlanning/labels';
import {
  cancelPlan,
  deletePlan,
  fetchLand,
  fetchPlans,
  requestPlanCancellation,
  requestPlanRevision,
  selectCropPlanning,
  uiActions,
  withdrawPlan,
} from '../../../features/cropPlanning/slices';
import { useCropPlanningPage } from '../../../features/cropPlanning/useCropPlanningPage';
import { IRRIGATION_TYPES, SOIL_TYPES } from '../../../features/farmWeather/constants';
import { offSocket, onSocket } from '../../../services/socket';
import { allowSaved, harvestLimits, sowingLimits } from '../../../utils/dateLimits';
import './CropPlanning.css';

const cropEmojis = {
  Wheat: '🌾',
  Rice: '🍚',
  Corn: '🌽',
  Tomatoes: '🍅',
  Cotton: '🧵',
  Sugarcane: '🎋',
  Potatoes: '🥔',
  Onions: '🧅',
};

export default function CropPlanning({ onBack, onNavigate }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const planDispatch = useCropPlanningPage((dispatch) => {
    dispatch(cropsSlice.fetchItems());
    dispatch(fetchPlans());
    dispatch(fetchLand({ unit: 'Acres' }));
  });
  const cropState = useSelector(selectCrops);
  const crops = cropState.items;
  const { plans, land: landState, ui } = useSelector(selectCropPlanning);
  const cropPageUi = ui.farmerCropPage;
  const cropForm = cropPageUi.cropForm;
  const {
    planDialog,
    planActionError,
    planActionBusy,
    confirmation,
    confirmationError,
    confirmationBusy,
  } = cropPageUi;
  const showAddEditModal = cropForm.open;
  const cropFormError = cropForm.error;
  const {
    name: cropName,
    area: cropArea,
    sowingDate,
    harvestDate,
    season: cropSeason,
    status: cropStatus,
    soilType: cropSoil,
    irrigationType: cropIrrigation,
  } = cropForm.fields;
  const land = landState.status === 'ready' ? landState.data : null;
  const editingCrop = crops.find((crop) => String(crop.id) === String(cropForm.editingCropId)) || null;
  const detailsCrop = crops.find((crop) => String(crop.id) === String(cropPageUi.detailsCropId)) || null;
  const confirmationCrop = cropPageUi.confirmation?.cropId
    ? crops.find((crop) => String(crop.id) === String(cropPageUi.confirmation.cropId)) || null
    : null;
  const dialogPlan = cropPageUi.planDialog
    ? plans.items.find((plan) => String(plan.id) === String(cropPageUi.planDialog.planId)) || null
    : null;
  const confirmationPlan = cropPageUi.confirmation?.planId
    ? plans.items.find((plan) => String(plan.id) === String(cropPageUi.confirmation.planId)) || null
    : null;

  useEffect(() => {
    const refresh = () => {
      planDispatch(fetchPlans());
      planDispatch(cropsSlice.fetchItems());
      planDispatch(fetchLand({ unit: 'Acres' }));
    };
    onSocket('crop-plans:change', refresh);
    return () => offSocket('crop-plans:change', refresh);
  }, [planDispatch]);

  const stats = useMemo(() => {
    const total = crops.length;
    const growing = crops.filter((c) => c.status === 'growing').length;
    const ready = crops.filter((c) => c.status === 'ready').length;
    const totalArea = crops.reduce((sum, c) => sum + (parseFloat(c.area) || 0), 0);

    return {
      total,
      growing,
      ready,
      totalArea: totalArea.toFixed(1),
    };
  }, [crops]);

  const planById = useMemo(() => new Map(plans.items.map((plan) => [String(plan.id), plan])), [plans.items]);
  const cropIds = useMemo(() => new Set(crops.map((crop) => String(crop.id))), [crops]);
  const plansWithoutCrop =
    cropState.status === 'ready' ? plans.items.filter((plan) => !plan.cropId || !cropIds.has(String(plan.cropId))) : [];
  const planStatusesReady = plans.status === 'ready';

  const openEditModal = (crop) => {
    planDispatch(
      uiActions.openFarmerCropForm({
        editingCropId: crop.id,
        fields: {
          name: crop.name || crop.cropName || '',
          area: crop.area || '',
          sowingDate: crop.sowingDate || crop.plantingDate || '',
          harvestDate: crop.harvestDate || '',
          season: crop.season || 'Rabi',
          status: crop.status || 'growing',
          soilType: crop.soilType || '',
          irrigationType: crop.irrigationType || '',
        },
      }),
    );
    // The crop being edited does not count against its own new area.
    planDispatch(fetchLand({ unit: 'Acres', cropId: crop.id }));
  };

  const closeCropModal = () => {
    planDispatch(uiActions.closeFarmerCropForm());
  };

  const setCropField = (name, value) => {
    planDispatch(uiActions.setFarmerCropField({ name, value }));
  };

  /** Land still free for this crop, or null when the profile has no land area yet. */
  const freeLand = land?.registered ? Number(land.remaining ?? 0) : null;

  const handleSaveCrop = async (e) => {
    e.preventDefault();
    planDispatch(uiActions.setFarmerCropFormError(null));
    if (cropForm.editingCropId && !editingCrop) {
      planDispatch(uiActions.setFarmerCropFormError('This crop is no longer available. Reload the crop list and try again.'));
      return;
    }
    const name = String(cropName || '').trim();
    const area = Number(cropArea);
    if (!name) {
      planDispatch(uiActions.setFarmerCropFormError('Crop name is required.'));
      return;
    }
    if (!Number.isFinite(area) || area <= 0 || area > 100000) {
      planDispatch(uiActions.setFarmerCropFormError('Area must be a number between 0 and 100000.'));
      return;
    }
    if (freeLand !== null && area > freeLand) {
      const unit = land.registered.unit;
      planDispatch(uiActions.setFarmerCropFormError(
        `Only ${freeLand} ${unit} of your ${land.registered.area} ${unit} is still free` +
          `${land.allocated > 0 ? ` (${land.allocated} ${unit} is already allocated to your other crops)` : ''}. ` +
          `Enter ${freeLand} ${unit} or less.`,
      ));
      return;
    }
    if (sowingDate && harvestDate && harvestDate < sowingDate) {
      planDispatch(uiActions.setFarmerCropFormError('Harvest date cannot be before the sowing date.'));
      return;
    }
    const payload = {
      name: cropName,
      cropName: cropName,
      area: parseFloat(cropArea) || 0,
      season: cropSeason,
      sowingDate,
      harvestDate,
      status: cropStatus,
      soilType: cropSoil,
      irrigationType: cropIrrigation,
    };

    try {
      if (editingCrop) {
        await planDispatch(cropsSlice.updateItem({ id: editingCrop.id, changes: payload })).unwrap();
        showToast('Crop updated successfully!', 'success');
      } else {
        await planDispatch(cropsSlice.createItem(payload)).unwrap();
        showToast('Crop added successfully!', 'success');
      }
      closeCropModal();
      planDispatch(fetchLand({ unit: 'Acres' }));
    } catch (err) {
      planDispatch(uiActions.setFarmerCropFormError(typeof err === 'string' ? err : err?.message || 'Failed to save crop.'));
    }
  };

  const handleDelete = async (cropId) => {
    try {
      await planDispatch(cropsSlice.deleteItem(cropId)).unwrap();
      showToast('Crop deleted successfully.', 'success');
      planDispatch(fetchLand({ unit: 'Acres' }));
      return true;
    } catch (error) {
      planDispatch(
        uiActions.setFarmerConfirmationError(typeof error === 'string' ? error : error?.message || 'Failed to delete crop.'),
      );
      showToast(typeof error === 'string' ? error : error?.message || 'Failed to delete crop.', 'error');
      return false;
    }
  };

  const runPlanAction = async (thunk, success) => {
    planDispatch(uiActions.setFarmerPlanActionBusy(true));
    planDispatch(uiActions.setFarmerPlanActionError(null));
    try {
      await planDispatch(thunk).unwrap();
      planDispatch(uiActions.closeFarmerPlanDialog());
      await Promise.all([
        planDispatch(fetchPlans()),
        planDispatch(cropsSlice.fetchItems()),
        planDispatch(fetchLand({ unit: 'Acres' })),
      ]);
      showToast(success, 'success');
      return true;
    } catch (err) {
      const message = typeof err === 'string' ? err : err?.message || 'Could not update the crop plan.';
      planDispatch(
        cropPageUi.confirmation
          ? uiActions.setFarmerConfirmationError(message)
          : uiActions.setFarmerPlanActionError(message),
      );
      return false;
    } finally {
      planDispatch(uiActions.setFarmerPlanActionBusy(false));
    }
  };

  const removeDraftPlan = (plan) => {
    planDispatch(uiActions.openFarmerConfirmation({ type: 'delete-plan', planId: plan.id }));
  };

  const withdrawPendingPlan = (plan) => {
    planDispatch(uiActions.openFarmerConfirmation({ type: 'withdraw-plan', planId: plan.id }));
  };

  const openPlanDialog = (type, plan) => {
    planDispatch(uiActions.openFarmerPlanDialog({ type, planId: plan.id }));
  };

  const confirmAction = async () => {
    if (!confirmation) return;
    planDispatch(uiActions.setFarmerConfirmationBusy(true));
    try {
      planDispatch(uiActions.setFarmerConfirmationError(null));
      if (confirmation.type === 'delete-crop') {
        if (await handleDelete(confirmation.cropId)) planDispatch(uiActions.closeFarmerConfirmation());
        return;
      }
      if (!confirmationPlan) return;
      if (confirmation.type === 'delete-plan') {
        if (await runPlanAction(deletePlan(confirmationPlan.id), 'Draft deleted.')) {
          planDispatch(uiActions.closeFarmerConfirmation());
        }
      } else if (confirmation.type === 'withdraw-plan') {
        if (await runPlanAction(withdrawPlan({ id: confirmationPlan.id }), 'Plan withdrawn. You can now edit or delete it.')) {
          planDispatch(uiActions.closeFarmerConfirmation());
        }
      }
    } finally {
      planDispatch(uiActions.setFarmerConfirmationBusy(false));
    }
  };

  const planActionButtons = (plan) => {
    switch (plan.status) {
      case 'draft':
        return (
          <>
            <button type="button" className="btn btn-primary" onClick={() => navigate(`/farmer/crop-plans/${plan.id}/edit`)}>Edit</button>
            <button type="button" className="btn btn-danger" onClick={() => removeDraftPlan(plan)}>Delete draft</button>
          </>
        );
      case 'pending_supervisor':
        return <button type="button" className="btn btn-outline" onClick={() => withdrawPendingPlan(plan)}>Withdraw</button>;
      case 'pending_farmer':
        return (
          <>
            <button type="button" className="btn btn-outline" onClick={() => openPlanDialog('revision', plan)}>Request changes</button>
            <button type="button" className="btn btn-danger" onClick={() => openPlanDialog('cancel', plan)}>Cancel plan</button>
          </>
        );
      case 'active':
        return (
          <>
            <button type="button" className="btn btn-outline" onClick={() => openPlanDialog('modification', plan)}>Request Modification</button>
            <button type="button" className="btn btn-danger" onClick={() => openPlanDialog('cancellation', plan)}>Request Cancellation</button>
          </>
        );
      case 'changes_requested':
        return <button type="button" className="btn btn-primary" onClick={() => navigate(`/farmer/crop-plans/${plan.id}/edit`)}>Update and resubmit</button>;
      case 'revision_requested':
        return <span className="crop-plan-action-note">Waiting for supervisor timeline changes.</span>;
      case 'cancellation_requested':
        return <span className="crop-plan-action-note">Waiting for supervisor cancellation approval.</span>;
      default:
        return null;
    }
  };

  const submitPlanDialog = () => {
    if (!dialogPlan) return;
    const { type } = planDialog;
    const message = planDialog.message;
    if (type === 'revision' || type === 'modification') {
      runPlanAction(requestPlanRevision({ id: dialogPlan.id, message }), 'Change request sent to your supervisor.');
    } else if (type === 'cancellation') {
      runPlanAction(requestPlanCancellation({ id: dialogPlan.id, reason: message }), 'Cancellation request sent to your supervisor.');
    } else {
      runPlanAction(cancelPlan({ id: dialogPlan.id, reason: message }), 'Crop plan cancelled.');
    }
  };

  return (
    <div className="crop-planning-page">
      <div className="container">
        {/* Header */}
        <header className="page-header">
          <div className="header-left">
            <button
              className="back-btn"
              onClick={() => (onBack ? onBack() : onNavigate ? onNavigate('dashboard') : navigate(-1))}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
            </button>
            <h1 className="page-title">Crops</h1>
          </div>
          <div>
            <button className="add-crop-btn" onClick={() => navigate('/farmer/crop-plans/new')}>
              <img src="/assets/farmer/add.png" alt="" style={{ width: 14, height: 14 }} />
              Plan a crop
            </button>
          </div>
        </header>

        <CropWorkspaceTabs active="records" />

        {/* Stats Row */}
        <div className="stats-row">
          <div className="stat-card">
            <p className="stat-label">Total Crops</p>
            <h2 className="stat-value">{stats.total}</h2>
          </div>
          <div className="stat-card">
            <p className="stat-label">Growing</p>
            <h2 className="stat-value">{stats.growing}</h2>
          </div>
          <div className="stat-card">
            <p className="stat-label">Ready to Harvest</p>
            <h2 className="stat-value">{stats.ready}</h2>
          </div>
          <div className="stat-card">
            <p className="stat-label">Total Area</p>
            <h2 className="stat-value">{stats.totalArea} acres</h2>
          </div>
        </div>

        {plans.status === 'error' && (
          <div className="form-error" role="alert">
            Crop-plan statuses could not be loaded. Plan-linked crop controls are locked until statuses load.
            <button type="button" className="btn btn-outline" onClick={() => planDispatch(fetchPlans())}>Retry</button>
          </div>
        )}
        {cropState.status === 'error' && (
          <div className="form-error" role="alert">
            {cropState.error || 'Could not load crops.'}
            <button type="button" className="btn btn-outline" onClick={() => planDispatch(cropsSlice.fetchItems())}>Retry</button>
          </div>
        )}

        {/* Crops and crop plans */}
        {cropState.status === 'idle' || cropState.status === 'loading' || plans.status === 'idle' || plans.status === 'loading' ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#6B7280' }}>
            Loading crops and plans...
          </div>
        ) : cropState.status === 'error' ? null : crops.length === 0 && plansWithoutCrop.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#6B7280' }}>
            No crops planned yet. Click "Plan a crop" to get started.
          </div>
        ) : (
          <div className="crops-grid">
            {plansWithoutCrop.map((plan) => {
              const statusClass = ['active'].includes(plan.status)
                ? 'badge-growing'
                : ['completed', 'cancelled'].includes(plan.status)
                  ? 'badge-harvested'
                  : ['pending_supervisor', 'pending_farmer', 'revision_requested', 'cancellation_requested'].includes(plan.status)
                    ? 'badge-ready'
                    : 'badge-planned';
              return (
                <div key={`plan-${plan.id}`} className="crop-card">
                  <div className="crop-header">
                    <div className="crop-title-row">
                      <div className="crop-icon-box">{cropIcon(plan.refCropId || plan.cropName)}</div>
                      <div>
                        <h3 className="crop-name">{plan.cropName}</h3>
                        <p className="crop-area">{plan.area} {plan.areaUnit} · {plan.season}</p>
                      </div>
                    </div>
                    <span className={`badge ${statusClass}`}>{planStatusesReady ? STATUS_LABEL[plan.status] || plan.status : 'Status unavailable'}</span>
                  </div>
                  <div className="crop-body">
                    <div className="date-row">
                      <div>
                        <span className="date-label">Sowing Date</span>
                        <span className="date-value">{plan.sowingDate || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="date-label">Budget</span>
                        <span className="date-value">₹{Number(plan.budget || 0).toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                    <div className="action-buttons">
                      {planStatusesReady ? planActionButtons(plan) : <span className="crop-plan-action-note">Actions locked until crop-plan status loads.</span>}
                      <button type="button" className="btn btn-outline" onClick={() => navigate(`/farmer/crop-plans/${plan.id}`)}>View plan</button>
                    </div>
                  </div>
                </div>
              );
            })}
            {crops.map((crop) => {
              const name = crop.name || crop.cropName || 'Crop';
              const linkedToPlan = crop.planId !== null && crop.planId !== undefined;
              const plan = linkedToPlan ? planById.get(String(crop.planId)) : null;
              const legacyStatus = String(crop.status || '').toLowerCase();
              const hasActivityProgress = [...(crop.timeline || []), ...(crop.activities || [])].some((activity) => {
                const activityStatus = String(activity?.status || '').toLowerCase();
                const notStarted = ['', 'pending', 'planned', 'upcoming', 'scheduled', 'not_started'].includes(activityStatus);
                return !notStarted || activity?.actualStart || activity?.actualEnd || activity?.completedAt || activity?.actualCost != null;
              });
              const canEditLegacy = !linkedToPlan && !['harvested', 'completed', 'cancelled'].includes(legacyStatus);
              const canDeleteLegacy = !linkedToPlan && legacyStatus === 'planned' && !hasActivityProgress;
              const statusClass = plan
                ? plan.status === 'active'
                  ? 'badge-growing'
                  : ['completed', 'cancelled'].includes(plan.status)
                    ? 'badge-harvested'
                    : ['pending_supervisor', 'pending_farmer', 'revision_requested', 'cancellation_requested'].includes(plan.status)
                      ? 'badge-ready'
                      : 'badge-planned'
                : legacyStatus === 'ready'
                  ? 'badge-ready'
                  : ['harvested', 'completed', 'cancelled'].includes(legacyStatus)
                    ? 'badge-harvested'
                    : legacyStatus === 'planned'
                      ? 'badge-planned'
                      : 'badge-growing';

              return (
                <div key={crop.id} className="crop-card">
                  <div className="crop-header">
                    <div className="crop-title-row">
                      <div className="crop-icon-box">{cropEmojis[name] || cropIcon(name)}</div>
                      <div>
                        <h3 className="crop-name">{name}</h3>
                        <p className="crop-area">{crop.area || 0} acres</p>
                      </div>
                    </div>
                    <span className={`badge ${statusClass}`}>
                      {plan && planStatusesReady ? STATUS_LABEL[plan.status] : linkedToPlan ? 'Plan status unavailable' : crop.status || 'growing'}
                    </span>
                  </div>

                  <div className="crop-body">
                    <div className="date-row">
                      <div>
                        <span className="date-label">Sowing Date</span>
                        <span className="date-value">{crop.sowingDate || crop.plantingDate || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="date-label">Harvest Date</span>
                        <span className="date-value">{crop.harvestDate || 'N/A'}</span>
                      </div>
                    </div>

                    <div className="action-buttons">
                      <button
                        className="btn btn-outline"
                      onClick={() => planDispatch(uiActions.openFarmerCropDetails(crop.id))}
                      >
                        View Details
                      </button>
                      {plan && planStatusesReady ? (
                        <>
                          {planActionButtons(plan)}
                          <button type="button" className="btn btn-outline" onClick={() => navigate(`/farmer/crop-plans/${plan.id}`)}>View plan</button>
                        </>
                      ) : linkedToPlan ? (
                        <span className="crop-plan-action-note">Waiting for crop-plan status before enabling actions.</span>
                      ) : (
                        <>
                          <button
                            className="btn btn-primary"
                            onClick={() => openEditModal(crop)}
                            disabled={!canEditLegacy}
                            title={!canEditLegacy ? 'Completed or cancelled crops cannot be edited.' : undefined}
                          >
                            Edit
                          </button>
                          <button
                            className="btn btn-danger"
                            onClick={() => {
                              planDispatch(uiActions.openFarmerConfirmation({ type: 'delete-crop', cropId: crop.id }));
                            }}
                            disabled={!canDeleteLegacy}
                            title={!canDeleteLegacy ? 'Only planned legacy crops without completed activities can be deleted.' : undefined}
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>

      {planDialog && (
        <ReasonDialog
          title={
            planDialog.type === 'modification'
              ? 'Request a crop modification'
              : planDialog.type === 'cancellation'
                ? 'Request cancellation'
                : planDialog.type === 'revision'
                  ? 'Request timeline changes'
                  : 'Cancel this crop plan?'
          }
          label={
            planDialog.type === 'modification'
              ? 'What should your supervisor change in the timeline?'
              : planDialog.type === 'cancellation'
                ? 'Why do you need to cancel this active crop?'
                : planDialog.type === 'revision'
                  ? 'What should change in the proposed timeline?'
                  : 'Reason for cancellation'
          }
          confirmText={
            planDialog.type === 'modification' || planDialog.type === 'revision'
              ? 'Send request'
              : planDialog.type === 'cancellation'
                ? 'Request cancellation'
                : 'Cancel plan'
          }
          busy={planActionBusy}
          error={planActionError}
          messageValue={planDialog.message}
          onMessageChange={(e) => planDispatch(uiActions.setFarmerPlanDialogMessage(e.target.value))}
          onCancel={() => {
            planDispatch(uiActions.closeFarmerPlanDialog());
          }}
          onConfirm={submitPlanDialog}
        />
      )}

      {confirmation && (
        <div
          className="modal-overlay active"
          onClick={() => !confirmationBusy && planDispatch(uiActions.closeFarmerConfirmation())}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">
              {confirmation.type === 'delete-crop'
                ? 'Delete this crop cycle?'
                : confirmation.type === 'delete-plan'
                  ? `Delete the ${confirmationPlan?.cropName || 'crop'} draft?`
                  : 'Withdraw this plan?'}
            </h3>
            <p>
              {confirmation.type === 'delete-crop'
                ? `Are you sure you want to delete ${confirmationCrop?.name || confirmationCrop?.cropName || 'this crop cycle'}?`
                : confirmation.type === 'delete-plan'
                  ? 'This draft will be removed.'
                  : 'Withdraw this plan from supervisor approval? You can edit or delete it after withdrawal.'}
            </p>
            {confirmationError && <div className="form-error" role="alert">{confirmationError}</div>}
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-outline"
                disabled={confirmationBusy}
                onClick={() => planDispatch(uiActions.closeFarmerConfirmation())}
              >
                Keep
              </button>
              <button type="button" className="btn btn-danger" disabled={confirmationBusy} onClick={confirmAction}>
                {confirmationBusy ? 'Working…' : confirmation.type === 'withdraw-plan' ? 'Withdraw' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {showAddEditModal && (
        <div className="modal-overlay active" onClick={closeCropModal}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">{editingCrop ? 'Edit Crop' : 'Plan New Crop'}</h3>
            <form onSubmit={handleSaveCrop}>
              <div className="form-group">
                <label>Crop Name</label>
                <input
                  type="text"
                  value={cropName}
                  onChange={(e) => setCropField('name', e.target.value)}
                  placeholder="e.g. Wheat, Rice, Corn, Tomatoes"
                  required
                />
              </div>

              <div className="form-group">
                <label>Area (Acres)</label>
                <input
                  type="number"
                  step="0.1"
                  value={cropArea}
                  onChange={(e) => setCropField('area', e.target.value)}
                  placeholder="e.g. 5.5"
                  required
                />
                {freeLand !== null && (
                  <small style={{ color: '#6B7280', marginTop: 4, display: 'block' }}>
                    {land.registered.area} {land.registered.unit} registered · {land.allocated} {land.registered.unit} in use ·{' '}
                    {freeLand} {land.registered.unit} free
                  </small>
                )}
                {landState.status === 'error' && (
                  <small className="form-error" role="alert">
                    {landState.error || 'Land availability could not be loaded.'}
                  </small>
                )}
              </div>

              <div className="form-group">
                <label>Sowing Date</label>
                <input
                  type="date"
                  {...allowSaved(sowingLimits(), editingCrop?.sowingDate || editingCrop?.plantingDate)}
                  value={sowingDate}
                  onChange={(e) => setCropField('sowingDate', e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Harvest Date</label>
                <input
                  type="date"
                  {...harvestLimits(sowingDate, editingCrop?.harvestDate)}
                  value={harvestDate}
                  onChange={(e) => setCropField('harvestDate', e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Season</label>
                <select value={cropSeason} onChange={(e) => setCropField('season', e.target.value)}>
                  <option value="Kharif">Kharif</option>
                  <option value="Rabi">Rabi</option>
                  <option value="Zaid">Zaid</option>
                </select>
              </div>

              <div className="form-group">
                <label>Soil type</label>
                <select value={cropSoil} onChange={(e) => setCropField('soilType', e.target.value)}>
                  <option value="">Not sure</option>
                  {/* Keep a saved value that is not in the list, e.g. "Alluvial Soil". */}
                  {cropSoil && !SOIL_TYPES.includes(cropSoil) && <option value={cropSoil}>{cropSoil}</option>}
                  {SOIL_TYPES.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </div>

              <div className="form-group">
                <label>Irrigation type</label>
                <select value={cropIrrigation} onChange={(e) => setCropField('irrigationType', e.target.value)}>
                  <option value="">Not sure</option>
                  {/* Keep a saved value that is not in the list, e.g. "Alluvial Soil". */}
                  {cropIrrigation && !IRRIGATION_TYPES.includes(cropIrrigation) && <option value={cropIrrigation}>{cropIrrigation}</option>}
                  {IRRIGATION_TYPES.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </div>

              <div className="form-group">
                <label>Status</label>
                <select value={cropStatus} onChange={(e) => setCropField('status', e.target.value)}>
                  <option value="growing">Growing</option>
                  <option value="ready">Ready to Harvest</option>
                  <option value="harvested">Harvested</option>
                  <option value="planned">Planned</option>
                </select>
              </div>

              {cropFormError && (
                <div className="form-error" role="alert" style={{ color: '#b91c1c', marginBottom: 10 }}>
                  {cropFormError}
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={closeCropModal}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingCrop ? 'Update Crop' : 'Save Crop'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Crop Details Modal */}
      {detailsCrop && (
        <div className="modal-overlay active" onClick={() => planDispatch(uiActions.closeFarmerCropDetails())}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">
              {detailsCrop.name || detailsCrop.cropName} Details
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '14px' }}>
              <div><strong>Status:</strong> {detailsCrop.status}</div>
              <div><strong>Cultivated Area:</strong> {detailsCrop.area} acres</div>
              <div><strong>Sowing Date:</strong> {detailsCrop.sowingDate || detailsCrop.plantingDate || 'N/A'}</div>
              <div><strong>Target Harvest:</strong> {detailsCrop.harvestDate || 'N/A'}</div>
              <div><strong>Timeline Status:</strong> {detailsCrop.timelineStatus || 'Active'}</div>
              {detailsCrop.timeline && detailsCrop.timeline.length > 0 && (
                <div>
                  <strong>Scheduled Activities:</strong>
                  <ul style={{ margin: '8px 0 0 16px', padding: 0 }}>
                    {detailsCrop.timeline.map((item, idx) => (
                      <li key={idx} style={{ marginBottom: '4px' }}>
                        {item.title} ({item.date}) - {item.status}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div className="modal-actions" style={{ marginTop: '24px' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  planDispatch(uiActions.closeFarmerCropDetails());
                  if (onNavigate) onNavigate('crop-timeline');
                }}
              >
                Open in Timeline &rarr;
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => planDispatch(uiActions.closeFarmerCropDetails())}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
