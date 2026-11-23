// What is on screen: filters, open form and its drafts, toast. Never passwords.
import { createSlice } from '@reduxjs/toolkit';
import { dashboardCleared, modalClosed, sectionCleared, sessionEnded } from '../lifecycle';

const emptyForm = { id: '', firstName: '', lastName: '', name: '', email: '', phone: '', role: '', status: 'active' };
const initialFilters = {
  accounts: { search: '', role: '', status: '' },
  users: { search: '', role: '', status: '' },
  audit: { search: '', appliedSearch: '', action: '', result: '' },
  permissions: { module: '', role: '' },
};

const initialState = {
  filters: initialFilters,
  modal: null, // { type, record }
  form: emptyForm,
  formError: '',
  saving: false,
  toast: null,
  paymentsOpen: false, // the Farmer Payments card on the dashboard
  confirmLogout: false,
};

const uiSlice = createSlice({
  name: 'superUi',
  initialState,
  reducers: {
    setFilter(state, { payload: { page, name, value } }) {
      state.filters[page][name] = value;
    },
    resetFilters(state, { payload: page }) {
      state.filters[page] = initialFilters[page];
    },
    openModal(state, { payload: { type, record = null, form = {} } }) {
      state.modal = { type, record };
      state.form = { ...emptyForm, ...form };
      state.formError = '';
    },
    setFormField(state, { payload: { name, value } }) {
      state.form[name] = value;
    },
    setFormError(state, { payload }) {
      state.formError = payload;
    },
    setSaving(state, { payload }) {
      state.saving = payload;
    },
    showToast(state, { payload }) {
      state.toast = payload;
    },
    hideToast(state) {
      state.toast = null;
    },
    togglePayments(state) {
      state.paymentsOpen = !state.paymentsOpen;
    },
    setConfirmLogout(state, { payload }) {
      state.confirmLogout = payload;
    },
  },
  extraReducers(builder) {
    builder
      .addCase(dashboardCleared, () => initialState)
      .addCase(sessionEnded, () => initialState)
      .addCase(sectionCleared, (state, { payload }) => {
        if (initialFilters[payload]) state.filters[payload] = initialFilters[payload];
        state.modal = null;
        state.form = emptyForm;
        state.formError = '';
        state.confirmLogout = false;
        if (payload === 'dashboard') state.paymentsOpen = false;
      })
      .addCase(modalClosed, (state) => {
        state.modal = null;
        state.form = emptyForm;
        state.formError = '';
        state.saving = false;
      });
  },
});

export const {
  setFilter,
  resetFilters,
  openModal,
  setFormField,
  setFormError,
  setSaving,
  showToast,
  hideToast,
  togglePayments,
  setConfirmLogout,
} = uiSlice.actions;
export default uiSlice.reducer;
