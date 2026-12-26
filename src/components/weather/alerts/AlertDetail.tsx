// AlertDetail.tsx
// A page's weather alerts as a list of one-line summaries (AlertItem), each
// opening to its text. With more than `groupAbove` of them they fold into
// one line, "3 weather alerts · until Sat 6pm" over what they are
// (AlertsBox). Used by the date, location and location-day pages and at the
// bottom of Near me; the home grid has its own (GridAlerts). Rows mark
// alerts with a bolt (AlertMark) that links here: to the box
// (PAGE_ALERTS_ID), an alert, or on the date page a place's alerts on
// their own (PlaceAlerts). Letters only where the hours carry them (Near
// me).

import { useState } from 'react';
import type { AlertInterface } from '../../../interfaces/AlertInterface';
import { alertLetter } from '../../../model/alert';
import { isAlertExpired } from '../../../utils/alertDays';
import { hashIs, useAlertLink } from '../../../utils/alertLink';
import { AlertItem } from './AlertItem';
import { AlertsBox } from './AlertsBox';
import {
  PlaceAlerts,
  placeAlertsId,
  type PlaceWithAlerts,
} from './PlaceAlerts';

/** The id of a page's alerts; a table row's bolt links here to open them */
export const PAGE_ALERTS_ID = 'page-alerts';

export interface AlertDetailProps {
  /** The alerts to list, in order; ended ones are left out */
  alerts: AlertInterface[];
  /**
   * Every alert id in the forecast, for letters (A, B, …), where the page
   * marks hours with them (Near me). Left out: no letters.
   */
  letterIds?: string[];
  /** Current time (ms), for leaving out ended alerts (useAlertClock) */
  now: number;
  /** With more alerts than this, show one summary line that opens the list */
  groupAbove?: number;
  /** The place whose page this is (location name): its own area first */
  place?: string;
  /** The places on the page with alerts (date page): a place's bolt shows
   * just its own alerts */
  places?: PlaceWithAlerts[];
}

function AlertDetail({
  alerts: given,
  letterIds,
  now,
  groupAbove = Infinity,
  place,
  places,
}: AlertDetailProps) {
  const alerts = given.filter((a) => !isAlertExpired(a, now));
  const [groupOpen, setGroupOpen] = useState(() =>
    alerts.some((a) => hashIs(a.id)),
  );

  const [selected, setSelected] = useState<string | null>(null);

  // A bolt (or letter) linking here: open the group, or show its place
  useAlertLink((id) => {
    if (id === PAGE_ALERTS_ID || alerts.some((a) => a.id === id)) {
      setSelected(null);
      setGroupOpen(true);
    }
    const linked = places?.find((p) => placeAlertsId(p.location.name) === id);
    if (linked) setSelected(linked.location.name);
  });

  if (alerts.length === 0) return null;

  const shown = places?.find((p) => p.location.name === selected);
  if (shown) {
    return (
      <PlaceAlerts
        key={shown.location.name}
        place={shown}
        total={alerts.length}
        onClose={() => setSelected(null)}
        onAll={
          shown.alerts.length < alerts.length
            ? () => {
                setSelected(null);
                setGroupOpen(true);
              }
            : undefined
        }
      />
    );
  }
  const seen = new Set<string>();
  const repeated = new Set<string>();
  alerts.forEach(({ event }) => (seen.has(event) ? repeated : seen).add(event));
  const list = alerts.map((alert) => (
    <AlertItem
      key={alert.id}
      alert={alert}
      icon={letterIds ? alertLetter(letterIds, alert.id) : null}
      showArea={repeated.has(alert.event)}
      place={place}
    />
  ));

  if (alerts.length <= groupAbove) {
    return (
      <div id={PAGE_ALERTS_ID} className='alert-details alert-warning'>
        {list}
      </div>
    );
  }
  return (
    <AlertsBox
      id={PAGE_ALERTS_ID}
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
