// alertDays.ts
// Which days a location's weather alerts cover: every day from today through
// the day it ends. An alert reads as "until Wed 6pm", so it marks today too,
// even when it takes effect later (its onset is not used for the days).
// Used by every view that marks (blinks) alert days. An alert that has
// ended no longer flashes; views show its letter or summary as expired.

import { useEffect, useState } from 'react';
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

/** The location's alerts that cover `date` (YYYY-MM-DD): any that end that day or later. */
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
      return date <= localDay(alert.endsEpoch);
    });
}

/** Whether the alert has ended (by `now`, in ms) */
export function isAlertExpired(
  alert: AlertInterface | undefined,
  now: number = Date.now(),
): boolean {
  return !!alert?.endsEpoch && alert.endsEpoch * 1000 <= now;
}

/**
 * For each date, whether any of the location's alerts that are still in
 * effect covers it: these days flash. Ended alerts don't.
 */
export function alertDayFlags(
  alertIds: string[] | undefined,
  alertsById: AlertsById | null | undefined,
  dates: string[],
  now: number = Date.now(),
): boolean[] {
  return dates.map((date) =>
    alertsForDate(alertIds, alertsById, date).some(
      (alert) => !isAlertExpired(alert, now),
    ),
  );
}

/**
 * The current time, updated when the next alert ends, so a view stops
 * flashing an alert (and shows it as expired) at that moment.
 */
export function useAlertClock(
  alertsById: AlertsById | null | undefined,
): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const nextEnd = Object.values(alertsById || {})
      .map((alert) => (alert?.endsEpoch || 0) * 1000)
      .filter((end) => end > now)
      .sort((a, b) => a - b)[0];
    if (!nextEnd) return undefined;
    // setTimeout tops out at ~24.8 days; wake up then and look again
    const delay = Math.min(nextEnd - now + 1000, 2 ** 31 - 1);
    const timer = setTimeout(() => setNow(Date.now()), delay);
    return () => clearTimeout(timer);
  }, [alertsById, now]);
  // Timers stall while a phone sleeps: catch up when the app comes back
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') setNow(Date.now());
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);
  return now;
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
