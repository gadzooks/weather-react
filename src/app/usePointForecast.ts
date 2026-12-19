// usePointForecast.ts
// Keeps "My location" up to date: one coarse position and one small request
// per refresh (app open, pull to refresh, Refresh in settings). The last
// forecast is cached, so it still shows offline; a failed update keeps it
// and says why.

import { useMemo } from 'react';
import { useAppDispatch } from './hooks';
import type { AppDispatch } from './store';
import {
  setPointEnabled,
  setPointForecast,
  setPointStatus,
} from '../features/forecast/forecastSlice';
import {
  LS_POINT_ENABLED_KEY,
  loadFlag,
  loadPointFromCache,
  saveFlag,
  savePointToCache,
} from '../features/forecast/pointForecast';
import { fetchPointForecast } from '../api/pointForecast';
import { clearNearby } from './useNearby';
import { getCoarsePosition, positionErrorMessage } from '../utils/geolocation';

/** Don't update on app open if the last update is this recent */
export const POINT_FRESH_MS = 15 * 60 * 1000;

let inFlight = false;

/** Find the user and fetch the forecast there */
export async function updatePointForecast(dispatch: AppDispatch) {
  if (inFlight) return;
  inFlight = true;
  try {
    dispatch(setPointStatus({ status: 'locating' }));
    let coords;
    try {
      coords = await getCoarsePosition();
    } catch (err) {
      dispatch(
        setPointStatus({ status: 'error', error: positionErrorMessage(err) }),
      );
      return;
    }
    dispatch(setPointStatus({ status: 'loading' }));
    const point = await fetchPointForecast(coords);
    savePointToCache(point);
    dispatch(setPointForecast(point));
  } catch (err) {
    dispatch(
      setPointStatus({
        status: 'error',
        error:
          err instanceof Error
            ? err.message
            : 'Couldn’t load the forecast here',
      }),
    );
  } finally {
    inFlight = false;
  }
}

/**
 * On app start: restore the setting and the cached forecast, then update if
 * it is older than POINT_FRESH_MS.
 */
export function restorePointForecast(dispatch: AppDispatch) {
  if (!loadFlag(LS_POINT_ENABLED_KEY)) return;
  dispatch(setPointEnabled(true));
  const cached = loadPointFromCache();
  if (cached) dispatch(setPointForecast(cached));
  if (!cached || Date.now() - cached.fetchedAt > POINT_FRESH_MS) {
    updatePointForecast(dispatch);
  }
}

export function usePointActions() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      update: () => updatePointForecast(dispatch),
      enable: () => {
        saveFlag(LS_POINT_ENABLED_KEY, true);
        dispatch(setPointEnabled(true));
        return updatePointForecast(dispatch);
      },
      disable: () => {
        saveFlag(LS_POINT_ENABLED_KEY, false);
        savePointToCache(null);
        dispatch(setPointEnabled(false));
        clearNearby(dispatch);
      },
    }),
    [dispatch],
  );
}
