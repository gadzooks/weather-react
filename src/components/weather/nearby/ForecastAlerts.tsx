// ForecastAlerts.tsx
// Alerts in the next-hours detail (Near me, today at a place), which shows
// them where they matter: one line under the headline ("Flood Watch until Thu
// 6pm", or "2 alerts until Thu 6pm") that jumps to the full alerts at the
// bottom of the page; the strip and the hour rows mark the hours they cover
// (PrecipStrip, HourTable).

import type { MouseEvent } from 'react';
import { format } from 'fecha';
import type { AlertInterface } from '../../../interfaces/AlertInterface';
import type { AlertsById } from '../../../interfaces/ForecastResponseInterface';
import { getAlertIconFromAllAlerts } from '../../../model/alert';
import {
  type AlertSpan,
  alertUntil,
  shortTime,
} from '../../../utils/alertDays';
import { jumpTo } from '../../../utils/alertLink';
import AlertDetail from '../alerts/AlertDetail';

/** The id of the full alerts at the bottom, for the summary to jump to */
export const FORECAST_ALERTS_ID = 'forecast-alerts';

function summaryText(spans: AlertSpan[]): string {
  if (spans.length === 1) {
    const { alert } = spans[0];
    const until = alertUntil(alert);
    return until ? `${alert.event} · ${until}` : alert.event;
  }
  const last = new Date(Math.max(...spans.map((s) => s.to)));
  return `${spans.length} alerts until ${format(last, 'ddd')} ${shortTime(last)}`;
}

interface AlertsSummaryProps {
  spans: AlertSpan[];
  letterIds: string[];
}

/** One line under the headline; nothing when no alert is in effect */
export function AlertsSummary({ spans, letterIds }: AlertsSummaryProps) {
  if (spans.length === 0) return null;
  const letters = spans
    .map((s) => getAlertIconFromAllAlerts(letterIds, s.alert.id))
    .filter(Boolean)
    .join(' ');
  return (
    <a
      className='nearby-alert-summary'
      href={`#${FORECAST_ALERTS_ID}`}
      onClick={(e: MouseEvent) => {
        e.preventDefault();
        jumpTo(FORECAST_ALERTS_ID);
      }}
    >
      {letters && (
        <span className='nearby-alert-summary__letters' aria-hidden='true'>
          {letters}
        </span>
      )}
      <span className='nearby-alert-summary__text'>{summaryText(spans)}</span>
      <span className='nearby-alert-summary__more'>
        Details <span aria-hidden='true'>↓</span>
      </span>
    </a>
  );
}

interface AlertsListProps {
  alerts: AlertInterface[];
  letterIds: string[];
  now: number;
}

/** The full alerts, at the bottom */
export function AlertsList({ alerts, letterIds, now }: AlertsListProps) {
  if (alerts.length === 0) return null;
  const alertsById = Object.fromEntries(
    alerts.map((a) => [a.id, a]),
  ) as AlertsById;
  return (
    <section
      id={FORECAST_ALERTS_ID}
      className='nearby-alerts'
      aria-labelledby={`${FORECAST_ALERTS_ID}-title`}
    >
      <h2 id={`${FORECAST_ALERTS_ID}-title`}>Alerts</h2>
      <AlertDetail
        alertsById={alertsById}
        allAlertIds={alerts.map((a) => a.id)}
        letterIds={letterIds}
        now={now}
      />
    </section>
  );
}
