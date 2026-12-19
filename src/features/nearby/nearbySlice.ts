// nearbySlice.ts
// State of the "Near me" page. Whether it is on at all is
// `forecast.pointEnabled`, shared with the grid's "Near you" row.

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AlertInterface } from '../../interfaces/AlertInterface';
import type { PointStatus } from '../../interfaces/ForecastResponseInterface';
import type { NearbyForecast } from './nearbyForecast';

export interface NearbyState {
  forecast: NearbyForecast | null;
  status: PointStatus;
  error: string | null;
}

const initialState: NearbyState = {
  forecast: null,
  status: 'idle',
  error: null,
};

export const nearbySlice = createSlice({
  name: 'nearby',
  initialState,
  reducers: {
    setNearbyForecast(state, action: PayloadAction<NearbyForecast | null>) {
      state.forecast = action.payload;
      state.status = 'idle';
      state.error = null;
    },
    setNearbyAlerts(state, action: PayloadAction<AlertInterface[]>) {
      if (state.forecast) state.forecast.alerts = action.payload;
    },
    setNearbyStatus(
      state,
      action: PayloadAction<{ status: PointStatus; error?: string }>,
    ) {
      state.status = action.payload.status;
      state.error = action.payload.error ?? null;
    },
  },
});

export const { setNearbyForecast, setNearbyAlerts, setNearbyStatus } =
  nearbySlice.actions;
export default nearbySlice.reducer;
