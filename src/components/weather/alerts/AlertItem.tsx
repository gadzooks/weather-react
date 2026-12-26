// AlertItem.tsx
// One alert as a summary line (letter, event, until when, and where) that
// opens to its text. NWS issues one alert per group of zones: the store
// makes one alert of them with `areas` (features/forecast/groupAlerts),
// summed up here as "2 areas: …", or on a place's page as just its own
// area. It also opens when an alert letter (#id) elsewhere on the page
// points at it. Ended alerts never get here: the lists leave them out.

import { useEffect, useRef, useState } from 'react';
import type { AlertInterface } from '../../../interfaces/AlertInterface';
import { alertUntil } from '../../../utils/alertDays';
import { isPassAlertId } from '../../../features/forecast/passAlerts';
import { alertAreas } from '../../../features/forecast/groupAlerts';
import { hashIs, useAlertLink } from '../../../utils/alertLink';
import { alertArea } from '../../../utils/parseAlertDescription';
import { AlertBody, AreasBody } from './AlertBody';
import { AlertLine } from './AlertsBox';
import { areasLine } from './alertText';

export interface AlertItemProps {
  alert: AlertInterface;
  /** Its letter; null for none (the home grid has no letters) */
  icon: string | null;
  /** Another alert in the list has the same event: say where this one is */
  showArea: boolean;
  /** The place whose page this is (location name): its own area first */
  place?: string;
  /** Show the full text from the start */
  startOpen?: boolean;
  /** Only the place's own area's text (the home grid's one place) */
  ownAreaOnly?: boolean;
}

export function AlertItem({
  alert,
  icon,
  showArea,
  place,
  startOpen = false,
  ownAreaOnly = false,
}: AlertItemProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(() => startOpen || hashIs(alert.id));

  // An alert letter elsewhere on the page links here: open when followed
  useAlertLink((id) => {
    if (id === alert.id) setOpen(true);
  });

  // Shown only now (a group just opened for this link): bring it into view
  useEffect(() => {
    if (hashIs(alert.id)) ref.current?.scrollIntoView?.({ block: 'start' });
  }, [alert.id]);

  const areas = alertAreas(alert, place);
  // The place's own area comes first (alertAreas): on its page, name only it
  const own = !!(areas && place && areas[0].locations.includes(place));
  let area: string | null = null;
  if (areas) {
    area = own ? alertArea(areas[0].description) : areasLine(areas);
  } else if (showArea && !isPassAlertId(alert.id)) {
    area = alertArea(alert.description);
  }

  let body = null;
  if (open && areas && !(own && ownAreaOnly)) {
    body = <AreasBody areas={areas} />;
  } else if (open) {
    body = (
      <AlertBody
        alert={
          areas
            ? {
                ...alert,
                description: areas[0].description,
                link: areas[0].link,
              }
            : alert
        }
      />
    );
  }

  return (
    <div ref={ref} className='alert' id={alert.id}>
      <AlertLine
        icon={
          icon && (
            <span className='alert-icon' aria-hidden='true'>
              {icon}
            </span>
          )
        }
        title={alert.event}
        expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className='till'>{alertUntil(alert)}</span>
        {area && <span className='alert-area'>{area}</span>}
      </AlertLine>
      {body}
    </div>
  );
}

export default AlertItem;
