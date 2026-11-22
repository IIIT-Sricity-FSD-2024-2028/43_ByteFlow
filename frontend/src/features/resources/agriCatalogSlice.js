import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { apiClient } from '../../services/apiClient';

const initialState = {
  products: [],
  productsStatus: 'idle',
  productsError: null,
  requestedFilters: null,
  productsRequestId: null,
  config: { demoMode: true, marketplaceUrl: 'https://trade.agribazaar.com/home' },
  configStatus: 'idle',
  configError: null,
  configRequestId: null,
  productDetails: {},
  productDetailStatuses: {},
  productDetailErrors: {},
  productDetailRequestIds: {},
};

export const fetchAgriProducts = createAsyncThunk(
  'agriCatalog/readProducts',
  async (filters, { rejectWithValue }) => {
    try {
      const { query, ...params } = filters || {};
      if (query) params.q = query;
      return await apiClient.getAgriProducts(params);
    } catch (error) {
      return rejectWithValue(error?.message || 'Failed to load agricultural products.');
    }
  },
  {
    condition: (filters, { getState }) => {
      const state = getState().agriCatalog;
      return !(state.productsStatus === 'loading'
        && JSON.stringify(state.requestedFilters) === JSON.stringify(filters));
    },
  },
);

export const fetchAgriCatalogConfig = createAsyncThunk(
  'agriCatalog/readConfig',
  async (_, { rejectWithValue }) => {
    try {
      return await apiClient.getAgriBazaarConfig();
    } catch (error) {
      return rejectWithValue(error?.message || 'Failed to load agricultural catalog settings.');
    }
  },
  {
    condition: (_, { getState }) => getState().agriCatalog?.configStatus !== 'loading',
  },
);

export const fetchAgriProduct = createAsyncThunk(
  'agriCatalog/readProduct',
  async (id, { rejectWithValue }) => {
    try {
      return await apiClient.getAgriProduct(id);
    } catch (error) {
      return rejectWithValue(error?.message || 'Failed to load product details.');
    }
  },
  {
    condition: (id, { getState }) => {
      const state = getState().agriCatalog;
      return !state.productDetails[id] && !state.productDetailRequestIds[id];
    },
  },
);

const agriCatalogSlice = createSlice({
  name: 'agriCatalog',
  initialState,
  reducers: {
    reset: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAgriProducts.pending, (state, action) => {
        state.productsStatus = 'loading';
        state.productsError = null;
        state.requestedFilters = action.meta.arg;
        state.productsRequestId = action.meta.requestId;
      })
      .addCase(fetchAgriProducts.fulfilled, (state, action) => {
        if (state.productsRequestId !== action.meta.requestId) return;
        state.productsStatus = 'ready';
        state.products = Array.isArray(action.payload)
          ? action.payload
          : action.payload?.items || action.payload?.data || [];
        state.productsRequestId = null;
      })
      .addCase(fetchAgriProducts.rejected, (state, action) => {
        if (state.productsRequestId !== action.meta.requestId) return;
        state.productsStatus = 'error';
        state.productsError = action.payload || action.error.message;
        state.productsRequestId = null;
      })
      .addCase(fetchAgriCatalogConfig.pending, (state, action) => {
        state.configStatus = 'loading';
        state.configError = null;
        state.configRequestId = action.meta.requestId;
      })
      .addCase(fetchAgriCatalogConfig.fulfilled, (state, action) => {
        if (state.configRequestId !== action.meta.requestId) return;
        state.configStatus = 'ready';
        state.config = action.payload || initialState.config;
        state.configRequestId = null;
      })
      .addCase(fetchAgriCatalogConfig.rejected, (state, action) => {
        if (state.configRequestId !== action.meta.requestId) return;
        state.configStatus = 'error';
        state.configError = action.payload || action.error.message;
        state.configRequestId = null;
      })
      .addCase(fetchAgriProduct.pending, (state, action) => {
        state.productDetailStatuses[action.meta.arg] = 'loading';
        delete state.productDetailErrors[action.meta.arg];
        state.productDetailRequestIds[action.meta.arg] = action.meta.requestId;
      })
      .addCase(fetchAgriProduct.fulfilled, (state, action) => {
        if (state.productDetailRequestIds[action.meta.arg] !== action.meta.requestId) return;
        state.productDetailStatuses[action.meta.arg] = 'ready';
        state.productDetails[action.meta.arg] = action.payload;
        delete state.productDetailRequestIds[action.meta.arg];
      })
      .addCase(fetchAgriProduct.rejected, (state, action) => {
        if (state.productDetailRequestIds[action.meta.arg] !== action.meta.requestId) return;
        state.productDetailStatuses[action.meta.arg] = 'error';
        state.productDetailErrors[action.meta.arg] = action.payload || action.error.message;
        delete state.productDetailRequestIds[action.meta.arg];
      });
  },
});

export const agriCatalogReducer = agriCatalogSlice.reducer;
export const resetAgriCatalog = agriCatalogSlice.actions.reset;
