// AlertLetter.tsx
// An alert's letter (A, B, …), linking to its summary on the same page.
// Letters come from the forecast's full alert list, so an alert has the same
// letter on every page. An alert that has ended shows no letter.

import type { MouseEvent } from 'react';
import type { AlertInterface } from '../../../interfaces/AlertInterface';
import { getAlertIconFromAllAlerts } from '../../../model/alert';
import { isAlertExpired } from '../../../utils/alertDays';
import { jumpToAlert } from '../../../utils/alertLink';

interface AlertLetterProps {
  alert: AlertInterface;
  /** Every alert id in the forecast, in order: decides the letter */
  allAlertIds: string[];
  now: number;
  className?: string;
}

function AlertLetter({
  alert,
  allAlertIds,
  now,
  className = 'alert-icon',
}: AlertLetterProps) {
  const letter = getAlertIconFromAllAlerts(allAlertIds, alert.id);
  if (!letter || isAlertExpired(alert, now)) return null;
  return (
    <a
      href={`#${alert.id}`}
      className={className}
      aria-label={`Alert ${letter}: ${alert.event}`}
      title={alert.event}
      // Rows open a page on tap; the letter only jumps to its alert, without
      // a router navigation (utils/alertLink)
      onClick={(e: MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
        jumpToAlert(alert.id);
      }}
    >
      {letter}
    </a>
  );
}

export default AlertLetter;

interface AlertMarkProps {
  /** The place's alerts, most serious first (the forecast's order) */
  alerts: AlertInterface[];
  now: number;
  /** Where it links: the id of the place's alerts in the list */
  target: string;
}

/**
 * The home grid's sign that a place has alerts: one red bolt, not a letter
 * per alert (a place in a storm had a column of eight). The tinted days say
 * when; a tap shows its alerts under the grid. Gone once they have all
 * ended.
 */
export function AlertMark({ alerts, now, target }: AlertMarkProps) {
  const active = alerts.filter((a) => !isAlertExpired(a, now));
  if (active.length === 0) return null;
  const names = [...new Set(active.map((a) => a.event))].join(', ');
  const count = active.length === 1 ? '1 alert' : `${active.length} alerts`;
  return (
    <a
      href={`#${target}`}
      className='alert-mark'
      aria-label={`${count}: ${names}`}
      title={names}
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
