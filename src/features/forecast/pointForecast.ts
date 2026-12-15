// pointForecast.ts
// "My location": a forecast for wherever the user is, shown as its own
// region ("Near you") at the top of the grid. It is merged into the normal
// normalized forecast, so every view (grid, date, location, day pages) treats
// it like any other location. The main forecast and the point forecast are
// fetched and cached separately; merging is idempotent (any previous point
// entries are removed first).

import { format } from 'fecha';
import type { ForecastResponse } from '../../interfaces/ForecastResponseInterface';
import type { DailyForecastInterface } from '../../interfaces/DailyForecastInterface';
import type { AlertInterface } from '../../interfaces/AlertInterface';
import type { LocationInterface } from '../../interfaces/LocationInterface';
import type { RegionInterface } from '../../interfaces/RegionInterface';

export const POINT_REGION = 'near_you';
export const POINT_LOCATION = 'my_location';
/** Slug of the location page: toSlug('My location') */
export const POINT_DESCRIPTION = 'My location';
export const POINT_REGION_DESCRIPTION = 'Near you';

export interface PointForecast {
  /** Rounded to ~1 km */
  latitude: number;
  longitude: number;
  days: DailyForecastInterface[];
  alerts: AlertInterface[];
  /** When this forecast was fetched (ms) */
  fetchedAt: number;
  /** IANA time zone of the point, from the API */
  timezone?: string;
}

/** The alert ids of a point forecast, namespaced so they never collide */
function pointAlertId(alert: AlertInterface, index: number): string {
  return `${POINT_LOCATION}:${alert.id || `${alert.event}-${alert.ends}-${index}`}`;
}

/** Remove any merged point entries */
export function stripPointForecast(
  forecast: ForecastResponse,
): ForecastResponse {
  if (!forecast.regions.byId[POINT_REGION]) return forecast;
  const without = <T>(byId: Record<string, T>, key: string) =>
    Object.fromEntries(Object.entries(byId).filter(([id]) => id !== key));
  const regionsById = without(forecast.regions.byId, POINT_REGION);
  const locationsById = without(forecast.locations.byId, POINT_LOCATION);
  const forecastsById = without(forecast.forecasts.byId, POINT_LOCATION);
  const isPointAlert = (id: string) => id.startsWith(`${POINT_LOCATION}:`);
  const alertsById = Object.fromEntries(
    Object.entries(forecast.alertsById || {}).filter(
      ([id]) => !isPointAlert(id),
    ),
  );
  return {
    ...forecast,
    regions: {
      byId: regionsById,
      allIds: forecast.regions.allIds.filter((id) => id !== POINT_REGION),
    },
    locations: {
      byId: locationsById,
      allIds: forecast.locations.allIds.filter((id) => id !== POINT_LOCATION),
    },
    forecasts: { byId: forecastsById },
    alertsById,
    allAlertIds: (forecast.allAlertIds || []).filter((id) => !isPointAlert(id)),
  };
}

/**
 * Line the point's days up with the grid's dates: views slice every
 * location's days by the same index. A missing day before today (the main
 * forecast still has yesterday) gets a filler that is never shown; the row
 * stops at the first missing day from today on.
 */
export function alignDays(
  dates: string[],
  days: DailyForecastInterface[],
  now: Date = new Date(),
): DailyForecastInterface[] {
  if (!days.length) return [];
  const today = format(now, 'YYYY-MM-DD');
  const byDate = new Map(days.map((d) => [d.datetime, d]));
  const aligned: DailyForecastInterface[] = [];
  let started = false;
  for (const date of dates) {
    const day = byDate.get(date);
    if (day) {
      aligned.push(day);
      started = true;
    } else if (!started && date < today) {
      aligned.push({ ...days[0], datetime: date, hours: [] });
    } else {
      break;
    }
  }
  return aligned;
}

/** The forecast with the point merged in as the first region */
export function injectPointForecast(
  forecast: ForecastResponse,
  point: PointForecast | null | undefined,
  now: Date = new Date(),
): ForecastResponse {
  const base = stripPointForecast(forecast);
  if (!point) return base;

  const alertEntries = point.alerts.map(
    (alert, i) =>
      [
        pointAlertId(alert, i),
        { ...alert, id: pointAlertId(alert, i) },
      ] as const,
  );
  const alertIds = alertEntries.map(([id]) => id);
  const location: LocationInterface = {
    name: POINT_LOCATION,
    region: POINT_REGION,
    description: POINT_DESCRIPTION,
    latitude: point.latitude,
    longitude: point.longitude,
    alertIds,
  };
  const region: RegionInterface = {
    name: POINT_REGION,
    description: POINT_REGION_DESCRIPTION,
    locations: [location],
  };

  return {
    ...base,
    regions: {
      byId: { [POINT_REGION]: region, ...base.regions.byId },
      allIds: [POINT_REGION, ...base.regions.allIds],
    },
    locations: {
      byId: { [POINT_LOCATION]: location, ...base.locations.byId },
      allIds: [POINT_LOCATION, ...base.locations.allIds],
    },
    forecasts: {
      byId: {
        ...base.forecasts.byId,
        [POINT_LOCATION]: alignDays(base.dates, point.days, now),
      },
    },
    alertsById: { ...base.alertsById, ...Object.fromEntries(alertEntries) },
    allAlertIds: [...(base.allAlertIds || []), ...alertIds],
  };
}

// ---- Persistence: the last point forecast works offline ----

export const LS_POINT_FORECAST_KEY = 'pointForecast';
export const LS_POINT_ENABLED_KEY = 'pointForecastEnabled';
export const LS_POINT_PROMPT_HIDDEN_KEY = 'pointForecastPromptHidden';

export function loadPointFromCache(): PointForecast | null {
  try {
    const raw = localStorage.getItem(LS_POINT_FORECAST_KEY);
    if (!raw) return null;
    const point = JSON.parse(raw) as PointForecast;
    return Array.isArray(point.days) ? point : null;
  } catch {
    return null;
  }
}

export function savePointToCache(point: PointForecast | null) {
  try {
    if (point)
      localStorage.setItem(LS_POINT_FORECAST_KEY, JSON.stringify(point));
    else localStorage.removeItem(LS_POINT_FORECAST_KEY);
  } catch (err) {
    // Quota: the main forecast matters more; the point just isn't kept
    console.warn('[pointForecast] Could not cache my-location forecast', err);
  }
}

export function loadFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

export function saveFlag(key: string, value: boolean) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // ignore
  }
}
