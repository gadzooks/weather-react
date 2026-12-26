// AlertDetail.tsx
// A page's weather alerts as a list of one-line summaries (AlertItem), each
// opening to its text. With more than `groupAbove` of them they fold into
// one line, "3 weather alerts · until Sat 6pm" over what they are
// (AlertsBox). Used by the date, location and location-day pages and at the
// bottom of Near me; the home grid has its own (GridAlerts).

import { useState } from 'react';
import type { AlertInterface } from '../../../interfaces/AlertInterface';
import { alertLetter } from '../../../model/alert';
import { isAlertExpired } from '../../../utils/alertDays';
import { hashIs, useAlertLink } from '../../../utils/alertLink';
import { AlertItem } from './AlertItem';
import { AlertsBox } from './AlertsBox';

export interface AlertDetailProps {
  /** The alerts to list, in order; ended ones are left out */
  alerts: AlertInterface[];
  /**
   * Every alert id in the forecast, for the letters, so an alert has the
   * same letter here as on other pages. Defaults to the alerts' own ids.
   */
  letterIds?: string[];
  /** Current time (ms), for leaving out ended alerts (useAlertClock) */
  now: number;
  /** With more alerts than this, show one summary line that opens the list */
  groupAbove?: number;
  /** The place whose page this is (location name): its own area first */
  place?: string;
}

function AlertDetail({
  alerts: given,
  letterIds,
  now,
  groupAbove = Infinity,
  place,
}: AlertDetailProps) {
  const alerts = given.filter((a) => !isAlertExpired(a, now));
  const [groupOpen, setGroupOpen] = useState(() =>
    alerts.some((a) => hashIs(a.id)),
  );

  // A letter linking to an alert inside the closed group opens the group
  useAlertLink((id) => {
    if (alerts.some((a) => a.id === id)) setGroupOpen(true);
  });

  if (alerts.length === 0) return null;

  const letters = letterIds ?? given.map((a) => a.id);
  const seen = new Set<string>();
  const repeated = new Set<string>();
  alerts.forEach(({ event }) => (seen.has(event) ? repeated : seen).add(event));
  const list = alerts.map((alert) => (
    <AlertItem
      key={alert.id}
      alert={alert}
      icon={alertLetter(letters, alert.id)}
      showArea={repeated.has(alert.event)}
      place={place}
    />
  ));

  if (alerts.length <= groupAbove) {
    return <div className='alert-details alert-warning'>{list}</div>;
  }
  return (
    <AlertsBox
      alerts={alerts}
      open={groupOpen}
      onToggle={() => setGroupOpen((v) => !v)}
      named
    >
      {list}
    </AlertsBox>
  );
}

export default AlertDetail;
