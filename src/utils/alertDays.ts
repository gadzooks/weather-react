// alertDays.ts
// Which days a location's weather alerts cover: every day from today through
// the day it ends. An alert reads as "until Wed 6pm", so it marks today too,
// even when it takes effect later (its onset is not used for the days).
// Used by every view that tints alert days. An alert that has ended is
// left out everywhere (`activeAlerts`, and `now` in the others).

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
  /** Given: leave out alerts that have ended by then (ms) */
  now?: number,
): AlertInterface[] {
  if (!alertIds?.length || !alertsById) return [];
  return alertIds
    .map((id) => alertsById[id])
    .filter((alert): alert is AlertInterface => {
      if (!alert?.endsEpoch) return false;
      if (now !== undefined && isAlertExpired(alert, now)) return false;
      return date <= localDay(alert.endsEpoch);
    });
}

/** The alerts with these ids that are still in effect at `now` (ms), in order */
export function activeAlerts(
  alertIds: string[] | undefined,
  alertsById: AlertsById | null | undefined,
  now: number,
): AlertInterface[] {
  return (alertIds ?? [])
    .map((id) => alertsById?.[id])
    .filter((a): a is AlertInterface => !!a && !isAlertExpired(a, now));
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
 * effect covers it: these days are tinted. Ended alerts don't count.
 */
export function alertDayFlags(
  alertIds: string[] | undefined,
  alertsById: AlertsById | null | undefined,
  dates: string[],
  now: number = Date.now(),
): boolean[] {
  return dates.map(
    (date) => alertsForDate(alertIds, alertsById, date, now).length > 0,
  );
}

/**
 * The current time, updated when the next alert ends, so a view drops an
 * alert (tint, letter, bolt, summary) at that moment.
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

/** "4pm", "6:30am" */
export function shortTime(date: Date): string {
  const hour = date.getHours();
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const minutes = date.getMinutes();
  return `${h12}${minutes ? `:${String(minutes).padStart(2, '0')}` : ''}${hour < 12 ? 'am' : 'pm'}`;
}

/** "until Thu 4pm" (a pass report: "WSDOT report 7:09pm") */
export function alertUntil(alert: AlertInterface): string {
  if (!alert.endsEpoch) return '';
  // A WSDOT pass report (features/forecast/passAlerts) has no end of its
  // own: say how fresh it is instead
  if (alert.id.startsWith('wsdot:') && alert.onsetEpoch) {
    return `WSDOT report ${shortTime(new Date(alert.onsetEpoch * 1000))}`;
  }
  const end = new Date(alert.endsEpoch * 1000);
  return `until ${format(end, 'ddd')} ${shortTime(end)}`;
}

/** When an alert is in effect, in ms: from its onset (or now, if the API
 * leaves it out) to its end */
export interface AlertSpan {
  alert: AlertInterface;
  from: number;
  to: number;
}

/** The alerts still in effect, with when they are, for hour-by-hour views
 * (Near me, today at a place) */
export function alertSpans(
  alerts: AlertInterface[] | undefined,
  now: number,
): AlertSpan[] {
  return (alerts ?? [])
    .filter((a) => a.endsEpoch && !isAlertExpired(a, now))
    .map((alert) => ({
      alert,
      from: alert.onsetEpoch ? alert.onsetEpoch * 1000 : now,
      to: alert.endsEpoch * 1000,
    }));
}

/** The spans that overlap [from, to) */
export const spansDuring = (spans: AlertSpan[], from: number, to: number) =>
  spans.filter((s) => s.from < to && s.to > from);
