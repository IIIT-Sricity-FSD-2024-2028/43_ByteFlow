import { createAsyncThunk, createSelector, createSlice } from '@reduxjs/toolkit';
import {
  acknowledgeWeatherWarning as acknowledgeWeatherWarningRequest,
  fetchFarmWeather,
  getFarmDetails,
  getMyWeatherWarnings,
  getSupervisedFarms,
  sendWeatherWarning,
} from './api';
import { LEVELS } from './constants';

const errorMessage = (error, fallback) => error?.message || fallback;

export const fetchSupervisedFarms = createAsyncThunk(
  'farmWeather/readSupervisedFarms',
  async (_, { rejectWithValue }) => {
    try {
      return await getSupervisedFarms();
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Could not load supervised farms.'));
    }
  },
  { condition: (_, { getState }) => getState().farmWeather.supervisedFarmsStatus !== 'loading' },
);

export const fetchFarmDetails = createAsyncThunk(
  'farmWeather/readFarmDetails',
  async (farmerId, { rejectWithValue }) => {
    try {
      return { farmerId, details: await getFarmDetails(farmerId) };
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Could not load farm details.'));
    }
  },
);

export const createWeatherWarning = createAsyncThunk(
  'farmWeather/createWeatherWarning',
  async ({ farmerId, warning }, { rejectWithValue }) => {
    try {
      return await sendWeatherWarning(farmerId, warning);
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'The warning was not sent.'));
    }
  },
);

export const fetchMyWeatherWarnings = createAsyncThunk(
  'farmWeather/readMyWeatherWarnings',
  async (_, { rejectWithValue }) => {
    try {
      return await getMyWeatherWarnings();
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Could not load weather warnings.'));
    }
  },
  { condition: (_, { getState }) => getState().farmWeather.myWarningsStatus !== 'loading' },
);

export const updateWeatherWarning = createAsyncThunk(
  'farmWeather/updateWeatherWarning',
  async (id, { rejectWithValue }) => {
    try {
      return await acknowledgeWeatherWarningRequest(id);
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Could not confirm this warning.'));
    }
  },
);

export const fetchLocalWeatherForecast = createAsyncThunk(
  'farmWeather/readLocalForecast',
  async ({ location }, { rejectWithValue, signal }) => {
    try {
      return await fetchFarmWeather(location, signal);
    } catch (error) {
      if (error?.name === 'AbortError') throw error;
      return rejectWithValue(errorMessage(error, 'Could not load local weather advisories.'));
    }
  },
);

const initialState = {
  supervisedFarms: null,
  supervisedFarmsStatus: 'idle',
  supervisedFarmsError: null,
  farmDetailsById: {},
  farmDetailsStatusById: {},
  farmDetailsErrorById: {},
  farmDetailsRequestIdById: {},
  myWarnings: null,
  myWarningsStatus: 'idle',
  myWarningsError: null,
  createStatus: 'idle',
  createError: null,
  acknowledgeStatusById: {},
  acknowledgeError: null,
  localForecast: {
    warnings: [],
    updatedAt: null,
    status: 'idle',
    error: null,
    locationKey: null,
    requestId: null,
  },
};

function updateWarningInFarm(farm, warning) {
  if (Number(farm.farmer.id) !== Number(warning.farmerId)) return;
  farm.warnings = farm.warnings || [];
  const index = farm.warnings.findIndex((item) => String(item.id) === String(warning.id));
  if (index < 0) farm.warnings.unshift(warning);
  else farm.warnings[index] = { ...farm.warnings[index], ...warning };
}

export const deleteWeatherWarning = createAsyncThunk(
  'farmWeather/deleteWeatherWarning',
  async (id, { dispatch }) => {
    dispatch(farmWeatherSlice.actions.delete(id));
    return id;
  },
);

