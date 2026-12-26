// AlertMark.tsx
// A row's sign that alerts cover it: one red bolt, not a letter per alert
// (a place in a storm had a column of eight). Used by the home grid (one
// per place), the date page (one per place that day) and the location
// page's table (one per day). The tint and the alerts box say what and
// when; a tap jumps to them in place.

import type { MouseEvent } from 'react';
import type { AlertInterface } from '../../../interfaces/AlertInterface';
import { jumpToAlert } from '../../../utils/alertLink';

interface AlertMarkProps {
  /** The row's alerts still in effect (activeAlerts), most serious first */
  alerts: AlertInterface[];
  /** Where it links: a place's alerts (placeAlertsId), an alert's id, or
   * the page's alerts box (PAGE_ALERTS_ID) */
  target: string;
}

/** One red bolt; nothing once the row's alerts have all ended */
export function AlertMark({ alerts, target }: AlertMarkProps) {
  if (alerts.length === 0) return null;
  const names = [...new Set(alerts.map((a) => a.event))].join(', ');
  const count = alerts.length === 1 ? '1 alert' : `${alerts.length} alerts`;
  return (
    <a
      href={`#${target}`}
      className='alert-mark'
      aria-label={`${count}: ${names}`}
      title={names}
      // Rows open a page on tap; the bolt only jumps to the alerts, without
      // a router navigation (utils/alertLink)
      onClick={(e: MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
        jumpToAlert(target);
      }}
    >
      <i className='wi wi-lightning' aria-hidden='true' />
    </a>
  );
}

export default AlertMark;
