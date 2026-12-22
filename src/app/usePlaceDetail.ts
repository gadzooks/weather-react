// usePlaceDetail.ts
// Today's detailed forecast for one of the places: the same Open-Meteo and
// NWS requests as Near me (~3 KB), for the place's own coordinates. Never
// asks where the user is. Fetched only when the place's page for today is
// opened, and kept fresh while it is on screen.

import { useCallback } from 'react';
import { useAppDispatch, useAppSelector } from './hooks';
import type { AppDispatch } from './store';
import useAutoUpdate from './useAutoUpdate';
import {
  setPlaceAlerts,
  setPlaceError,
  setPlaceForecast,
  startPlaceUpdate,
} from '../features/placeDetail/placeDetailSlice';
import {
  loadSavedPlaces,
  savePlace,
} from '../features/placeDetail/savedPlaces';
import { fetchNearbyForecast } from '../api/nearbyForecast';
import { fetchNwsAlerts } from '../api/nwsAlerts';
import type { LocationInterface } from '../interfaces/LocationInterface';

type Place = Pick<LocationInterface, 'name' | 'latitude' | 'longitude'>;

/** The page has something to show without it: don't wait as long as Near me */
const REQUEST = { timeout: 8000, maxRetries: 1 };

// By place, so stepping to the next one doesn't wait for this one
const inFlight = new Set<string>();
const lastAttempts = new Map<string, number>();

export async function updatePlaceDetail(dispatch: AppDispatch, place: Place) {
  const { name, latitude, longitude } = place;
  if (inFlight.has(name)) return;
  inFlight.add(name);
  lastAttempts.set(name, Date.now());
  dispatch(startPlaceUpdate(name));
  const coords = { latitude, longitude };
  const alertsRequest = fetchNwsAlerts(coords).catch((err) => {
    console.warn('[placeDetail] Could not load alerts', err);
    return null;
  });
  try {
    const fetched = await fetchNearbyForecast(coords, REQUEST);
    const previous = loadSavedPlaces().find((p) => p.name === name);
    const forecast = { ...fetched, alerts: previous?.forecast.alerts ?? null };
    savePlace(name, forecast);
    dispatch(setPlaceForecast({ name, forecast }));
    // Alerts may take longer; the page doesn't wait for them
    alertsRequest.then((alerts) => {
      // A newer forecast has its own alerts on the way
      const saved = loadSavedPlaces().find((p) => p.name === name);
      if (!alerts || saved?.forecast.fetchedAt !== forecast.fetchedAt) return;
      savePlace(name, { ...forecast, alerts });
      dispatch(setPlaceAlerts({ name, alerts }));
    });
  } catch (err) {
    console.warn('[placeDetail] Update failed', err);
    dispatch(
      setPlaceError({ name, error: 'Couldn’t reach the weather service' }),
    );
  } finally {
    inFlight.delete(name);
  }
}

/** The place's forecast, kept fresh. `undefined` (not today's page): off */
export function usePlaceDetail(place: Place | undefined) {
  const dispatch = useAppDispatch();
  const detail = useAppSelector((s) =>
    place ? s.placeDetail.byLocation[place.name] : undefined,
  );
  // A saved forecast from before the place was moved is for somewhere else
  const saved = detail?.forecast;
  const forecast =
    saved &&
    saved.latitude === place?.latitude &&
    saved.longitude === place?.longitude
      ? saved
      : null;

  const refresh = useCallback(async () => {
    if (place) await updatePlaceDetail(dispatch, place);
  }, [dispatch, place]);

  useAutoUpdate(place?.name ?? null, {
    fetchedAt: () => forecast?.fetchedAt ?? 0,
    lastAttempt: () => (place && lastAttempts.get(place.name)) || 0,
    update: refresh,
  });

  return {
    forecast,
    isUpdating: !!detail?.isUpdating,
    error: detail?.error ?? null,
    refresh,
  };
}
