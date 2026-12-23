// passAlerts.ts
// WSDOT pass reports that change plans (chains required, closed; see
// utils/passStatus) become alerts on the locations that sit on the pass
// (model/passes PASS_BY_LOCATION). They are merged into the normalized
// forecast like weather alerts, so the grid letter, today's red flash and
// the alert lists all work unchanged. A pass report is about now: the alert
// covers today and ends at midnight. Merging is idempotent (any previous
// pass alerts are removed first).

import type { ForecastResponse } from '../../interfaces/ForecastResponseInterface';
import type { AlertInterface } from '../../interfaces/AlertInterface';
import type { PassCondition } from '../../interfaces/PassConditionInterface';
import { PASS_BY_LOCATION, passPage } from '../../model/passes';
import { passShortName, passStatus } from '../../utils/passStatus';

export const PASS_ALERT_PREFIX = 'wsdot:';

export const isPassAlertId = (id: string) => id.startsWith(PASS_ALERT_PREFIX);

/** The alert for a pass, or null when the report doesn't call for one */
export function passAlert(
  pass: PassCondition,
  now: Date = new Date(),
): AlertInterface | null {
  const status = passStatus(pass);
  if (!status.isAlert) return null;
  const note = status.note ? ` ${status.note}` : '';
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 0, 0);
  const updated = pass.updatedAt ? new Date(pass.updatedAt) : now;
  return {
    id: `${PASS_ALERT_PREFIX}${pass.id}`,
    event:
      status.level === 'closed'
        ? `${passShortName(pass.name)} closed`
        : `${passShortName(pass.name)}: chains required${note}`,
    headline: `${pass.name}: ${status.label}${note} (WSDOT)`,
    description: [...new Set([pass.roadCondition, ...restrictionLines(pass)])]
      .filter(Boolean)
      .join('\n'),
    link: passPage(pass.id),
    ends: endOfDay.toISOString(),
    endsEpoch: Math.floor(endOfDay.getTime() / 1000),
    onset: updated.toISOString(),
    onsetEpoch: Math.floor(updated.getTime() / 1000),
  };
}

/** "Eastbound: …" per direction, or one line when both say the same */
export function restrictionLines(pass: PassCondition): string[] {
  const texts = [...new Set(pass.restrictions.map((r) => r.text))];
  if (texts.length === 1 && pass.restrictions.length > 1) return texts;
  return pass.restrictions.map((r) =>
    r.direction ? `${r.direction}: ${r.text}` : r.text,
  );
}

/** The forecast with pass alerts merged in (or removed, for null) */
export function injectPassAlerts(
  forecast: ForecastResponse,
  passes: PassCondition[] | null | undefined,
  now: Date = new Date(),
): ForecastResponse {
  const byPassId = new Map<number, AlertInterface>();
  (passes || []).forEach((pass) => {
    const alert = passAlert(pass, now);
    if (alert) byPassId.set(pass.id, alert);
  });
  const hadAny = (forecast.allAlertIds || []).some(isPassAlertId);
  if (!hadAny && byPassId.size === 0) return forecast;

  const alertsById = Object.fromEntries(
    Object.entries(forecast.alertsById || {}).filter(
      ([id]) => !isPassAlertId(id),
    ),
  );
  byPassId.forEach((alert) => {
    alertsById[alert.id] = alert;
  });

  // Location alert ids live on the location entries inside regions
  const regionsById = Object.fromEntries(
    Object.entries(forecast.regions.byId).map(([regionId, region]) => [
      regionId,
      {
        ...region,
        locations: region.locations.map((loc) => {
          const kept = (loc.alertIds || []).filter((id) => !isPassAlertId(id));
          const passId = PASS_BY_LOCATION[loc.name];
          const alert = passId !== undefined ? byPassId.get(passId) : undefined;
          const alertIds = alert ? [...kept, alert.id] : kept;
          return loc.alertIds || alert ? { ...loc, alertIds } : loc;
        }),
      },
    ]),
  );

  return {
    ...forecast,
    regions: { ...forecast.regions, byId: regionsById },
    alertsById,
    allAlertIds: [
      ...(forecast.allAlertIds || []).filter((id) => !isPassAlertId(id)),
      ...[...byPassId.values()].map((alert) => alert.id),
    ],
  };
}
