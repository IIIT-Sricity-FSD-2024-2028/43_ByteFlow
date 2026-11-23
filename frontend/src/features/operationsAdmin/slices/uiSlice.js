// What is on screen: section, filters, open form, form drafts, toast. Not database records.
import { createSlice, isAnyOf } from '@reduxjs/toolkit';
import { dashboardCleared, modalClosed, sectionCleared, sessionEnded } from '../lifecycle';
import { readSystemErrors } from './systemErrorsSlice';
import * as errorThunks from './systemErrorsSlice';
import * as incidentThunks from './incidentsSlice';
import * as alertThunks from './alertsSlice';

export const SECTIONS = ['overview', 'incidents', 'errors', 'alerts', 'system-health'];

const initialFilters = {
  incidents: { search: '', severity: '', status: '', category: '', page: 1 },
  errors: { search: '', severity: '', status: '', module: '' },
  alerts: { search: '', severity: '', status: '', source: '' },
};
const emptyForm = {
  assignedTo: '', note: '', resolutionNotes: '', status: '',
  title: '', description: '', category: 'SERVICE', severity: 'MEDIUM', module: '',
};

const initialState = {
  isOpen: false,
  section: 'overview',
  filters: initialFilters,
  errorModules: [],
  modal: null, // { type, id }
  form: emptyForm,
  saving: false,
  formError: '',
  toast: null, // { message, type }
};

const writeThunks = [
  errorThunks.setSystemErrorStatus, errorThunks.assignSystemError, errorThunks.resolveSystemError, errorThunks.addSystemErrorNote,
  incidentThunks.submitNewIncident, incidentThunks.setIncidentStatus, incidentThunks.assignIncident,
  incidentThunks.resolveIncident, incidentThunks.addIncidentNote, alertThunks.setAlertStatus,
];

const uiSlice = createSlice({
  name: 'operationsUi',
  initialState,
  reducers: {
    dashboardOpened(state, { payload }) {
      state.isOpen = true;
      if (SECTIONS.includes(payload)) state.section = payload;
    },
    setSection(state, { payload }) {
      if (SECTIONS.includes(payload)) state.section = payload;
    },
    setFilter(state, { payload: { section, name, value } }) {
      state.filters[section][name] = value;
      // Any incident filter change starts again from page 1.
      if (section === 'incidents' && name !== 'page') state.filters.incidents.page = 1;
    },
    openModal(state, { payload }) {
      state.modal = payload;
      state.form = { ...emptyForm, ...(payload.form || {}) };
      state.formError = '';
    },
    setFormField(state, { payload: { name, value } }) {
      state.form[name] = value;
    },
    setFormError(state, { payload }) {
      state.formError = payload;
    },
    showToast(state, { payload }) {
      state.toast = payload;
    },
    hideToast(state) {
      state.toast = null;
    },
  },
  extraReducers(builder) {
    builder
      .addCase(dashboardCleared, () => initialState)
      .addCase(sessionEnded, () => initialState)
      .addCase(sectionCleared, (state, { payload }) => {
        if (initialFilters[payload]) state.filters[payload] = initialFilters[payload];
        if (payload === 'errors') state.errorModules = [];
      })
      .addCase(modalClosed, (state) => {
        state.modal = null;
        state.form = emptyForm;
        state.formError = '';
      })
      // Keep every module seen, so the dropdown does not shrink to the selected one.
      .addCase(readSystemErrors, (state, { payload }) => {
        const seen = payload.map((e) => e.module).filter(Boolean);
        state.errorModules = Array.from(new Set([...state.errorModules, ...seen])).sort();
      })
      .addMatcher(isAnyOf(...writeThunks.map((t) => t.pending)), (state) => {
        state.saving = true;
        state.formError = '';
      })
      .addMatcher(isAnyOf(...writeThunks.map((t) => t.fulfilled)), (state) => {
        state.saving = false;
      })
      .addMatcher(isAnyOf(...writeThunks.map((t) => t.rejected)), (state, { payload }) => {
        state.saving = false;
        state.formError = payload || 'The server did not save the change.';
      });
  },
});

export const {
  dashboardOpened,
  setSection,
  setFilter,
  openModal,
  setFormField,
  setFormError,
  showToast,
  hideToast,
} = uiSlice.actions;
export default uiSlice.reducer;
