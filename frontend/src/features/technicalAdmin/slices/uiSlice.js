// What is on screen: section and the error detail panel. Not database records.
import { createSlice } from '@reduxjs/toolkit';
import { dashboardCleared, errorClosed, sessionEnded } from '../lifecycle';
import { addErrorNote, setErrorStatus } from './errorsSlice';

export const SECTIONS = ['dashboard', 'health', 'errors', 'security', 'api', 'config'];

const initialState = { isOpen: false, section: 'dashboard', noteDraft: '', saving: false, saveError: '' };

const uiSlice = createSlice({
  name: 'technicalUi',
  initialState,
  reducers: {
    dashboardOpened(state, { payload }) {
      state.isOpen = true;
      if (SECTIONS.includes(payload)) state.section = payload;
    },
    setSection(state, { payload }) {
      if (SECTIONS.includes(payload)) state.section = payload;
    },
    setNoteDraft(state, { payload }) {
      state.noteDraft = payload;
    },
  },
  extraReducers(builder) {
    const started = (state) => {
      state.saving = true;
      state.saveError = '';
    };
    const failed = (state, { payload }) => {
      state.saving = false;
      state.saveError = payload || 'The server did not save the change.';
    };
    builder
      .addCase(dashboardCleared, () => initialState)
      .addCase(sessionEnded, () => initialState)
      .addCase(errorClosed, (state) => {
        Object.assign(state, { noteDraft: '', saving: false, saveError: '' });
      })
      .addCase(setErrorStatus.pending, started)
      .addCase(setErrorStatus.rejected, failed)
      .addCase(setErrorStatus.fulfilled, (state) => {
        state.saving = false;
      })
      .addCase(addErrorNote.pending, started)
      .addCase(addErrorNote.rejected, failed)
      .addCase(addErrorNote.fulfilled, (state) => {
        state.saving = false;
        state.noteDraft = '';
      });
  },
});

export const { dashboardOpened, setSection, setNoteDraft } = uiSlice.actions;
export default uiSlice.reducer;