const farmWeatherSlice = createSlice({
  name: 'farmWeather',
  initialState,
  reducers: {
    // 4 CRUD reducer operations
    create(state, action) {
      const warning = action.payload;
      if (!warning) return;
      if (Array.isArray(state.myWarnings)) {
        const idx = state.myWarnings.findIndex((w) => String(w.id) === String(warning.id));
        if (idx >= 0) state.myWarnings[idx] = { ...state.myWarnings[idx], ...warning };
        else state.myWarnings.unshift(warning);
      }
      state.supervisedFarms?.forEach((farm) => updateWarningInFarm(farm, warning));
    },
    read(state, action) {
      state.myWarnings = Array.isArray(action.payload) ? action.payload : [];
      state.myWarningsStatus = 'ready';
    },
    update(state, action) {
      const warning = action.payload;
      if (!warning?.id) return;
      if (Array.isArray(state.myWarnings)) {
        const idx = state.myWarnings.findIndex((w) => String(w.id) === String(warning.id));
        if (idx >= 0) state.myWarnings[idx] = { ...state.myWarnings[idx], ...warning };
      }
      state.supervisedFarms?.forEach((farm) => updateWarningInFarm(farm, warning));
    },
    delete(state, action) {
      const id = action.payload;
      if (Array.isArray(state.myWarnings)) {
        state.myWarnings = state.myWarnings.filter((warning) => String(warning.id) !== String(id));
      }
      if (Array.isArray(state.supervisedFarms)) {
        state.supervisedFarms.forEach((farm) => {
          farm.warnings = (farm.warnings || []).filter((warning) => String(warning.id) !== String(id));
        });
      }
      Object.values(state.farmDetailsById).forEach((details) => {
        if (details) details.warnings = (details.warnings || []).filter((warning) => String(warning.id) !== String(id));
      });
    },
    deleteWeatherWarningFromState(state, action) {
      const id = action.payload;
      if (Array.isArray(state.myWarnings)) {
        state.myWarnings = state.myWarnings.filter((warning) => String(warning.id) !== String(id));
      }
      if (Array.isArray(state.supervisedFarms)) {
        state.supervisedFarms.forEach((farm) => {
          farm.warnings = (farm.warnings || []).filter((warning) => String(warning.id) !== String(id));
        });
      }
      Object.values(state.farmDetailsById).forEach((details) => {
        if (details) details.warnings = (details.warnings || []).filter((warning) => String(warning.id) !== String(id));
      });
    },
    resetFarmWeather() {
      return initialState;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchSupervisedFarms.pending, (state) => {
        state.supervisedFarmsStatus = 'loading';
        state.supervisedFarmsError = null;
      })
      .addCase(fetchSupervisedFarms.fulfilled, (state, action) => {
        state.supervisedFarmsStatus = 'ready';
        state.supervisedFarms = action.payload;
      })
      .addCase(fetchSupervisedFarms.rejected, (state, action) => {
        if (action.meta.condition) return;
        state.supervisedFarmsStatus = 'error';
        state.supervisedFarmsError = action.payload || action.error.message;
      })
      .addCase(fetchFarmDetails.pending, (state, action) => {
        const key = String(action.meta.arg);
        state.farmDetailsStatusById[key] = 'loading';
        state.farmDetailsErrorById[key] = null;
        state.farmDetailsRequestIdById[key] = action.meta.requestId;
      })
      .addCase(fetchFarmDetails.fulfilled, (state, action) => {
        const key = String(action.payload.farmerId);
        if (state.farmDetailsRequestIdById[key] !== action.meta.requestId) return;
        state.farmDetailsById[key] = action.payload.details;
        state.farmDetailsStatusById[key] = 'ready';
        state.farmDetailsRequestIdById[key] = null;
      })
      .addCase(fetchFarmDetails.rejected, (state, action) => {
        const key = String(action.meta.arg);
        if (state.farmDetailsRequestIdById[key] !== action.meta.requestId) return;
        state.farmDetailsStatusById[key] = 'error';
        state.farmDetailsErrorById[key] = action.payload || action.error.message;
        state.farmDetailsRequestIdById[key] = null;
      })
      .addCase(createWeatherWarning.pending, (state) => {
        state.createStatus = 'saving';
        state.createError = null;
      })
      .addCase(createWeatherWarning.fulfilled, (state, action) => {
        state.createStatus = 'idle';
        const warning = action.payload;
        state.supervisedFarms?.forEach((farm) => updateWarningInFarm(farm, warning));
        const details = state.farmDetailsById[String(warning.farmerId)];
        if (details) {
          const index = details.warnings.findIndex((item) => String(item.id) === String(warning.id));
          if (index < 0) details.warnings.unshift(warning);
          else details.warnings[index] = { ...details.warnings[index], ...warning };
        }
      })
      .addCase(createWeatherWarning.rejected, (state, action) => {
        state.createStatus = 'error';
        state.createError = action.payload || action.error.message;
      })
      .addCase(fetchMyWeatherWarnings.pending, (state) => {
        state.myWarningsStatus = 'loading';
        state.myWarningsError = null;
      })
      .addCase(fetchMyWeatherWarnings.fulfilled, (state, action) => {
        state.myWarningsStatus = 'ready';
        state.myWarnings = action.payload;
      })
      .addCase(fetchMyWeatherWarnings.rejected, (state, action) => {
        if (action.meta.condition) return;
        state.myWarningsStatus = 'error';
        state.myWarningsError = action.payload || action.error.message;
      })
      .addCase(updateWeatherWarning.pending, (state, action) => {
        state.acknowledgeStatusById[String(action.meta.arg)] = 'saving';
        state.acknowledgeError = null;
      })
      .addCase(updateWeatherWarning.fulfilled, (state, action) => {
        const warning = action.payload;
        state.acknowledgeStatusById[String(warning.id)] = 'idle';
        state.myWarnings?.forEach((item, index) => {
          if (String(item.id) === String(warning.id)) state.myWarnings[index] = { ...item, ...warning };
        });
        state.supervisedFarms?.forEach((farm) => updateWarningInFarm(farm, warning));
        Object.values(state.farmDetailsById).forEach((details) => {
          if (!details) return;
          details.warnings.forEach((item, index) => {
            if (String(item.id) === String(warning.id)) details.warnings[index] = { ...item, ...warning };
          });
        });
      })
      .addCase(updateWeatherWarning.rejected, (state, action) => {
        state.acknowledgeStatusById[String(action.meta.arg)] = 'error';
        state.acknowledgeError = action.payload || action.error.message;
      })
      .addCase(fetchLocalWeatherForecast.pending, (state, action) => {
        state.localForecast.requestId = action.meta.requestId;
        const { latitude, longitude } = action.meta.arg.location;
        const locationKey = `${latitude},${longitude}`;
        if (state.localForecast.locationKey !== locationKey) {
          state.localForecast.warnings = [];
          state.localForecast.updatedAt = null;
        }
        state.localForecast.locationKey = locationKey;
        state.localForecast.status = 'loading';
        state.localForecast.error = null;
      })
      .addCase(fetchLocalWeatherForecast.fulfilled, (state, action) => {
        if (state.localForecast.requestId !== action.meta.requestId) return;
        state.localForecast.warnings = action.payload.warnings;
        state.localForecast.updatedAt = action.payload.updatedAt;
        state.localForecast.status = 'ready';
        state.localForecast.requestId = null;
      })
      .addCase(fetchLocalWeatherForecast.rejected, (state, action) => {
        if (state.localForecast.requestId !== action.meta.requestId) return;
        if (action.meta.aborted) {
          state.localForecast.status = 'idle';
          state.localForecast.requestId = null;
          return;
        }
        state.localForecast.status = 'error';
        state.localForecast.error = action.payload || action.error.message;
        state.localForecast.requestId = null;
      });
  },
});

