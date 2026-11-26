// Task-board views keep list indexes and presentation state; task records live in the shared tasks repository.
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { createLifecycle } from '../shared/lifecycle';
import { tasksSlice } from '../farmerDashboard/farmerDashboardSlices';
import { taskBoardApi as api } from './api';

export const taskBoardLifecycle = createLifecycle('taskBoard');
export const MAX_TIP = 5000;

const initialState = {
  farmerTasks: { ids: [], status: 'idle', error: null },
  openTasks: { ids: [], status: 'idle', error: null },
  myClaims: { ids: [] },
  ui: {
    workerCount: null,
    checkedInWorkers: null,
    checkedIn: null,
    tipDrafts: {},
    busy: null,
    error: null,
    notice: null,
  },
};

export const fetchFarmerBoard = createAsyncThunk(
  'taskBoard/readFarmerBoard',
  async (_, { dispatch, rejectWithValue }) => {
    try {
      const data = await api.farmerBoard();
      if (!Array.isArray(data?.tasks)) {
        return rejectWithValue('The task board response did not contain a task list.');
      }
      dispatch(tasksSlice.actions.mergeItems(data.tasks));
      return {
        ids: data.tasks.map((task) => task.id),
        workerCount: data.workerCount,
        checkedInWorkers: Array.isArray(data.checkedInWorkers) ? data.checkedInWorkers : null,
      };
    } catch (error) {
      return rejectWithValue(error?.message || 'Could not load the task board.');
    }
  },
);

export const fetchWorkerBoard = createAsyncThunk(
  'taskBoard/readWorkerBoard',
  async (_, { dispatch, rejectWithValue }) => {
    try {
      const data = await api.workerBoard();
      if (!Array.isArray(data?.open) || !Array.isArray(data?.mine)) {
        return rejectWithValue('The worker task board response was invalid.');
      }
      dispatch(tasksSlice.actions.mergeItems([...data.open, ...data.mine]));
      return {
        openIds: data.open.map((task) => task.id),
        claimIds: data.mine.map((task) => task.id),
        checkedIn: data.checkedIn,
      };
    } catch (error) {
      return rejectWithValue(error?.message || 'Could not load the worker task board.');
    }
  },
);

const boardSlice = createSlice({
  name: 'taskBoard',
  initialState,
  reducers: {
    setUi(state, { payload }) {
      Object.assign(state.ui, payload);
    },
    setTipDraft(state, { payload: { id, value } }) {
      if (value === undefined) delete state.ui.tipDrafts[id];
      else state.ui.tipDrafts[id] = value;
    },
    setListIds(state, { payload: { list, ids } }) {
      state[list].ids = ids;
    },
    addListId(state, { payload: { list, id } }) {
      if (!state[list].ids.some((item) => String(item) === String(id))) state[list].ids.unshift(id);
    },
    removeListId(state, { payload: { list, id } }) {
      state[list].ids = state[list].ids.filter((item) => String(item) !== String(id));
    },
  },
  extraReducers(builder) {
    taskBoardLifecycle.addClearCases(builder, initialState);
    builder
      .addCase(fetchFarmerBoard.pending, (state) => {
        state.farmerTasks.status = 'loading';
        state.farmerTasks.error = null;
      })
      .addCase(fetchFarmerBoard.fulfilled, (state, { payload }) => {
        state.farmerTasks.ids = payload.ids;
        state.farmerTasks.status = 'ready';
        state.ui.workerCount = payload.workerCount;
        state.ui.checkedInWorkers = payload.checkedInWorkers;
      })
      .addCase(fetchFarmerBoard.rejected, (state, { payload, error }) => {
        state.farmerTasks.status = 'error';
        state.farmerTasks.error = payload || error.message;
      })
      .addCase(fetchWorkerBoard.pending, (state) => {
        state.openTasks.status = 'loading';
        state.openTasks.error = null;
      })
      .addCase(fetchWorkerBoard.fulfilled, (state, { payload }) => {
        state.openTasks.ids = payload.openIds;
        state.myClaims.ids = payload.claimIds;
        state.openTasks.status = 'ready';
        state.ui.checkedIn = payload.checkedIn;
      })
      .addCase(fetchWorkerBoard.rejected, (state, { payload, error }) => {
        state.openTasks.status = 'error';
        state.openTasks.error = payload || error.message;
      });
  },
});

