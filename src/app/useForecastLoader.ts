// useForecastLoader.ts
//
// Loads the forecast once for the whole app, so every route (including a
// bookmarked /:date or /location/:slug/:date link) has data:
//   1. Redux already has it → nothing to do
//   2. localStorage cache with upcoming days → show it right away (the stale
//      banner offers a refresh)
//   3. no usable cache → fetch from the API
// Returns `refresh`, which fetches fresh data, saves it to the cache and keeps
// the old data on screen if the request fails.

import { useCallback, useEffect, useRef } from 'react';
import { parse } from 'fecha';
import { useAppDispatch, useAppSelector } from './hooks';
import {
  mergeForecast,
  setRefreshError,
  setRefreshing,
} from '../features/forecast/forecastSlice';
import apiFetch from '../api/apiFetch';
import {
  loadForecastFromCache,
  saveForecastToCache,
} from '../utils/forecastCache';
import { firstUpcomingIndex } from '../utils/date';
import type { ForecastResponse } from '../interfaces/ForecastResponseInterface';
import { restorePointForecast, updatePointForecast } from './usePointForecast';
import { updatePassConditions } from './passConditions';

const DATA_SOURCE = import.meta.env.VITE_DATA_SOURCE || 'real';
const FORECAST_URL = `${import.meta.env.VITE_WEATHER_API}/forecasts/${DATA_SOURCE}`;

async function fetchForecastJson() {
  const response = await apiFetch(FORECAST_URL, {
    headers: { 'Content-Type': 'application/json' },
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(
      `HTTP ${response.status}: ${response.statusText}. ${text.substring(0, 200)}`,
    );
  }
  const contentType = response.headers.get('content-type');
  if (!contentType || !contentType.includes('application/json')) {
    throw new Error(`Expected JSON but got ${contentType}`);
  }
  return response.json();
}

/** True if the forecast still has today or a later day to show. */
export function hasUpcomingDays(
  forecast: ForecastResponse,
  now: Date = new Date(),
): boolean {
  const dates = forecast.dates ?? [];
  const parsed = dates.map((d) => parse(d, 'YYYY-MM-DD') || null);
  return firstUpcomingIndex(parsed, now) < dates.length;
}

export function useForecastLoader() {
  const dispatch = useAppDispatch();
  const hasForecast = useAppSelector((state) => !!state.forecast.forecast);
  const inFlight = useRef(false);
  const hasForecastRef = useRef(hasForecast);
  hasForecastRef.current = hasForecast;
  const pointEnabled = useAppSelector((state) => !!state.forecast.pointEnabled);
  const pointEnabledRef = useRef(pointEnabled);
  pointEnabledRef.current = pointEnabled;

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    const scrollY = window.scrollY;
    dispatch(setRefreshing(true));
    // "My location" is one small request: start it too, so it can land even
    // when the big one fails on a weak signal
    if (pointEnabledRef.current) updatePointForecast(dispatch);
    // Pass reports are small too, and change by the hour
    updatePassConditions(dispatch);

    try {
      const json = await fetchForecastJson();
      const cacheTimestamp = Date.now();
      saveForecastToCache(json.data, DATA_SOURCE);
      dispatch(
        mergeForecast({
          isLoaded: true,
          forecast: json.data,
          error: null,
          isFromCache: false,
          cacheTimestamp,
          dataSource: DATA_SOURCE,
          lastUpdateTime: cacheTimestamp,
        }),
      );
      window.scrollTo(0, scrollY);
      window.dispatchEvent(
        new CustomEvent('forecast-updated', {
          detail: { timestamp: cacheTimestamp },
        }),
      );
    } catch (err) {
      const error =
        err instanceof Error ? err : new Error('Failed to load forecast');
      console.error('[useForecastLoader] Refresh failed:', error);
      if (hasForecastRef.current) {
        // Keep showing the data we have; the error banner offers a retry
        dispatch(setRefreshError(error));
      } else {
        dispatch(mergeForecast({ isLoaded: true, forecast: null, error }));
      }
    } finally {
      inFlight.current = false;
    }
  }, [dispatch]);

  // First load: cache if there is one, otherwise the API
  useEffect(() => {
    if (hasForecastRef.current) return;
    restorePointForecast(dispatch);
    const cached = loadForecastFromCache();
    // A cache whose days are all past would show an empty grid
    if (cached && hasUpcomingDays(cached.forecast)) {
      dispatch(
        mergeForecast({
          isLoaded: true,
          forecast: cached.forecast,
          error: null,
          // Not the offline banner: the stale banner covers old data
          isFromCache: false,
          cacheTimestamp: cached.timestamp,
          dataSource: cached.dataSource,
        }),
      );
      // The cached forecast is fine for a while; pass reports aren't
      updatePassConditions(dispatch);
    } else {
      refresh();
    }
  }, [dispatch, refresh]);

  // The offline banner asks for a refresh with a window event
  useEffect(() => {
    const onRequest = () => refresh();
    window.addEventListener('manual-refresh-requested', onRequest);
    return () =>
      window.removeEventListener('manual-refresh-requested', onRequest);
  }, [refresh]);

  return { refresh };
}
