// dedupeAlerts.ts
// The same NWS alert can reach the forecast more than once under different
// ids: the API gets alerts per location, and NWS issues one copy per forecast
// zone, and "My location" adds its own copies (pointForecast.ts). Shown as
// is, the grid lists "High Wind Watch" two or three times with different
// letters. This keeps one: the first in allAlertIds (so the main forecast's
// id, and its letter, win over "My location"'s), and points every location
// that had a copy at it.
//
// Two alerts are the same when the event, the end and the text match
// (whitespace and case aside). An update with new text is a different alert
// and stays.

import type { AlertInterface } from '../../interfaces/AlertInterface';
import type { ForecastResponse } from '../../interfaces/ForecastResponseInterface';

const sameText = (text: string | undefined) =>
  (text || '').replace(/\s+/g, ' ').trim().toLowerCase();

const alertKey = (alert: AlertInterface) =>
  [alert.event, alert.endsEpoch, sameText(alert.description)].join('\u0000');

export function dedupeAlerts(forecast: ForecastResponse): ForecastResponse {
  const ids = forecast.allAlertIds || [];
  const byId = forecast.alertsById || {};
  const firstOfKey = new Map<string, string>();
  // A duplicate's id → the id kept
  const keptAs = new Map<string, string>();
  ids.forEach((id) => {
    const alert = byId[id];
    if (!alert) return;
    const key = alertKey(alert);
    const first = firstOfKey.get(key);
    if (first === undefined) firstOfKey.set(key, id);
    else keptAs.set(id, first);
  });
  if (keptAs.size === 0) return forecast;

  const remap = (alertIds: string[] | undefined) =>
    alertIds && [...new Set(alertIds.map((id) => keptAs.get(id) ?? id))];
  const regionsById = Object.fromEntries(
    Object.entries(forecast.regions.byId).map(([key, region]) => [
      key,
      region.locations
        ? {
            ...region,
            locations: region.locations.map((loc) =>
              loc.alertIds ? { ...loc, alertIds: remap(loc.alertIds) } : loc,
            ),
          }
        : region,
    ]),
  );
  const locationsById = Object.fromEntries(
    Object.entries(forecast.locations.byId).map(([key, loc]) => [
      key,
      loc.alertIds ? { ...loc, alertIds: remap(loc.alertIds) } : loc,
    ]),
  );
  return {
    ...forecast,
    regions: { ...forecast.regions, byId: regionsById },
    locations: { ...forecast.locations, byId: locationsById },
    alertsById: Object.fromEntries(
      Object.entries(byId).filter(([id]) => !keptAs.has(id)),
    ),
    allAlertIds: ids.filter((id) => !keptAs.has(id)),
  };
}

export default dedupeAlerts;
