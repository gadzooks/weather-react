// AlertLetter.tsx
// An alert's letter (A, B, …), linking to its summary on the same page.
// Letters come from the forecast's full alert list, so an alert has the same
// letter on every page. An alert that has ended shows its letter muted and
// struck through.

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
  if (!letter) return null;
  const expired = isAlertExpired(alert, now);
  return (
    <a
      href={`#${alert.id}`}
      className={`${className}${expired ? ` ${className}--expired` : ''}`}
      aria-label={`Alert ${letter}: ${alert.event}${expired ? ' (ended)' : ''}`}
      title={`${alert.event}${expired ? ' (ended)' : ''}`}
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
