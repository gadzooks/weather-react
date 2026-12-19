// useNearby.ts
// Keeps the "Near me" forecast fresh: a position, one small Open-Meteo
// request and one for NWS alerts. Runs when the app opens, when the user
// returns or is back online, and every 10 minutes while the app is on
// screen, if the forecast is older than that (the model itself updates
// hourly). Refresh on the page always fetches, with a GPS position.

import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from './hooks';
import type { AppDispatch } from './store';
import {
  setNearbyAlerts,
  setNearbyForecast,
  setNearbyStatus,
} from '../features/nearby/nearbySlice';
import {
  loadNearbyFromCache,
  saveNearbyToCache,
} from '../features/nearby/nearbyForecast';
import {
  LS_POINT_ENABLED_KEY,
  loadFlag,
} from '../features/forecast/pointForecast';
import { fetchNearbyForecast } from '../api/nearbyForecast';
import { fetchNwsAlerts } from '../api/nwsAlerts';
import { getNearbyPosition, positionErrorMessage } from '../utils/geolocation';

export const NEARBY_FRESH_MS = 10 * 60 * 1000;
const CHECK_MS = 60 * 1000;
/** Keep showing the previous alerts while new ones load, if still close by */
const SAME_AREA_DEGREES = 0.1;

let inFlight = false;
let lastAttempt = 0;

const isOff = () => !loadFlag(LS_POINT_ENABLED_KEY);

export async function updateNearby(
  dispatch: AppDispatch,
  { precise = false } = {},
) {
  if (inFlight) return;
  inFlight = true;
  lastAttempt = Date.now();
  try {
    dispatch(setNearbyStatus({ status: 'locating' }));
    let coords;
    try {
      coords = await getNearbyPosition(precise);
    } catch (err) {
      dispatch(
        setNearbyStatus({ status: 'error', error: positionErrorMessage(err) }),
      );
      return;
    }
    dispatch(setNearbyStatus({ status: 'loading' }));
    const alertsRequest = fetchNwsAlerts(coords).catch((err) => {
      console.warn('[nearby] Could not load alerts', err);
      return null;
    });
    const fetched = await fetchNearbyForecast(coords);
    // Turned off meanwhile: don't bring the position back
    if (isOff()) return;

    const previous = loadNearbyFromCache();
    const sameArea =
      previous &&
      Math.abs(previous.latitude - coords.latitude) < SAME_AREA_DEGREES &&
      Math.abs(previous.longitude - coords.longitude) < SAME_AREA_DEGREES;
    const forecast = {
      ...fetched,
      alerts: sameArea ? previous.alerts : null,
    };
    saveNearbyToCache(forecast);
    dispatch(setNearbyForecast(forecast));

    // Alerts may take longer; the page (and Refresh) don't wait for them
    alertsRequest.then((alerts) => {
      const current = loadNearbyFromCache();
      if (!alerts || isOff() || current?.fetchedAt !== forecast.fetchedAt) {
        return;
      }
      saveNearbyToCache({ ...forecast, alerts });
      dispatch(setNearbyAlerts(alerts));
    });
  } catch (err) {
    console.warn('[nearby] Update failed', err);
    dispatch(
      setNearbyStatus({
        status: 'error',
        error: navigator.onLine
          ? 'Couldn’t reach the weather service'
          : 'No connection',
      }),
    );
  } finally {
    inFlight = false;
    if (isOff()) dispatch(setNearbyForecast(null));
  }
}

/** Forget the forecast and the position in it ("My location" turned off) */
export function clearNearby(dispatch: AppDispatch) {
  saveNearbyToCache(null);
  dispatch(setNearbyForecast(null));
}

/** Runs the automatic updates; used once, in App */
export function useNearbyUpdates() {
  const dispatch = useAppDispatch();
  const enabled = useAppSelector((s) => !!s.forecast.pointEnabled);

  useEffect(() => {
    if (!enabled) return undefined;
    const cached = loadNearbyFromCache();
    if (cached) dispatch(setNearbyForecast(cached));
    const updateIfOld = () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return;
      const fetchedAt = loadNearbyFromCache()?.fetchedAt ?? 0;
      if (Date.now() - fetchedAt > NEARBY_FRESH_MS) updateNearby(dispatch);
    };
    updateIfOld();
    document.addEventListener('visibilitychange', updateIfOld);
    window.addEventListener('online', updateIfOld);
    // After a failure, the timer waits as long as after a success
    const timer = setInterval(() => {
      if (Date.now() - lastAttempt > NEARBY_FRESH_MS) updateIfOld();
    }, CHECK_MS);
    return () => {
      document.removeEventListener('visibilitychange', updateIfOld);
      window.removeEventListener('online', updateIfOld);
      clearInterval(timer);
    };
  }, [dispatch, enabled]);
}
