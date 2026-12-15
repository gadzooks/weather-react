// pointForecast.ts
// Forecast and alerts for a coordinate ("My location"):
//   GET {VITE_WEATHER_API}/forecasts/point/real?lat=&lon=
// The API rounds to 2 decimals (~1 km) and edge-caches per point. The reply
// is one location, about 12 KB gzipped with hours: cheap on a weak signal.

import apiFetch from './apiFetch';
import type { DailyForecastInterface } from '../interfaces/DailyForecastInterface';
import type { AlertInterface } from '../interfaces/AlertInterface';
import type { PointForecast } from '../features/forecast/pointForecast';
import type { Coordinates } from '../utils/geolocation';

const WEATHER_API = import.meta.env.VITE_WEATHER_API;
const DATA_SOURCE = import.meta.env.VITE_DATA_SOURCE || 'real';

interface PointForecastApiResponse {
  location: { latitude: number; longitude: number };
  forecast: DailyForecastInterface[];
  alerts?: AlertInterface[];
  metadata?: { timezone?: string };
}

export async function fetchPointForecast({
  latitude,
  longitude,
}: Coordinates): Promise<PointForecast> {
  const url = `${WEATHER_API}/forecasts/point/${DATA_SOURCE}?lat=${latitude}&lon=${longitude}`;
  // Few retries: on a weak signal, keep the forecast we have rather than
  // spend the battery
  const response = await apiFetch(url, {
    timeout: 15000,
    maxRetries: 2,
    headers: { 'Content-Type': 'application/json' },
  });
  if (!response.ok) {
    throw new Error(
      response.status === 404
        ? 'This server has no forecasts by location yet'
        : `HTTP ${response.status}: could not load the forecast here`,
    );
  }
  const json = await response.json();
  const data = json.data as PointForecastApiResponse;
  return {
    latitude: data.location?.latitude ?? latitude,
    longitude: data.location?.longitude ?? longitude,
    days: data.forecast || [],
    alerts: data.alerts || [],
    timezone: data.metadata?.timezone,
    fetchedAt: Date.now(),
  };
}

export default fetchPointForecast;
