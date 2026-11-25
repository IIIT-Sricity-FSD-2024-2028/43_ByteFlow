// Redux for smart crop planning. One slice per backend repository, each with the
// four CRUD reducers (create / read / update / delete). Every backend call is a thunk.
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { createLifecycle } from '../shared/lifecycle';
import { createRepositorySlice } from '../shared/repositorySlice';
import { createWriteThunk } from '../shared/thunkHelpers';
import { cropPlanningApi as cp } from './api';

/** Clearing actions: pages dispatch dashboardCleared when they unmount. */
export const cropPlanningLifecycle = createLifecycle('cropPlanning');
const lifecycle = { addClearCases: cropPlanningLifecycle.addClearCases };
const root = (state) => state.cropPlanning;

// ---------- repository slices ----------

export const refCropsRepo = createRepositorySlice({ name: 'cpRefCrops', select: (s) => root(s).refCrops, lifecycle, getOne: async () => null });
export const plotsRepo = createRepositorySlice({ name: 'cpPlots', select: (s) => root(s).plots, lifecycle, getOne: async () => null });
export const soilTestsRepo = createRepositorySlice({ name: 'cpSoilTests', select: (s) => root(s).soilTests, lifecycle, getOne: async () => null });
export const plansRepo = createRepositorySlice({ name: 'cpPlans', select: (s) => root(s).plans, lifecycle, getOne: cp.plan });
export const versionsRepo = createRepositorySlice({ name: 'cpVersions', select: (s) => root(s).versions, lifecycle, getOne: async () => null });
export const eventsRepo = createRepositorySlice({ name: 'cpEvents', select: (s) => root(s).events, lifecycle, getOne: async () => null });
export const progressRepo = createRepositorySlice({
  name: 'cpProgress',
  select: (s) => root(s).progress,
  lifecycle,
  key: 'activityId',
  getOne: async () => null,
});
export const historyRepo = createRepositorySlice({ name: 'cpHistory', select: (s) => root(s).history, lifecycle, getOne: async () => null });
export const supervisedFarmersRepo = createRepositorySlice({
  name: 'cpSupervisedFarmers',
  select: (s) => root(s).supervisedFarmers,
  lifecycle,
  getOne: async () => null,
});

// ---------- reads ----------

export const fetchRefCrops = () => refCropsRepo.fetchList({ call: cp.refCrops });
export const fetchPlots = () => plotsRepo.fetchList({ call: cp.plots });
export const fetchSoilTests = (plotId) => soilTestsRepo.fetchList({ call: () => cp.soilTests(plotId) });
export const fetchPlans = (filters = {}) => plansRepo.fetchList({ call: () => cp.plans(filters) });
export const fetchHistory = (filters = {}) => historyRepo.fetchList({ call: () => cp.history(filters) });
export const fetchSupervisedFarmers = (supervisorId) =>
  supervisedFarmersRepo.fetchList({ call: () => cp.supervisedFarmers(supervisorId) });

/**
 * The farmer's registered land and what is left for a new crop (or for the plan
 * being edited). `unit` asks for the figures in the unit the form works in.
 */
export const fetchLand = createAsyncThunk('cpLand/fetch', async (query, { getState, requestId, rejectWithValue }) => {
  try {
    const data = await cp.land(typeof query === 'object' && query !== null ? query : { planId: query });
    return root(getState()).land.requestId === requestId ? data : undefined;
  } catch (error) {
    return rejectWithValue(error?.message || 'Could not load your land area.');
  }
});

