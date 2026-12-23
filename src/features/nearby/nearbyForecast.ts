// nearbyForecast.ts
// The short-range forecast for where the user is ("Near me"), and for today
// at each place (features/placeDetail): 15-minute steps for about a day,
// hours for two. Our own shape, so the provider (api/nearbyForecast.ts) can
// be swapped. Kept in localStorage: it has to
// work at a campsite with no signal.

import type { AlertInterface } from '../../interfaces/AlertInterface';
import type { NearPlace } from '../../api/nwsPlace';
import { setItemBeforePlaces } from '../placeDetail/savedPlaces';

/** 15 minutes of weather, from `start` */
export interface NearbyStep {
  /** ms */
  start: number;
  temp: number;
  feelsLike: number;
  /** Liquid, inches, in these 15 minutes */
  precip: number;
  /** Snow, inches, in these 15 minutes */
  snow: number;
  wind: number;
  gust: number;
}

/** An hour of weather, from `start` */
export interface NearbyHour extends NearbyStep {
  precipProb: number;
  cloudCover: number;
  /** Feet; null when the model has none */
  freezingLevel: number | null;
  fog: boolean;
  /** Thunderstorms possible */
  thunder: boolean;
}

export interface NearbyForecast {
  latitude: number;
  longitude: number;
  elevationFt: number;
  steps: NearbyStep[];
  hours: NearbyHour[];
  /** ms, one per day */
  sunrises: number[];
  sunsets: number[];
  /** When this forecast was fetched (ms) */
  fetchedAt: number;
  /** Active NWS alerts here; null until they load (or if that failed) */
  alerts: AlertInterface[] | null;
  /** The nearest town (NWS), "Near me" only; missing until it loads */
  place?: NearPlace | null;
}

export const LS_NEARBY_KEY = 'nearbyForecast';

export function loadNearbyFromCache(): NearbyForecast | null {
  try {
    const raw = localStorage.getItem(LS_NEARBY_KEY);
    if (!raw) return null;
    const forecast = JSON.parse(raw) as NearbyForecast;
    return Array.isArray(forecast.steps) && Array.isArray(forecast.hours)
      ? forecast
      : null;
  } catch {
    return null;
  }
}

export function saveNearbyToCache(forecast: NearbyForecast | null) {
  try {
    if (forecast) setItemBeforePlaces(LS_NEARBY_KEY, JSON.stringify(forecast));
    else localStorage.removeItem(LS_NEARBY_KEY);
  } catch (err) {
    console.warn('[nearby] Could not cache the forecast', err);
  }
}
