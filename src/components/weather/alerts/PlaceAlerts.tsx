// PlaceAlerts.tsx
// One place's alerts on their own, open in full with only its own area's
// text: what a place's bolt opens on the home grid and the date page. A
// tap on its line closes it; "All N weather alerts" goes back to the list.

import { useEffect, useRef } from 'react';
import type { AlertInterface } from '../../../interfaces/AlertInterface';
import type { LocationInterface } from '../../../interfaces/LocationInterface';
import { toSlug } from '../../../utils/slug';
import { AlertItem } from './AlertItem';
import { AlertLine, BackToTop, Bolt } from './AlertsBox';
import { untilWithCount } from './alertText';

/** The id of a place's alerts; its bolt links there */
export const placeAlertsId = (locationName: string) =>
  `alerts-for-${toSlug(locationName)}`;

/** A place and its alerts still in effect, in list order */
export interface PlaceWithAlerts {
  location: LocationInterface;
  alerts: AlertInterface[];
}

export function PlaceAlerts({
  place: { location, alerts },
  total,
  onClose,
  onAll,
  backToTop = false,
}: {
  place: PlaceWithAlerts;
  /** How many alerts the whole list has */
  total: number;
  onClose: () => void;
  /** Back to the whole list; left out when this place has them all */
  onAll?: () => void;
  backToTop?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Opened by a bolt elsewhere on the page: bring it into view
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: 'start' });
  }, []);

  return (
    <div className='alert-details alert-warning'>
      <div
        ref={ref}
        id={placeAlertsId(location.name)}
        className='alert alert-group'
      >
        {/* Tapping the place's line closes it */}
        <AlertLine
          icon={<Bolt />}
          title={location.description}
          expanded
          onClick={onClose}
        >
          <span className='till'>{untilWithCount(alerts)}</span>
        </AlertLine>
        <div className='alert-group__list'>
          {alerts.map((alert) => (
            <AlertItem
              key={alert.id}
              alert={alert}
              icon={null}
              showArea={false}
              place={location.name}
              startOpen
              ownAreaOnly
            />
          ))}
        </div>
      </div>
      {onAll && (
        <button type='button' className='place-alerts__all' onClick={onAll}>
          All {total} weather alerts
        </button>
      )}
      {backToTop && <BackToTop />}
    </div>
  );
}

export default PlaceAlerts;
