// forecastSlice.ts
// What came in, as it came: the API forecast, "My location" and the pass
// reports. The forecast views show, with those merged in, is worked out
// from them by `selectForecast` (selectors.ts).

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import {
  DefaultForecastResponseStatus,
  type ForecastResponseStatus,
  type ForecastResponse,
} from '../../interfaces/ForecastResponseInterface';
import type { PointStatus } from '../../interfaces/ForecastResponseInterface';
import type { PointForecast } from './pointForecast';
import type { PassCondition } from '../../interfaces/PassConditionInterface';

/** A load finished: the forecast (null if it failed with nothing to show) */
export interface ForecastLoaded {
  isLoaded: boolean;
  forecast: ForecastResponse | null;
  error: Error | null;
  isFromCache?: boolean;
  cacheTimestamp?: number;
  dataSource?: string;
  lastUpdateTime?: number;
}

const initialState: ForecastResponseStatus = DefaultForecastResponseStatus;

export const forecastSlice = createSlice({
  name: 'forecast',
  initialState,
  reducers: {
    mergeForecast(state, { payload }: PayloadAction<ForecastLoaded>) {
      state.apiForecast = payload.forecast;
      state.error = payload.error;
      state.isLoaded = payload.isLoaded;
      state.isFromCache = payload.isFromCache;
      state.cacheTimestamp = payload.cacheTimestamp;
      state.dataSource = payload.dataSource;
      state.isRefreshing = false;
      state.lastUpdateTime = payload.lastUpdateTime || Date.now();
      state.refreshError = null;
    },
    setRefreshing(state, action: PayloadAction<boolean>) {
      state.isRefreshing = action.payload;
      if (action.payload === true) {
        state.refreshError = null;
      }
    },
    setRefreshError(state, action: PayloadAction<Error>) {
      state.refreshError = action.payload;
      state.isRefreshing = false;
    },
    /** Turn "My location" on or off (off also drops its forecast) */
    setPointEnabled(state, action: PayloadAction<boolean>) {
      state.pointEnabled = action.payload;
      if (!action.payload) {
        state.point = null;
        state.pointStatus = 'idle';
        state.pointError = null;
      }
    },
    setPointForecast(state, action: PayloadAction<PointForecast | null>) {
      state.point = action.payload;
      state.pointStatus = 'idle';
      state.pointError = null;
    },
    /** New pass reports: their alerts replace the previous ones */
    setPasses(state, action: PayloadAction<PassCondition[] | null>) {
      state.passes = action.payload;
    },
    setPointStatus(
      state,
      action: PayloadAction<{ status: PointStatus; error?: string | null }>,
    ) {
      state.pointStatus = action.payload.status;
      state.pointError = action.payload.error ?? null;
    },
  },
});

export const {
  mergeForecast,
  setRefreshing,
  setRefreshError,
  setPointEnabled,
  setPointForecast,
  setPointStatus,
  setPasses,
} = forecastSlice.actions;
export default forecastSlice.reducer;
