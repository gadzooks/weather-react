// useNearby.ts
// Keeps the "Near me" forecast fresh: a position, one small Open-Meteo
// request, one for NWS alerts and, after a move, one for the nearest town. Runs when the app opens, when the user
// returns or is back online, and every 10 minutes while the app is on
// screen, if the forecast is older than that (the model itself updates
// hourly). Refresh on the page always fetches, with a GPS position.

import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from './hooks';
import type { AppDispatch } from './store';
import useAutoUpdate from './useAutoUpdate';
import {
  setNearbyAlerts,
  setNearbyForecast,
  setNearbyPlace,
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
import { fetchNearPlace } from '../api/nwsPlace';
import { getNearbyPosition, positionErrorMessage } from '../utils/geolocation';

/** Keep showing the previous alerts while new ones load, if still close by */
const SAME_AREA_DEGREES = 0.1;
/** Moved less than this (~400 m): the nearest town hasn't changed */
const SAME_PLACE_DEGREES = 0.004;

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
    const within = (degrees: number) =>
      !!previous &&
      Math.abs(previous.latitude - coords.latitude) < degrees &&
      Math.abs(previous.longitude - coords.longitude) < degrees;
    // undefined: not looked up yet; null: no town (outside the US)
    const samePlace =
      within(SAME_PLACE_DEGREES) && previous?.place !== undefined;
    const forecast = {
      ...fetched,
      alerts: within(SAME_AREA_DEGREES) ? (previous?.alerts ?? null) : null,
      // A town far behind is worse than none: "Near you" until the new one
      place: samePlace ? previous?.place : undefined,
    };
    saveNearbyToCache(forecast);
    dispatch(setNearbyForecast(forecast));

    // The nearest town, only after a move: it doesn't change otherwise
    if (!samePlace) {
      fetchNearPlace(coords)
        .then((place) => {
          const current = loadNearbyFromCache();
          if (isOff() || current?.fetchedAt !== forecast.fetchedAt) return;
          saveNearbyToCache({ ...current, place });
          dispatch(setNearbyPlace(place));
        })
        .catch((err) => console.warn('[nearby] Could not find the town', err));
    }

    // Alerts may take longer; the page (and Refresh) don't wait for them
    alertsRequest.then((alerts) => {
      const current = loadNearbyFromCache();
      if (!alerts || isOff() || current?.fetchedAt !== forecast.fetchedAt) {
        return;
      }
      saveNearbyToCache({ ...current, alerts });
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
    const cached = enabled && loadNearbyFromCache();
    if (cached) dispatch(setNearbyForecast(cached));
  }, [dispatch, enabled]);

  useAutoUpdate(enabled ? 'nearby' : null, {
    fetchedAt: () => loadNearbyFromCache()?.fetchedAt ?? 0,
    lastAttempt: () => lastAttempt,
    update: () => updateNearby(dispatch),
  });
}
