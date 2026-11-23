// Repository: Permission (one row per role, module and action).
// The page shows one access level per role and module; changes wait until "Save All Changes".
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { permissionApi } from '../api';
import { addClearCases } from '../lifecycle';

export const ACCESS_LEVELS = ['none', 'view', 'create', 'edit', 'delete', 'full'];
export const ALL_MODULES = [
  'user_management', 'task_management', 'crop_management', 'issue_management', 'inspection_management',
  'finance_management', 'payment_management', 'resource_management', 'attendance_management',
  'leave_management', 'wage_management', 'supervision_management', 'message_management',
  'reports_analytics', 'agribazaar', 'onboarding', 'verification', 'plans', 'audit_logs', 'system_settings',
];
// The Super Admin always has full access and is not listed; the API rejects changes to it.
export const ROLES = ['OperationsAdmin', 'TechnicalAdmin', 'SupervisorVerificationAdmin', 'Supervisor', 'Farmer', 'Worker'];
const ALL_ACTIONS = ['view', 'edit', 'create', 'delete', 'export', 'configure', 'reset', 'filter', 'approve', 'reject', 'assign', 'manage'];

function extractAccessLevel(actions) {
  if (!actions || typeof actions !== 'object') return 'none';
  const has = {};
  Object.keys(actions).forEach((a) => {
    const v = actions[a];
    if (v && (v.enabled === true || v === true)) has[a.toLowerCase()] = true;
  });
  if (has.delete) return 'delete';
  if (has.edit) return 'edit';
  if (has.create) return 'create';
  if (has.view) return 'view';
  return 'none';
}

function levelToActions(level) {
  const enabled = {
    none: [],
    view: ['view'],
    create: ['view', 'create'],
    edit: ['view', 'edit'],
    delete: ['view', 'edit', 'delete'],
    full: ALL_ACTIONS,
  }[level] || [];
  return ALL_ACTIONS.map((action) => ({ action, enabled: enabled.includes(action) }));
}

export const fetchPermissions = createAsyncThunk('superPermissions/fetch', async (_, { dispatch, getState, requestId, rejectWithValue }) => {
  try {
    const server = (await permissionApi.matrix()) || {};
    const matrix = {};
    ROLES.forEach((role) => {
      matrix[role] = {};
      ALL_MODULES.forEach((mod) => {
        matrix[role][mod] = extractAccessLevel(server?.[role]?.[mod]);
      });
    });
    if (getState().superAdmin.permissions.readId === requestId) dispatch(readPermissions(matrix));
    return undefined;
  } catch (error) {
    return rejectWithValue(error.message || 'Could not load permissions');
  }
});

/** Sends every pending change; the ones that fail stay pending so they can be retried. */
export const savePermissions = createAsyncThunk('superPermissions/save', async (_, { dispatch, getState }) => {
  const failed = [];
  for (const change of getState().superAdmin.permissions.pending) {
    try {
      await permissionApi.saveRole({
        role: change.role,
        permissions: levelToActions(change.level).map((p) => ({ module: change.module, ...p })),
      });
      dispatch(updatePermission(change)); // saved: becomes the stored level
    } catch {
      failed.push(change);
    }
  }
  dispatch(keepPending(failed));
  return { failed: failed.length };
});

const initialState = { matrix: {}, saved: {}, pending: [], status: 'idle', error: null, readId: null, saving: false };

const permissionsSlice = createSlice({
  name: 'superPermissions',
  initialState,
  reducers: {
    // C and D: a permission row is never added or removed from this page, only switched on or off.
    createPermission(state, { payload: { role, module, level } }) {
      state.saved[role] = { ...state.saved[role], [module]: level };
    },
    readPermissions(state, { payload }) {
      state.matrix = payload;
      state.saved = payload;
      state.pending = [];
    },
    updatePermission(state, { payload: { role, module, level } }) {
      state.saved[role][module] = level;
    },
    deletePermission(state, { payload: { role, module } }) {
      state.saved[role][module] = 'none';
    },

    /** Click on a cell: next access level, remembered as a pending change. */
    cyclePermission(state, { payload: { role, module } }) {
      const current = state.matrix[role]?.[module] || 'none';
      const level = ACCESS_LEVELS[(ACCESS_LEVELS.indexOf(current) + 1) % ACCESS_LEVELS.length];
      state.matrix[role][module] = level;
      const key = `${role}|${module}`;
      const existing = state.pending.find((c) => c.key === key);
      if (existing) existing.level = level;
      else state.pending.push({ key, role, module, level });
    },
    keepPending(state, { payload }) {
      state.pending = payload;
    },
  },
  extraReducers(builder) {
    addClearCases(builder, initialState, ['permissions']);
    builder
      .addCase(fetchPermissions.pending, (state, { meta }) => {
        state.readId = meta.requestId;
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchPermissions.fulfilled, (state, { meta }) => {
        if (state.readId === meta.requestId) state.status = 'ready';
      })
      .addCase(fetchPermissions.rejected, (state, { meta, payload }) => {
        if (state.readId !== meta.requestId) return;
        state.status = 'error';
        state.error = payload;
      })
      .addCase(savePermissions.pending, (state) => {
        state.saving = true;
      })
      .addCase(savePermissions.fulfilled, (state) => {
        state.saving = false;
      })
      .addCase(savePermissions.rejected, (state) => {
        state.saving = false;
      });
  },
});

export const {
  createPermission,
  readPermissions,
  updatePermission,
  deletePermission,
  cyclePermission,
  keepPending,
} = permissionsSlice.actions;
export default permissionsSlice.reducer;
