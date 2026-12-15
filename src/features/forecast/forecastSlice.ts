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
        forecast: forecast ? injectPointForecast(forecast, state.point) : null,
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
        forecast: injectPointForecast(action.payload.forecast, state.point),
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
          state.forecast = injectPointForecast(state.forecast, null);
        }
      }
    },
    setPointForecast(state, action: PayloadAction<PointForecast | null>) {
      state.point = action.payload;
      state.pointStatus = 'idle';
      state.pointError = null;
      if (state.forecast) {
        state.forecast = injectPointForecast(state.forecast, action.payload);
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
} = forecastSlice.actions;
export default forecastSlice.reducer;