const landInitial = { status: 'idle', data: null, error: null, requestId: null };
const land = createSlice({
  name: 'cpLand',
  initialState: landInitial,
  reducers: {},
  extraReducers(builder) {
    cropPlanningLifecycle.addClearCases(builder, landInitial);
    builder
      .addCase(fetchLand.pending, (state, { meta }) => {
        state.requestId = meta.requestId;
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchLand.fulfilled, (state, { meta, payload }) => {
        if (state.requestId !== meta.requestId) return;
        state.status = 'ready';
        state.data = payload;
      })
      .addCase(fetchLand.rejected, (state, { meta, payload }) => {
        if (state.requestId !== meta.requestId) return;
        state.status = 'error';
        state.error = payload;
      });
  },
});

/** The open plan and its versions, events and progress, as four repositories. */
function planActions(detail) {
  const { versions = [], events = [], progress = [], ...plan } = detail;
  return [
    plansRepo.actions.open(plan),
    plansRepo.actions.create(plan),
    versionsRepo.actions.read(versions),
    eventsRepo.actions.read(events),
    progressRepo.actions.read(progress),
  ];
}

export const fetchPlanDetail = createAsyncThunk('cpPlanUi/fetch', async (id, { dispatch, getState, requestId, rejectWithValue }) => {
  try {
    const detail = await cp.plan(id);
    if (root(getState()).planUi.requestId === requestId) planActions(detail).forEach((a) => dispatch(a));
    return undefined;
  } catch (error) {
    return rejectWithValue(error?.message || 'Could not load the crop plan.');
  }
});

// ---------- plot and soil test CRUD ----------

export const createPlot = createWriteThunk('cpPlots/create', cp.createPlot, (plot) => [plotsRepo.actions.create(plot)]);
export const updatePlot = createWriteThunk('cpPlots/update', cp.updatePlot, (plot) => [plotsRepo.actions.update(plot)]);
export const deletePlot = createWriteThunk('cpPlots/delete', cp.deletePlot, (res) => [plotsRepo.actions.delete(res.id)]);
export const createSoilTest = createAsyncThunk('cpSoilTests/create', async (arg, { dispatch, rejectWithValue }) => {
  try {
    const test = await cp.createSoilTest(arg);
    dispatch(soilTestsRepo.actions.create(test));
    if (test?.plotId) dispatch(fetchSoilTests(test.plotId));
    return test;
  } catch (error) {
    return rejectWithValue(error?.message || 'The server did not save the change.');
  }
});
export const updateSoilTest = createWriteThunk('cpSoilTests/update', cp.updateSoilTest, (t) => [soilTestsRepo.actions.update(t)]);
export const deleteSoilTest = createWriteThunk('cpSoilTests/delete', cp.deleteSoilTest, (res) => [soilTestsRepo.actions.delete(res.id)]);

// ---------- plan CRUD and workflow ----------

/** Write thunks resolve with the saved plan's id (via unwrap()). */
function planWrite(type, call) {
  return createAsyncThunk(type, async (arg, { dispatch, rejectWithValue }) => {
    try {
      const detail = await call(arg);
      planActions(detail).forEach((a) => dispatch(a));
      return detail.id;
    } catch (error) {
      return rejectWithValue(error?.message || 'The server did not save the change.');
    }
  });
}

export const createPlan = planWrite('cpPlans/create', cp.createPlan);
export const updatePlan = planWrite('cpPlans/update', cp.updatePlan);
export const submitPlan = planWrite('cpPlans/submit', ({ id, overrides }) => cp.planAction({ id, action: 'submit', body: { overrides } }));
export const withdrawPlan = planWrite('cpPlans/withdraw', ({ id }) => cp.planAction({ id, action: 'withdraw' }));
export const approvePlan = planWrite('cpPlans/approve', ({ id, activities, comment }) =>
  cp.planAction({ id, action: 'approve', body: activities ? { activities, comment } : { comment } }),
);
export const requestPlanChanges = planWrite('cpPlans/requestChanges', ({ id, message }) => cp.planAction({ id, action: 'request-changes', body: { message } }));
export const acceptPlan = planWrite('cpPlans/accept', ({ id }) => cp.planAction({ id, action: 'accept' }));
export const requestPlanRevision = planWrite('cpPlans/requestRevision', ({ id, message, activityIds }) =>
  cp.planAction({ id, action: 'request-revision', body: { message, activityIds } }),
);
export const cancelPlan = planWrite('cpPlans/cancel', ({ id, reason }) => cp.planAction({ id, action: 'cancel', body: { reason } }));
export const requestPlanCancellation = planWrite('cpPlans/requestCancellation', ({ id, reason }) =>
  cp.planAction({ id, action: 'request-cancellation', body: { reason } }),
);
export const approvePlanCancellation = planWrite('cpPlans/approveCancellation', ({ id }) =>
  cp.planAction({ id, action: 'approve-cancellation' }),
);
export const declinePlanCancellation = planWrite('cpPlans/declineCancellation', ({ id, reason }) =>
  cp.planAction({ id, action: 'decline-cancellation', body: { reason } }),
);
export const declinePlanModification = planWrite('cpPlans/declineModification', ({ id, reason }) =>
  cp.planAction({ id, action: 'decline-modification', body: { reason } }),
);
export const completePlan = planWrite('cpPlans/complete', ({ id, ...body }) => cp.planAction({ id, action: 'complete', body }));
export const deletePlan = createWriteThunk('cpPlans/delete', cp.deletePlan, (res) => [plansRepo.actions.delete(res.id)]);
export const saveProgress = createWriteThunk('cpProgress/save', cp.progress, (row) => [progressRepo.actions.create(row)]);

// ---------- open-plan loading state ----------

const planUiInitial = { requestId: null, status: 'idle', error: null };
const planUi = createSlice({
  name: 'cpPlanUi',
  initialState: planUiInitial,
  reducers: {},
  extraReducers(builder) {
    cropPlanningLifecycle.addClearCases(builder, planUiInitial);
    builder
      .addCase(fetchPlanDetail.pending, (state, { meta }) => {
        state.requestId = meta.requestId;
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchPlanDetail.fulfilled, (state, { meta }) => {
        if (state.requestId === meta.requestId) state.status = 'ready';
      })
      .addCase(fetchPlanDetail.rejected, (state, { meta, payload }) => {
        if (state.requestId === meta.requestId) {
          state.status = 'error';
          state.error = payload;
        }
      });
  },
});

// ---------- the Add Crop wizard ----------

const emptyForm = { cropId: '', plotId: '', area: '', budget: '', sowingDate: '', season: '', variety: '', planId: '' };
const call = () => ({ status: 'idle', data: null, error: null, requestId: null });
const wizardInitial = { planId: null, form: emptyForm, overrides: {}, assessment: call(), recommendations: call(), preview: call() };

function guardedCall(type, key, fn) {
  return createAsyncThunk(type, async (arg, { getState, requestId, rejectWithValue }) => {
    try {
      const data = await fn(arg);
      return root(getState()).wizard[key].requestId === requestId ? data : undefined;
    } catch (error) {
      return rejectWithValue(error?.message || 'Could not check the plan.');
    }
  });
}

/** Numbers as numbers, blanks left out. */
export function wizardPayload(form) {
  const out = { cropId: form.cropId };
  if (form.plotId) out.plotId = Number(form.plotId);
  if (form.area !== '') out.area = Number(form.area);
  if (form.budget !== '') out.budget = Number(form.budget);
  if (form.sowingDate) out.sowingDate = form.sowingDate;
  if (form.season) out.season = form.season;
  if (form.variety) out.variety = form.variety;
  // Editing: the plan's own area must not count against its new area.
  if (form.planId) out.planId = Number(form.planId);
  return out;
}

export const runAssessment = guardedCall('cpWizard/assess', 'assessment', (form) => cp.assess(wizardPayload(form)));
export const runRecommendations = guardedCall('cpWizard/recommend', 'recommendations', (form) =>
  cp.recommend({ plotId: form.plotId ? Number(form.plotId) : undefined, sowingDate: form.sowingDate || undefined, area: form.area || undefined, budget: form.budget || undefined }),
);
export const runPreview = guardedCall('cpWizard/preview', 'preview', (form) => cp.preview(wizardPayload(form)));

const wizard = createSlice({
  name: 'cpWizard',
  initialState: wizardInitial,
  reducers: {
    startWizard(state, { payload }) {
      const planId = payload?.planId ?? null;
      return {
        ...wizardInitial,
        planId,
        // The plan's own area must not count against itself in the land check.
        form: { ...emptyForm, planId: planId ?? '', ...(payload?.form || {}) },
        overrides: payload?.overrides || {},
      };
    },
    setField(state, { payload: { name, value } }) {
      state.form[name] = value;
      // A new crop or place means the season list changes.
      if (name === 'cropId' || name === 'plotId') state.form.season = '';
      state.preview = call();
    },
    setOverride(state, { payload: { code, reason } }) {
      state.overrides[code] = reason;
    },
  },
  extraReducers(builder) {
    cropPlanningLifecycle.addClearCases(builder, wizardInitial);
    for (const [thunk, key] of [[runAssessment, 'assessment'], [runRecommendations, 'recommendations'], [runPreview, 'preview']]) {
      builder
        .addCase(thunk.pending, (state, { meta }) => {
          state[key].requestId = meta.requestId;
          state[key].status = 'loading';
          state[key].error = null;
        })
        .addCase(thunk.fulfilled, (state, { meta, payload }) => {
          if (state[key].requestId !== meta.requestId) return;
          state[key].status = 'ready';
          state[key].data = payload;
          // A locked (single) season is chosen for the farmer.
          if (key === 'assessment' && payload?.seasons?.locked && !state.form.season) state.form.season = payload.seasons.options[0].season;
        })
        .addCase(thunk.rejected, (state, { meta, payload }) => {
          if (state[key].requestId !== meta.requestId) return;
          state[key].status = 'error';
          state[key].error = payload;
        });
    }
  },
});

// ---------- supervisor report ----------

export const fetchFarmerReport = createAsyncThunk('cpReport/fetch', async (farmerId, { getState, requestId, rejectWithValue }) => {
  try {
    const data = await cp.farmerReport(farmerId);
    return root(getState()).report.requestId === requestId ? data : undefined;
  } catch (error) {
    return rejectWithValue(error?.message || 'Could not load the report.');
  }
});

const reportInitial = { farmerId: '', data: null, status: 'idle', error: null, requestId: null };
const report = createSlice({
  name: 'cpReport',
  initialState: reportInitial,
  reducers: {
    selectFarmer(state, { payload }) {
      state.farmerId = payload;
      state.data = null;
      state.status = 'idle';
    },
  },
  extraReducers(builder) {
    cropPlanningLifecycle.addClearCases(builder, reportInitial, ['report']);
    builder
      .addCase(fetchFarmerReport.pending, (state, { meta }) => {
        state.requestId = meta.requestId;
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchFarmerReport.fulfilled, (state, { meta, payload }) => {
        if (state.requestId !== meta.requestId) return;
        state.status = 'ready';
        state.data = payload;
      })
      .addCase(fetchFarmerReport.rejected, (state, { meta, payload }) => {
        if (state.requestId !== meta.requestId) return;
        state.status = 'error';
        state.error = payload;
      });
  },
});

// ---------- page UI state (step, dialogs, messages, the timeline being edited) ----------

const farmerCropFormInitial = {
  open: false,
  editingCropId: null,
  fields: {
    name: '',
    area: '',
    sowingDate: '',
    harvestDate: '',
    season: 'Rabi',
    status: 'growing',
    soilType: '',
    irrigationType: '',
  },
  error: null,
};

const farmerCropPageInitial = {
  cropForm: farmerCropFormInitial,
  detailsCropId: null,
  planDialog: null,
  planActionError: null,
  planActionBusy: false,
  confirmation: null,
  confirmationError: null,
  confirmationBusy: false,
};

const farmerTimelinePageInitial = {
  selectedCropId: null,
  selectionCleared: false,
};

const supervisorTimelinesPageInitial = {
  editorOpen: false,
  editingCropId: null,
  eventRows: [],
  nextEventNum: 1,
  viewModal: { open: false, cropId: null, cropName: 'Timeline Preview' },
};

const uiInitial = {
  step: 0,
  search: '',
  pickerOpen: false,
  pickerIndex: 0,
  calendarMonth: null,
  busy: false,
  error: null,
  notice: null,
  dialog: null,
  selectedVersionId: null,
  selectedActivities: [],
  draftActivities: null,
  showForm: null,
  farmerCropPage: farmerCropPageInitial,
  farmerTimelinePage: farmerTimelinePageInitial,
  supervisorTimelinesPage: supervisorTimelinesPageInitial,
};
const ui = createSlice({
  name: 'cpUi',
  initialState: uiInitial,
  reducers: {
    setUi(state, { payload }) {
      Object.assign(state, payload);
    },
    toggleActivity(state, { payload }) {
      state.selectedActivities = state.selectedActivities.includes(payload)
        ? state.selectedActivities.filter((id) => id !== payload)
        : [...state.selectedActivities, payload];
    },
    openFarmerCropForm(state, { payload }) {
      state.farmerCropPage.cropForm = {
        open: true,
        editingCropId: payload?.editingCropId ?? null,
        fields: { ...farmerCropFormInitial.fields, ...(payload?.fields || {}) },
        error: null,
      };
    },
    setFarmerCropField(state, { payload: { name, value } }) {
      state.farmerCropPage.cropForm.fields[name] = value;
    },
    setFarmerCropFormError(state, { payload }) {
      state.farmerCropPage.cropForm.error = payload;
    },
    closeFarmerCropForm(state) {
      state.farmerCropPage.cropForm = {
        ...farmerCropFormInitial,
        fields: { ...farmerCropFormInitial.fields },
      };
    },
    openFarmerCropDetails(state, { payload }) {
      state.farmerCropPage.detailsCropId = payload;
    },
    closeFarmerCropDetails(state) {
      state.farmerCropPage.detailsCropId = null;
    },
    openFarmerPlanDialog(state, { payload }) {
      state.farmerCropPage.planDialog = { ...payload, message: '' };
      state.farmerCropPage.planActionError = null;
    },
    setFarmerPlanDialogMessage(state, { payload }) {
      if (state.farmerCropPage.planDialog) state.farmerCropPage.planDialog.message = payload;
    },
    closeFarmerPlanDialog(state) {
      state.farmerCropPage.planDialog = null;
      state.farmerCropPage.planActionError = null;
      state.farmerCropPage.planActionBusy = false;
    },
    setFarmerPlanActionError(state, { payload }) {
      state.farmerCropPage.planActionError = payload;
    },
    setFarmerPlanActionBusy(state, { payload }) {
      state.farmerCropPage.planActionBusy = payload;
    },
    openFarmerConfirmation(state, { payload }) {
      state.farmerCropPage.confirmation = payload;
      state.farmerCropPage.confirmationError = null;
      state.farmerCropPage.planActionError = null;
    },
    closeFarmerConfirmation(state) {
      state.farmerCropPage.confirmation = null;
      state.farmerCropPage.confirmationError = null;
      state.farmerCropPage.confirmationBusy = false;
    },
    setFarmerConfirmationError(state, { payload }) {
      state.farmerCropPage.confirmationError = payload;
    },
    setFarmerConfirmationBusy(state, { payload }) {
      state.farmerCropPage.confirmationBusy = payload;
    },
    selectFarmerTimelineCrop(state, { payload }) {
      state.farmerTimelinePage.selectedCropId = payload;
      state.farmerTimelinePage.selectionCleared = false;
    },
    clearFarmerTimelineCrop(state) {
      state.farmerTimelinePage.selectedCropId = null;
      state.farmerTimelinePage.selectionCleared = true;
    },
    openSupervisorTimelineEditor(state, { payload: { cropId, eventRows } }) {
      const rows = Array.isArray(eventRows) ? eventRows : [];
      state.supervisorTimelinesPage.editorOpen = true;
      state.supervisorTimelinesPage.editingCropId = cropId;
      state.supervisorTimelinesPage.eventRows = rows;
      state.supervisorTimelinesPage.nextEventNum = rows.length + 1;
    },
    closeSupervisorTimelineEditor(state) {
      state.supervisorTimelinesPage.editorOpen = false;
      state.supervisorTimelinesPage.editingCropId = null;
      state.supervisorTimelinesPage.eventRows = [];
      state.supervisorTimelinesPage.nextEventNum = 1;
    },
    addSupervisorTimelineEvent(state) {
      const id = `evt_${state.supervisorTimelinesPage.nextEventNum}`;
      state.supervisorTimelinesPage.nextEventNum += 1;
      state.supervisorTimelinesPage.eventRows.push({
        id,
        type: 'irrigation',
        title: 'New Activity',
        date: '',
        description: '',
        status: 'pending',
      });
    },
    updateSupervisorTimelineEvent(state, { payload: { index, field, value } }) {
      const row = state.supervisorTimelinesPage.eventRows[index];
      if (row) row[field] = value;
    },
    removeSupervisorTimelineEvent(state, { payload: index }) {
      state.supervisorTimelinesPage.eventRows = state.supervisorTimelinesPage.eventRows.filter((_, idx) => idx !== index);
    },
    setSupervisorTimelineEvents(state, { payload }) {
      const rows = Array.isArray(payload) ? payload : [];
      const base = state.supervisorTimelinesPage.nextEventNum;
      state.supervisorTimelinesPage.eventRows = rows.map((row, idx) => ({
        ...row,
        id: row.id || `evt_${base + idx}`,
      }));
      state.supervisorTimelinesPage.nextEventNum = base + rows.length;
    },
    openSupervisorTimelineView(state, { payload: { cropId, cropName } }) {
      state.supervisorTimelinesPage.viewModal = { open: true, cropId, cropName };
    },
    closeSupervisorTimelineView(state) {
      state.supervisorTimelinesPage.viewModal = { open: false, cropId: null, cropName: 'Timeline Preview' };
    },
    resetUi() {
      return uiInitial;
    },
  },
  extraReducers(builder) {
    cropPlanningLifecycle.addClearCases(builder, uiInitial);
  },
});

export const uiActions = ui.actions;
export const wizardActions = wizard.actions;
export const reportActions = report.actions;

export const cropPlanningReducers = {
  refCrops: refCropsRepo.reducer,
  plots: plotsRepo.reducer,
  land: land.reducer,
  soilTests: soilTestsRepo.reducer,
  plans: plansRepo.reducer,
  versions: versionsRepo.reducer,
  events: eventsRepo.reducer,
  progress: progressRepo.reducer,
  history: historyRepo.reducer,
  supervisedFarmers: supervisedFarmersRepo.reducer,
  planUi: planUi.reducer,
  wizard: wizard.reducer,
  report: report.reducer,
  ui: ui.reducer,
};

export const selectCropPlanning = root;
