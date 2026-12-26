// GridAlerts.tsx
// The home grid's alerts, by place in the grid's order so each is easy to
// match to its row: one line, "19 weather alerts · until Sun 4am", and a
// tap lists one row per place with alerts (its name, what they are, until
// when). A row opens that place's alerts, one place at a time; a place's
// bolt in the grid opens just its own.

import { useEffect, useState } from 'react';
import type { AlertInterface } from '../../../interfaces/AlertInterface';
import type { AlertsById } from '../../../interfaces/ForecastResponseInterface';
import type { LocationInterface } from '../../../interfaces/LocationInterface';
import type { RegionInterface } from '../../../interfaces/RegionInterface';
import { kindRank } from '../../../features/forecast/groupAlerts';
import { alertUntil, isAlertExpired } from '../../../utils/alertDays';
import { formatAlertExpiry } from '../../../utils/date';
import { onAlertLink } from '../../../utils/alertLink';
import { toSlug } from '../../../utils/slug';
import { AlertItem, AlertsBox, byHazardOf } from './AlertDetail';

export interface GridAlertsProps {
  /** The regions and places the grid shows, in its order */
  regions: { region: RegionInterface; locations: LocationInterface[] }[];
  alertsById: AlertsById | undefined;
  /** The alerts to list (all, or the filter's) */
  alertIds: string[];
  now: number;
}

/** The id of a place's row in the list; its bolt in the grid links there */
export const placeAlertsId = (locationName: string) =>
  `alerts-for-${toSlug(locationName)}`;

/** "Winter Storm Warning, High Wind Watch": each hazard once, by its most
 * serious kind still in effect */
function hazardNames(alerts: AlertInterface[], now: number): string {
  const active = alerts.filter((a) => !isAlertExpired(a, now));
  return byHazardOf(active.length ? active : alerts)
    .map(
      (group) =>
        group.reduce((a, b) => (kindRank(b.event) < kindRank(a.event) ? b : a))
          .event,
    )
    .join(', ');
}

/** "until Sat 6pm" for the latest end still to come, else when it ended */
function untilLine(alerts: AlertInterface[], now: number): string {
  const active = alerts.filter((a) => !isAlertExpired(a, now));
  const last = (active.length ? active : alerts).reduce((a, b) =>
    b.endsEpoch > a.endsEpoch ? b : a,
  );
  return active.length
    ? alertUntil(last)
    : (formatAlertExpiry(last.endsEpoch) ?? '');
}

function GridAlerts({ regions, alertsById, alertIds, now }: GridAlertsProps) {
  const listed = new Set(alertIds);
  const get = (ids: string[] | undefined) =>
    [...new Set(ids || [])]
      .filter((id) => listed.has(id))
      .map((id) => alertsById?.[id])
      .filter((a): a is AlertInterface => !!a);
  const alerts = get(alertIds);
  // Each place once, in the grid's order, with its alerts in list order
  const seen = new Set<string>();
  const places = regions
    .flatMap((r) => r.locations)
    .filter((l) => !seen.has(l.name) && seen.add(l.name))
    .map((location) => ({
      location,
      alerts: get(alertIds.filter((id) => location.alertIds?.includes(id))),
    }))
    .filter((p) => p.alerts.length > 0);

  const [open, setOpen] = useState(false);
  const [openPlace, setOpenPlace] = useState<string | null>(null);
  const [scrollTo, setScrollTo] = useState<string | null>(null);
  const placesKey = places.map((p) => p.location.name).join('\n');

  // A place's bolt: open the list at just that place's alerts
  useEffect(
    () =>
      onAlertLink((id) => {
        const name = placesKey.split('\n').find((n) => placeAlertsId(n) === id);
        if (!name) return;
        setOpen(true);
        setOpenPlace(name);
        setScrollTo(id);
      }),
    [placesKey],
  );
  useEffect(() => {
    if (!scrollTo) return;
    document.getElementById(scrollTo)?.scrollIntoView?.({ block: 'start' });
    setScrollTo(null);
  }, [scrollTo]);

  if (alerts.length === 0) return null;

  return (
    <AlertsBox
      alerts={alerts}
      now={now}
      open={open}
      onToggle={() => setOpen((v) => !v)}
      named={false}
      showBackToTop
    >
      {places.map(({ location, alerts: own }) => {
        const isOpen = openPlace === location.name;
        const ended = own.every((a) => isAlertExpired(a, now));
        return (
          <div
            key={location.name}
            id={placeAlertsId(location.name)}
            className={`alert grid-alerts__place${ended ? ' expired' : ''}`}
          >
            <button
              type='button'
              className='alert-summary'
              aria-expanded={isOpen}
              onClick={() => setOpenPlace(isOpen ? null : location.name)}
            >
              <span className='alert-text'>
                <span className='alert-event'>{location.description}</span>
                <span className='grid-alerts__names'>
                  {hazardNames(own, now)}
                </span>
                <span className='till'>
                  {untilLine(own, now)}
                  {own.length > 1 && ` · ${own.length} alerts`}
                </span>
              </span>
              <span className='alert-chevron' aria-hidden='true' />
            </button>
            {isOpen && (
              <div className='alert-group__list'>
                {own.map((alert) => (
                  <AlertItem
                    key={alert.id}
                    alert={alert}
                    icon={null}
                    now={now}
                    showBackToTop
                    showArea={false}
                    place={location.name}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </AlertsBox>
  );
}

export default GridAlerts;
