// forecastSlice.ts

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import {
  DefaultForecastResponseStatus,
  type ForecastResponseStatus,
  type ForecastResponse,
} from '../../interfaces/ForecastResponseInterface';
import type { DailyForecastInterface } from '../../interfaces/DailyForecastInterface';
import type { PointStatus } from '../../interfaces/ForecastResponseInterface';
import { injectPointForecast, type PointForecast } from './pointForecast';
import { injectPassAlerts } from './passAlerts';
import { groupAlerts, ungroupAlerts } from './groupAlerts';
import type { PassCondition } from '../../interfaces/PassConditionInterface';

/** The API forecast plus "My location" and pass alerts, which are fetched
 * separately and merged in whenever any of them changes; each alert once,
 * with its areas (groupAlerts). `forecast` may be grouped already. */
function withExtras(
  forecast: ForecastResponse,
  state: Pick<ForecastResponseStatus, 'point' | 'passes'>,
): ForecastResponse {
  return groupAlerts(
    injectPassAlerts(
      injectPointForecast(ungroupAlerts(forecast), state.point),
      state.passes,
    ),
  );
}

const initialState: ForecastResponseStatus = DefaultForecastResponseStatus;

export const forecastSlice = createSlice({
  name: 'forecast',
  initialState,
  reducers: {
    mergeForecast(state, action: PayloadAction<ForecastResponseStatus>) {
      const { forecast } = action.payload;
      return {
        ...state,
        // "My location" stays at the top whatever the main forecast does
        forecast: forecast ? withExtras(forecast, state) : null,
        error: action.payload.error,
        isLoaded: action.payload.isLoaded,
        isFromCache: action.payload.isFromCache,
        cacheTimestamp: action.payload.cacheTimestamp,
        dataSource: action.payload.dataSource,
        isRefreshing: false,
        lastUpdateTime: action.payload.lastUpdateTime || Date.now(),
        refreshError: null,
      };
    },
    loadCachedForecast(
      state,
      action: PayloadAction<{
        forecast: ForecastResponse;
        cacheTimestamp: number;
        dataSource: string;
      }>,
    ) {
      return {
        ...state,
        forecast: withExtras(action.payload.forecast, state),
        error: null,
        isLoaded: true,
        isFromCache: true,
        cacheTimestamp: action.payload.cacheTimestamp,
        dataSource: action.payload.dataSource,
      };
    },
    updateLocationForecast(
      state,
      action: PayloadAction<{
        locationName: string;
        forecast: DailyForecastInterface[];
      }>,
    ) {
      // Only update if forecast exists
      if (state.forecast?.forecasts?.byId) {
        state.forecast.forecasts.byId[action.payload.locationName] =
          action.payload.forecast;
      }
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
        if (state.forecast) {
          state.forecast = withExtras(state.forecast, state);
        }
      }
    },
    setPointForecast(state, action: PayloadAction<PointForecast | null>) {
      state.point = action.payload;
      state.pointStatus = 'idle';
      state.pointError = null;
      if (state.forecast) {
        state.forecast = withExtras(state.forecast, state);
      }
    },
    /** New pass reports: their alerts replace the previous ones */
    setPasses(state, action: PayloadAction<PassCondition[] | null>) {
      state.passes = action.payload;
      if (state.forecast) {
        state.forecast = withExtras(state.forecast, state);
      }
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
  loadCachedForecast,
  updateLocationForecast,
  setRefreshing,
  setRefreshError,
  setPointEnabled,
  setPointForecast,
  setPointStatus,
  setPasses,
} = forecastSlice.actions;
export default forecastSlice.reducer;