export const uiActions = boardSlice.actions;
export const taskBoardReducer = boardSlice.reducer;

const message = (error, fallback) => error?.message || fallback;

export const announceTask = createAsyncThunk(
  'taskBoard/announce',
  async (taskId, { dispatch, rejectWithValue }) => {
    dispatch(uiActions.setUi({ busy: `announce:${taskId}`, error: null, notice: null }));
    try {
      const card = await api.announce(taskId);
      dispatch(tasksSlice.actions.update(card));
      dispatch(uiActions.addListId({ list: 'farmerTasks', id: card.id }));
      dispatch(uiActions.setUi({
        busy: null,
        notice: `“${card.title}” announced to ${card.announcedTo} worker${card.announcedTo === 1 ? '' : 's'}. The first to take it gets it.`,
      }));
      return card;
    } catch (error) {
      const errorText = message(error, 'Could not announce the task.');
      dispatch(uiActions.setUi({ busy: null, error: errorText }));
      return rejectWithValue(errorText);
    }
  },
);

export const setTaskTip = createAsyncThunk(
  'taskBoard/tip',
  async ({ id, amount }, { dispatch, rejectWithValue }) => {
    dispatch(uiActions.setUi({ busy: `tip:${id}`, error: null, notice: null }));
    try {
      const card = await api.setTip({ id, amount });
      dispatch(tasksSlice.actions.update(card));
      dispatch(uiActions.setTipDraft({ id, value: undefined }));
      const who = card.claimedBy ? `${card.claimedByName || 'the worker'}'s next wage` : 'the wage of whoever takes the task';
      dispatch(uiActions.setUi({
        busy: null,
        notice: amount > 0
          ? `Tip of ₹${amount.toLocaleString('en-IN')} saved. It goes into ${who}.`
          : 'Tip removed.',
      }));
      return card;
    } catch (error) {
      const errorText = message(error, 'Could not save the tip.');
      dispatch(uiActions.setUi({ busy: null, error: errorText }));
      return rejectWithValue(errorText);
    }
  },
);

export const claimTask = createAsyncThunk(
  'taskBoard/claim',
  async (id, { dispatch, rejectWithValue }) => {
    dispatch(uiActions.setUi({ busy: `claim:${id}`, error: null, notice: null }));
    try {
      const card = await api.claim(id);
      dispatch(tasksSlice.actions.update(card));
      dispatch(uiActions.removeListId({ list: 'openTasks', id }));
      dispatch(uiActions.addListId({ list: 'myClaims', id }));
      dispatch(uiActions.setUi({ busy: null, notice: `“${card.title}” is yours.` }));
      return card;
    } catch (error) {
      if (error?.status === 409 || error?.status === 404) {
        dispatch(uiActions.removeListId({ list: 'openTasks', id }));
      }
      const errorText = message(error, 'Could not take the task.');
      dispatch(uiActions.setUi({ busy: null, error: errorText }));
      return rejectWithValue(errorText);
    }
  },
);

export const liveEvents = {
  'task-board:announced': (card) => (dispatch) => {
    dispatch(tasksSlice.actions.mergeItems([card]));
    dispatch(uiActions.addListId({ list: 'openTasks', id: card.id }));
  },
  'task-board:claimed': (card) => (dispatch, getState) => {
    dispatch(tasksSlice.actions.mergeItems([card]));
    dispatch(uiActions.removeListId({ list: 'openTasks', id: card.id }));
    if (getState().taskBoard.farmerTasks.ids.some((id) => String(id) === String(card.id))) {
      dispatch(uiActions.addListId({ list: 'farmerTasks', id: card.id }));
    }
  },
  'task-board:tip': (card) => (dispatch) => {
    dispatch(tasksSlice.actions.mergeItems([card]));
  },
};

function selectTasks(state, list) {
  const taskMap = new Map(state.tasks.items.map((task) => [String(task.id), task]));
  const { ids, ...metadata } = state.taskBoard[list];
  return {
    ...metadata,
    items: ids.map((id) => taskMap.get(String(id))).filter(Boolean),
  };
}

export const selectTaskBoard = (state) => ({
  farmerTasks: selectTasks(state, 'farmerTasks'),
  openTasks: selectTasks(state, 'openTasks'),
  myClaims: selectTasks(state, 'myClaims'),
  ui: state.taskBoard.ui,
});
