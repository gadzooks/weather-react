// nearbyForecast.ts
// The short-range forecast for "Near me" and for today at each place, from
// Open-Meteo (NOAA's 3 km HRRR model in the US), called straight from the
// browser: ~3 KB, no API session to set up first,
// and no Worker requests. Free for non-commercial use, under 10,000 calls a
// day (one of these counts as about two); the page credits it.
// Plain fetchWithRetries, not apiFetch: our session token stays with our API.
//
// Amounts, chances and gusts are for the 15 minutes (or hour) BEFORE each
// timestamp, so they are moved to the step that starts there.

import fetchWithRetries from './retry';
import type { Coordinates } from '../utils/geolocation';
import type {
  NearbyForecast,
  NearbyHour,
  NearbyStep,
} from '../features/nearby/nearbyForecast';

const URL_BASE = 'https://api.open-meteo.com/v1/forecast';
const STEP_S = 15 * 60;
const HOUR_S = 60 * 60;
// A little over 24 h and 48 h, so both are still full a while after fetching
const STEPS = 104;
const HOURS = 52;

const STEP_FIELDS = [
  'temperature_2m',
  'apparent_temperature',
  'precipitation',
  'snowfall',
  'wind_speed_10m',
  'wind_gusts_10m',
] as const;
const HOUR_FIELDS = [
  ...STEP_FIELDS,
  'precipitation_probability',
  'cloud_cover',
  'freezing_level_height',
  'cape',
  'weather_code',
] as const;

/** WMO codes for fog and for thunderstorms */
const FOG_CODES = [45, 48];
const THUNDER_CODES = [95, 96, 99];
/** The weather code rarely says "thunderstorm", so showers in air this
 * unstable (CAPE, J/kg) count as possible storms too */
export const THUNDER_CAPE = 800;
const THUNDER_PRECIP = 0.02;

type Series<K extends string> = { time: number[] } & Record<
  K,
  (number | null)[]
>;

export interface OpenMeteoResponse {
  latitude: number;
  longitude: number;
  /** Meters, whatever the other units */
  elevation: number;
  minutely_15: Series<(typeof STEP_FIELDS)[number]>;
  hourly: Series<(typeof HOUR_FIELDS)[number]>;
  daily: { sunrise: number[]; sunset: number[] };
}

export function nearbyForecastUrl({ latitude, longitude }: Coordinates) {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    timezone: 'auto',
    timeformat: 'unixtime',
    temperature_unit: 'fahrenheit',
    wind_speed_unit: 'mph',
    precipitation_unit: 'inch',
    minutely_15: STEP_FIELDS.join(','),
    forecast_minutely_15: String(STEPS),
    hourly: HOUR_FIELDS.join(','),
    forecast_hours: String(HOURS),
    daily: 'sunrise,sunset',
    forecast_days: '4',
  });
  return `${URL_BASE}?${params}`;
}

export function mapNearbyForecast(
  json: OpenMeteoResponse,
  { latitude, longitude }: Coordinates,
  fetchedAt: number,
): NearbyForecast {
  const q = json.minutely_15;
  const h = json.hourly;

  const steps: NearbyStep[] = [];
  q.time.forEach((time, i) => {
    const temp = q.temperature_2m[i];
    const precip = q.precipitation[i];
    if (temp === null || precip === null) return;
    steps.push({
      start: (time - STEP_S) * 1000,
      temp,
      feelsLike: q.apparent_temperature[i] ?? temp,
      precip,
      snow: q.snowfall[i] ?? 0,
      wind: q.wind_speed_10m[i] ?? 0,
      gust: q.wind_gusts_10m[i] ?? 0,
    });
  });

  const hours: NearbyHour[] = [];
  h.time.forEach((time, i) => {
    const end = i + 1;
    const temp = h.temperature_2m[i];
    const precip = h.precipitation[end];
    // The last hour has no amounts yet (they come with the next timestamp)
    if (h.time[end] !== time + HOUR_S) return;
    if (temp === null || precip === null) return;
    const code = h.weather_code[end] ?? 0;
    hours.push({
      start: time * 1000,
      temp,
      feelsLike: h.apparent_temperature[i] ?? temp,
      precip,
      snow: h.snowfall[end] ?? 0,
      wind: h.wind_speed_10m[i] ?? 0,
      gust: h.wind_gusts_10m[end] ?? 0,
      precipProb: h.precipitation_probability[end] ?? 0,
      cloudCover: h.cloud_cover[i] ?? 0,
      freezingLevel: h.freezing_level_height[i] ?? null,
      fog: FOG_CODES.includes(h.weather_code[i] ?? 0),
      thunder:
        THUNDER_CODES.includes(code) ||
        ((h.cape[end] ?? 0) >= THUNDER_CAPE && precip >= THUNDER_PRECIP),
    });
  });

  return {
    // Where the user is, not the model's grid point
    latitude,
    longitude,
    elevationFt: Math.round(json.elevation * 3.28084),
    steps,
    hours,
    sunrises: json.daily.sunrise.map((s) => s * 1000),
    sunsets: json.daily.sunset.map((s) => s * 1000),
    fetchedAt,
    alerts: null,
  };
}

export async function fetchNearbyForecast(
  coords: Coordinates,
  request = { timeout: 15000, maxRetries: 2 },
): Promise<NearbyForecast> {
  const response = await fetchWithRetries(nearbyForecastUrl(coords), request);
  if (!response.ok) {
    throw new Error(
      response.status === 429
        ? 'Too many requests; try again in a minute'
        : `The weather service answered with an error (${response.status})`,
    );
  }
  const json = (await response.json()) as OpenMeteoResponse;
  return mapNearbyForecast(json, coords, Date.now());
}

export default fetchNearbyForecast;
