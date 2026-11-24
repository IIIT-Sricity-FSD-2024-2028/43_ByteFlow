// Redux for the task board: a farmer announces a task to all their workers and
// the first worker to take it gets it. One repository slice per list, each with
// the four CRUD reducers; every backend call is a thunk; socket events dispatch
// the same reducers so every open screen stays in step.
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { createLifecycle } from '../shared/lifecycle';
import { createRepositorySlice } from '../shared/repositorySlice';
import { taskBoardApi as api } from './api';

export const taskBoardLifecycle = createLifecycle('taskBoard');
const lifecycle = { addClearCases: taskBoardLifecycle.addClearCases };
const root = (state) => state.taskBoard;
const none = async () => null;

/** Farmer: the tasks they announced (open, taken, tipped). */
export const farmerTasksRepo = createRepositorySlice({ name: 'tbFarmerTasks', select: (s) => root(s).farmerTasks, lifecycle, getOne: none });
/** Worker: tasks still open on their farmer's board. */
export const openTasksRepo = createRepositorySlice({ name: 'tbOpenTasks', select: (s) => root(s).openTasks, lifecycle, getOne: none });
/** Worker: tasks they took. */
export const myClaimsRepo = createRepositorySlice({ name: 'tbMyClaims', select: (s) => root(s).myClaims, lifecycle, getOne: none });

export const MAX_TIP = 5000;

const uiInitial = {
  workerCount: null,
  checkedInWorkers: null, // farmer: workers checked in today [{ id, name }]; null = not known (backend did not say)
  checkedIn: null, // worker: am I checked in today?
  tipDrafts: {}, // task id -> text typed in the tip box
  busy: null, // `announce:<id>` | `claim:<id>` | `tip:<id>`
  error: null,
  notice: null,
};
const ui = createSlice({
  name: 'tbUi',
  initialState: uiInitial,
  reducers: {
    setUi(state, { payload }) {
      Object.assign(state, payload);
    },
    setTipDraft(state, { payload: { id, value } }) {
      state.tipDrafts[id] = value;
    },
  },
  extraReducers(builder) {
    taskBoardLifecycle.addClearCases(builder, uiInitial);
  },
});
export const uiActions = ui.actions;

// ---------- reads ----------

/** Farmer board: announced tasks, plus how many workers an announcement reaches. */
export const fetchFarmerBoard = () => async (dispatch) => {
  let meta = null;
  await dispatch(
    farmerTasksRepo.fetchList({
      call: async () => {
        const data = await api.farmerBoard();
        meta = { workerCount: data.workerCount, checkedInWorkers: Array.isArray(data.checkedInWorkers) ? data.checkedInWorkers : null };
        return data.tasks;
      },
    }),
  );
  if (meta) dispatch(uiActions.setUi(meta));
};

/** Worker board: open tasks of their farmer, and the ones they took. */
export const fetchWorkerBoard = () => async (dispatch) => {
  let mine = [];
  let checkedIn = null;
  await dispatch(
    openTasksRepo.fetchList({
      call: async () => {
        const data = await api.workerBoard();
        mine = data.mine;
        checkedIn = data.checkedIn;
        return data.open;
      },
    }),
  );
  dispatch(myClaimsRepo.actions.read(mine));
  if (checkedIn !== null) dispatch(uiActions.setUi({ checkedIn }));
};

// ---------- writes (store changes only after the backend succeeded) ----------

const message = (error, fallback) => error?.message || fallback;

/** Announces a task the farmer already created (unassigned, pending) to all their workers. */
export const announceTask = createAsyncThunk('taskBoard/announce', async (taskId, { dispatch, rejectWithValue }) => {
  dispatch(uiActions.setUi({ busy: `announce:${taskId}`, error: null, notice: null }));
  try {
    const card = await api.announce(taskId);
    dispatch(farmerTasksRepo.actions.create(card));
    dispatch(
      uiActions.setUi({
        busy: null,
        notice: `“${card.title}” announced to ${card.announcedTo} worker${card.announcedTo === 1 ? '' : 's'}. The first to take it gets it.`,
      }),
    );
    return card;
  } catch (error) {
    dispatch(uiActions.setUi({ busy: null, error: message(error, 'Could not announce the task.') }));
    return rejectWithValue(message(error));
  }
});

export const setTaskTip = createAsyncThunk('taskBoard/tip', async ({ id, amount }, { dispatch, rejectWithValue }) => {
  dispatch(uiActions.setUi({ busy: `tip:${id}`, error: null, notice: null }));
  try {
    const card = await api.setTip({ id, amount });
    dispatch(farmerTasksRepo.actions.update(card));
    dispatch(uiActions.setTipDraft({ id, value: undefined }));
    const who = card.claimedBy ? `${card.claimedByName || 'the worker'}'s next wage` : 'the wage of whoever takes the task';
    dispatch(uiActions.setUi({ busy: null, notice: amount > 0 ? `Tip of ₹${amount.toLocaleString('en-IN')} saved. It goes into ${who}.` : 'Tip removed.' }));
    return card;
  } catch (error) {
    dispatch(uiActions.setUi({ busy: null, error: message(error, 'Could not save the tip.') }));
    return rejectWithValue(message(error));
  }
});

/** First claim wins. If someone else was faster the card is removed and the worker is told. */
export const claimTask = createAsyncThunk('taskBoard/claim', async (id, { dispatch, rejectWithValue }) => {
  dispatch(uiActions.setUi({ busy: `claim:${id}`, error: null, notice: null }));
  try {
    const card = await api.claim(id);
    dispatch(openTasksRepo.actions.delete(id));
    dispatch(myClaimsRepo.actions.create(card));
    dispatch(uiActions.setUi({ busy: null, notice: `“${card.title}” is yours.` }));
    return card;
  } catch (error) {
    if (error?.status === 409 || error?.status === 404) dispatch(openTasksRepo.actions.delete(id));
    dispatch(uiActions.setUi({ busy: null, error: message(error, 'Could not take the task.') }));
    return rejectWithValue(message(error));
  }
});

// ---------- live updates (socket events -> CRUD reducers) ----------

export const liveEvents = {
  /** Worker: a new task was announced. */
  'task-board:announced': (card) => openTasksRepo.actions.create(card),
  /** Worker: a task was taken (by anyone); farmer: full card with who took it. */
  'task-board:claimed': (card) => (dispatch, getState) => {
    dispatch(openTasksRepo.actions.delete(card.id));
    if (card.title && root(getState()).farmerTasks.items.some((t) => t.id === card.id)) {
      dispatch(farmerTasksRepo.actions.update(card));
    }
  },
  /** Both: a tip changed (also on a task that is still open). */
  'task-board:tip': (card) => (dispatch) => {
    dispatch(farmerTasksRepo.actions.update(card));
    dispatch(openTasksRepo.actions.update(card));
    dispatch(myClaimsRepo.actions.update(card));
  },
};

export const taskBoardReducers = {
  farmerTasks: farmerTasksRepo.reducer,
  openTasks: openTasksRepo.reducer,
  myClaims: myClaimsRepo.reducer,
  ui: ui.reducer,
};

export const selectTaskBoard = (state) => root(state);
