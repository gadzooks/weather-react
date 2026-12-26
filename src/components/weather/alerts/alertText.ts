// alertText.ts
// The words on alert summary lines: "until Sat 6pm", "Winter Storm Warning,
// High Wind Watch", "2 areas: …". Pure functions, shared by the lists
// (AlertDetail, GridAlerts) and their lines.

import type {
  AlertAreaPart,
  AlertInterface,
} from '../../../interfaces/AlertInterface';
import { alertUntil } from '../../../utils/alertDays';
import { alertHazard, kindRank } from '../../../features/forecast/groupAlerts';
import { alertArea } from '../../../utils/parseAlertDescription';

/** Alerts by hazard, in list order: a Coastal Flood Warning, Watch and
 * Advisory are one */
function byHazard(alerts: AlertInterface[]): AlertInterface[][] {
  const hazards = new Map<string, AlertInterface[]>();
  alerts.forEach((alert) => {
    const key = alertHazard(alert);
    hazards.set(key, [...(hazards.get(key) ?? []), alert]);
  });
  return [...hazards.values()];
}

/** "Winter Storm Warning, High Wind Watch": each hazard once, by its most
 * serious kind */
export function hazardNames(alerts: AlertInterface[]): string {
  return byHazard(alerts)
    .map(
      (group) =>
        group.reduce((a, b) => (kindRank(b.event) < kindRank(a.event) ? b : a))
          .event,
    )
    .join(', ');
}

/** "until Sat 6pm", the latest end */
export function untilLatest(alerts: AlertInterface[]): string {
  return alertUntil(
    alerts.reduce((a, b) => (b.endsEpoch > a.endsEpoch ? b : a)),
  );
}

/** "until Sat 6pm · 3 alerts" (one alert: just when it ends) */
export function untilWithCount(alerts: AlertInterface[]): string {
  const until = untilLatest(alerts);
  return alerts.length > 1 ? `${until} · ${alerts.length} alerts` : until;
}

const AREAS_MAX = 110;

/**
 * "2 areas: Foothills and Valleys of Pierce County; Central King County"
 * (a leading "… of" both names share is said once), or the first and a count
 */
export function areasLine(areas: AlertAreaPart[]): string {
  const names = areas
    .map((a) => alertArea(a.description))
    .filter((n): n is string => !!n);
  const n = areas.length;
  if (!names.length) return `${n} areas`;
  const shared = names[0].match(/^.+? of /)?.[0];
  const all = names
    .map((name, i) =>
      i > 0 && shared && name.startsWith(shared)
        ? name.slice(shared.length)
        : name,
    )
    .join('; ');
  if (names.length === n && all.length <= AREAS_MAX) {
    return `${n} areas: ${all}`;
  }
  return `${n} areas, including ${names[0].replace(/, and more$/, '')}`;
}
