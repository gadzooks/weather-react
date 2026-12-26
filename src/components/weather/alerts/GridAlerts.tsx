// GridAlerts.tsx
// The full home grid's alerts, in the grid's own order so they are easy to
// match to its rows: one line, "19 weather alerts · until Sun 4am", and a
// tap lists one row per region with alerts: its name, what they are (each
// hazard once, by its most serious kind) and its places. A row opens the
// region's own grid, whose places' pages have the details. A place's bolt
// in the grid opens this list at its region.

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { AlertInterface } from '../../../interfaces/AlertInterface';
import type { AlertsById } from '../../../interfaces/ForecastResponseInterface';
import type { LocationInterface } from '../../../interfaces/LocationInterface';
import type { RegionInterface } from '../../../interfaces/RegionInterface';
import { kindRank } from '../../../features/forecast/groupAlerts';
import { alertUntil, isAlertExpired } from '../../../utils/alertDays';
import { formatAlertExpiry } from '../../../utils/date';
import { onAlertLink } from '../../../utils/alertLink';
import { regionPath, regionSlug } from '../../../utils/region';
import AlertDetail, { AlertsBox, byHazardOf } from './AlertDetail';

const PLACES_SHOWN = 3;

export interface GridAlertsProps {
  /** The regions and places the grid shows, in its order */
  regions: { region: RegionInterface; locations: LocationInterface[] }[];
  alertsById: AlertsById | undefined;
  /** The alerts to list (all, or the filter's) */
  alertIds: string[];
  now: number;
}

const rowId = (regionName: string) => `alerts-${regionSlug(regionName)}`;

function GridAlerts({ regions, alertsById, alertIds, now }: GridAlertsProps) {
  const navigate = useNavigate();
  const listed = new Set(alertIds);
  const get = (ids: string[] | undefined) =>
    [...new Set(ids || [])]
      .filter((id) => listed.has(id))
      .map((id) => alertsById?.[id])
      .filter((a): a is AlertInterface => !!a);
  const alerts = get(alertIds);
  const rows = regions
    .map(({ region, locations }) => {
      const places = locations.filter((l) => get(l.alertIds).length > 0);
      const ids = alertIds.filter((id) =>
        places.some((l) => l.alertIds?.includes(id)),
      );
      return { region, places, alerts: get(ids) };
    })
    .filter((r) => r.alerts.length > 0);

  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const rowsKey = rows
    .map((r) => `${r.region.name}:${r.alerts.map((a) => a.id).join(',')}`)
    .join('\n');

  // A place's bolt links to its first alert: open at its region's row
  useEffect(
    () =>
      onAlertLink((id) => {
        const row = rowsKey.split('\n').find((r) =>
          r
            .slice(r.indexOf(':') + 1)
            .split(',')
            .includes(id),
        );
        if (!row) return;
        setOpen(true);
        setTarget(row.slice(0, row.indexOf(':')));
      }),
    [rowsKey],
  );
  useEffect(() => {
    if (!target) return;
    document
      .getElementById(rowId(target))
      ?.scrollIntoView?.({ block: 'center' });
    setTarget(null);
  }, [target]);

  if (alerts.length === 0) return null;
  // One alert: just that alert
  if (alerts.length === 1) {
    return (
      <AlertDetail
        alertsById={alertsById}
        allAlertIds={[alerts[0].id]}
        now={now}
        backToTop
        byHazard
      />
    );
  }

  return (
    <AlertsBox
      alerts={alerts}
      now={now}
      open={open}
      onToggle={() => setOpen((v) => !v)}
      named={false}
      showBackToTop
    >
      {rows.map(({ region, places, alerts: own }) => {
        const active = own.filter((a) => !isAlertExpired(a, now));
        const last = (active.length ? active : own).reduce((a, b) =>
          b.endsEpoch > a.endsEpoch ? b : a,
        );
        const names = byHazardOf(active.length ? active : own)
          .map(
            (group) =>
              group.reduce((a, b) =>
                kindRank(b.event) < kindRank(a.event) ? b : a,
              ).event,
          )
          .join(', ');
        const shown = places.slice(0, PLACES_SHOWN).map((l) => l.description);
        const more = places.length - shown.length;
        return (
          <div
            key={region.name}
            id={rowId(region.name)}
            className={`alert grid-alerts__region${active.length ? '' : ' expired'}`}
          >
            <button
              type='button'
              className='alert-summary'
              onClick={() => navigate(regionPath(region.name))}
            >
              <span className='alert-text'>
                <span className='alert-event'>{region.description}</span>
                <span className='grid-alerts__names'>{names}</span>
                <span className='till'>
                  {active.length
                    ? alertUntil(last)
                    : formatAlertExpiry(last.endsEpoch)}
                  {' · '}
                  {shown.join(', ')}
                  {more > 0 && ` and ${more} more`}
                </span>
              </span>
              <span className='grid-alerts__go' aria-hidden='true'>
                ›
              </span>
            </button>
          </div>
        );
      })}
    </AlertsBox>
  );
}

export default GridAlerts;