export const {
  create: createWeatherWarningRecord,
  read: readWeatherWarnings,
  update: updateWeatherWarningRecord,
  delete: deleteWeatherWarningRecord,
  deleteWeatherWarningFromState,
  resetFarmWeather,
} = farmWeatherSlice.actions;
export const selectFarmWeather = (state) => state.farmWeather;
export const selectSupervisedFarms = (state) => state.farmWeather.supervisedFarms;
export const selectMyWeatherWarnings = (state) => state.farmWeather.myWarnings;
export const selectFarmDetailsById = (state, farmerId) =>
  state.farmWeather.farmDetailsById[String(farmerId)];
export const selectSupervisedWeatherAlerts = createSelector(
  [selectSupervisedFarms],
  (farms) => (farms || [])
    .flatMap((farm) => (farm.hazards || []).map((hazard) => ({ farm, hazard })))
    .sort((a, b) => LEVELS.indexOf(a.hazard.level) - LEVELS.indexOf(b.hazard.level)),
);
export const selectSupervisedWeatherAlertCounts = createSelector(
  [selectSupervisedWeatherAlerts],
  (alerts) => Object.fromEntries(
    LEVELS.map((level) => [level, alerts.filter(({ hazard }) => hazard.level === level).length]),
  ),
);

export default farmWeatherSlice.reducer;
