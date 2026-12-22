// placeDetailSlice.ts
// Today's detailed forecast (the same as Near me's) for each place whose
// page was opened, by location name. Apart from `nearby`: turning off "My
// location" deletes that one, and these need no permission.

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AlertInterface } from '../../interfaces/AlertInterface';
import type { NearbyForecast } from '../nearby/nearbyForecast';
import { loadSavedPlaces } from './savedPlaces';

export interface PlaceDetail {
  forecast: NearbyForecast | null;
  isUpdating: boolean;
  /** Why the last update failed; stays while trying again */
  error: string | null;
}

export interface PlaceDetailState {
  byLocation: Record<string, PlaceDetail | undefined>;
}

const EMPTY: PlaceDetail = { forecast: null, isUpdating: false, error: null };

const initialState = (): PlaceDetailState => ({
  byLocation: Object.fromEntries(
    loadSavedPlaces().map(({ name, forecast }) => [
      name,
      { ...EMPTY, forecast },
    ]),
  ),
});

export const placeDetailSlice = createSlice({
  name: 'placeDetail',
  initialState,
  reducers: {
    startPlaceUpdate(state, { payload: name }: PayloadAction<string>) {
      state.byLocation[name] = {
        ...(state.byLocation[name] ?? EMPTY),
        isUpdating: true,
      };
    },
    setPlaceForecast(
      state,
      { payload }: PayloadAction<{ name: string; forecast: NearbyForecast }>,
    ) {
      state.byLocation[payload.name] = { ...EMPTY, forecast: payload.forecast };
    },
    setPlaceAlerts(
      state,
      { payload }: PayloadAction<{ name: string; alerts: AlertInterface[] }>,
    ) {
      const forecast = state.byLocation[payload.name]?.forecast;
      if (forecast) forecast.alerts = payload.alerts;
    },
    setPlaceError(
      state,
      { payload }: PayloadAction<{ name: string; error: string }>,
    ) {
      state.byLocation[payload.name] = {
        ...(state.byLocation[payload.name] ?? EMPTY),
        isUpdating: false,
        error: payload.error,
      };
    },
  },
});

export const {
  startPlaceUpdate,
  setPlaceForecast,
  setPlaceAlerts,
  setPlaceError,
} = placeDetailSlice.actions;
export default placeDetailSlice.reducer;
