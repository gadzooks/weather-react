// GridAlerts.tsx
// The home grid's alerts, one place at a time: one line, "19 weather
// alerts · until Sun 4am", whose tap lists the places with alerts in the
// grid's order. A place (from that list, or its bolt in the grid) shows
// only its own alerts, in full, with a way back to all of them.

import { useEffect, useState } from 'react';
import type { AlertsById } from '../../../interfaces/ForecastResponseInterface';
import type { LocationInterface } from '../../../interfaces/LocationInterface';
import type { RegionInterface } from '../../../interfaces/RegionInterface';
import { activeAlerts } from '../../../utils/alertDays';
import { useAlertLink } from '../../../utils/alertLink';
import { AlertLine, AlertsBox } from './AlertsBox';
import { hazardNames, untilWithCount } from './alertText';
import {
  PlaceAlerts,
  placeAlertsId,
  type PlaceWithAlerts,
} from './PlaceAlerts';

export interface GridAlertsProps {
  /** The regions and places the grid shows, in its order */
  regions: { region: RegionInterface; locations: LocationInterface[] }[];
  alertsById: AlertsById | undefined;
  /** The alerts to list (all, or the filter's) */
  alertIds: string[];
  now: number;
}

function GridAlerts({ regions, alertsById, alertIds, now }: GridAlertsProps) {
  // Ended alerts go (useAlertClock re-renders the grid when one ends)
  const alerts = activeAlerts([...new Set(alertIds)], alertsById, now);
  // Each place once, in the grid's order, with its alerts in list order
  const seen = new Set<string>();
  const places: PlaceWithAlerts[] = regions
    .flatMap((r) => r.locations)
    .filter((l) => !seen.has(l.name) && seen.add(l.name))
    .map((location) => ({
      location,
      alerts: alerts.filter((a) => location.alertIds?.includes(a.id)),
    }))
    .filter((p) => p.alerts.length > 0);

  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [scrollTo, setScrollTo] = useState<string | null>(null);

  // A place's bolt: just that place's alerts
  useAlertLink((id) => {
    const place = places.find((p) => placeAlertsId(p.location.name) === id);
    if (place) setSelected(place.location.name);
  });
  useEffect(() => {
    if (!scrollTo) return;
    document.getElementById(scrollTo)?.scrollIntoView?.({ block: 'start' });
    setScrollTo(null);
  }, [scrollTo]);

  if (alerts.length === 0) return null;

  const place = places.find((p) => p.location.name === selected);
  if (place) {
    return (
      <PlaceAlerts
        key={place.location.name}
        place={place}
        total={alerts.length}
        onClose={() => setSelected(null)}
        onAll={
          places.length > 1
            ? () => {
                setSelected(null);
                setOpen(true);
                setScrollTo('grid-alerts');
              }
            : undefined
        }
        backToTop
      />
    );
  }

  return (
    <div id='grid-alerts'>
      <AlertsBox
        alerts={alerts}
        open={open}
        onToggle={() => setOpen((v) => !v)}
        named={false}
        showBackToTop
      >
        {places.map(({ location, alerts: own }) => (
          <div key={location.name} className='alert grid-alerts__place'>
            <AlertLine
              title={location.description}
              onClick={() => setSelected(location.name)}
            >
              <span className='grid-alerts__names'>{hazardNames(own)}</span>
              <span className='till'>{untilWithCount(own)}</span>
            </AlertLine>
          </div>
        ))}
      </AlertsBox>
    </div>
  );
}

export default GridAlerts;
