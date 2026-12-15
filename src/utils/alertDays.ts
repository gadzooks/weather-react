// alertDays.ts
// Which days a location's weather alerts cover: from the day it takes effect
// (or today, when the onset is unknown) through the day it ends.
// Used by every view that marks (blinks) alert days.

import { format } from 'fecha';
import type {
  AlertsById,
  RegionsById,
} from '../interfaces/ForecastResponseInterface';
import type { AlertInterface } from '../interfaces/AlertInterface';

const localDay = (epoch: number) =>
  format(new Date(epoch * 1000), 'YYYY-MM-DD');

/**
 * A location's alert ids. The API attaches them to the location entries
 * inside each region, not to `locations.byId`.
 */
export function locationAlertIds(
  regions: RegionsById | undefined,
  locationName: string | undefined,
): string[] {
  if (!regions || !locationName) return [];
  const ids = new Set<string>();
  regions.allIds.forEach((regionId) => {
    regions.byId[regionId]?.locations?.forEach((loc) => {
      if (loc.name === locationName) loc.alertIds?.forEach((id) => ids.add(id));
    });
  });
  return [...ids];
}

/** The location's alerts that are in effect on `date` (YYYY-MM-DD). */
export function alertsForDate(
  alertIds: string[] | undefined,
  alertsById: AlertsById | null | undefined,
  date: string,
): AlertInterface[] {
  if (!alertIds?.length || !alertsById) return [];
  return alertIds
    .map((id) => alertsById[id])
    .filter((alert): alert is AlertInterface => {
      if (!alert?.endsEpoch) return false;
      if (date > localDay(alert.endsEpoch)) return false;
      return !alert.onsetEpoch || date >= localDay(alert.onsetEpoch);
    });
}

/** For each date, whether any of the location's alerts covers it. */
export function alertDayFlags(
  alertIds: string[] | undefined,
  alertsById: AlertsById | null | undefined,
  dates: string[],
): boolean[] {
  return dates.map(
    (date) => alertsForDate(alertIds, alertsById, date).length > 0,
  );
}

/** "until Thu 4pm" */
export function alertUntil(alert: AlertInterface): string {
  if (!alert.endsEpoch) return '';
  const end = new Date(alert.endsEpoch * 1000);
  const hour = end.getHours();
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const minutes = end.getMinutes();
  const time = `${h12}${minutes ? `:${String(minutes).padStart(2, '0')}` : ''}${hour < 12 ? 'am' : 'pm'}`;
  return `until ${format(end, 'ddd')} ${time}`;
}
