// AlertDetail.tsx
// Weather alerts as a list of one-line summaries (letter, event, when it
// ends, and its area when the list has the same event more than once: NWS
// issues one alert per group of zones, with its own details). Tap one to read the full text; it also opens when an alert letter
// (#id) points at it. Used on every page that lists alerts.

import { useEffect, useRef, useState } from 'react';
import type { AlertsById } from '../../../interfaces/ForecastResponseInterface';
import type { AlertInterface } from '../../../interfaces/AlertInterface';
import { getAlertIconFromAllAlerts } from '../../../model/alert';
import { formatAlertExpiry } from '../../../utils/date';
import { alertUntil, isAlertExpired } from '../../../utils/alertDays';
import { isPassAlertId } from '../../../features/forecast/passAlerts';
import { scrollToTop } from '../../../utils/useDayNavigation';
import { hashIs, onAlertLink } from '../../../utils/alertLink';
import convertToSentence from '../../../utils/string';
import {
  alertArea,
  parseAlertDescription,
  toTitleCase,
} from '../../../utils/parseAlertDescription';
import './AlertDetail.scss';

export interface AlertDetailProps {
  alertsById: AlertsById | undefined;
  allAlertIds: string[] | undefined;
  /**
   * Every alert id in the forecast, for the letters, so an alert has the
   * same letter here as on the grid. Defaults to allAlertIds.
   */
  letterIds?: string[];
  /** Current time (ms), for showing ended alerts; defaults to now */
  now?: number;
  /** Offer "Back to top" (the home grid, where alerts sit under the grid) */
  backToTop?: boolean;
  /** With more alerts than this, show one summary line that opens the list */
  groupAbove?: number;
}

/**
 * Scroll to the top of the page, and drop the #alert from the address so
 * tapping the same letter again opens and scrolls to it again.
 */
function backToTop() {
  const { pathname, search } = window.location;
  window.history.replaceState(window.history.state, '', pathname + search);
  scrollToTop();
}

function BackToTop() {
  return (
    <button type='button' className='alert-back-to-top' onClick={backToTop}>
      <span aria-hidden='true'>↑</span> Back to top
    </button>
  );
}

function AlertBody({
  alert,
  showBackToTop,
}: {
  alert: AlertInterface;
  showBackToTop: boolean;
}) {
  // WSDOT pass reports (features/forecast/passAlerts) are already plain
  // sentences, one per line; NWS text is ALL CAPS with * sections
  const isPass = isPassAlertId(alert.id);
  const parsed = isPass ? null : parseAlertDescription(alert.description || '');
  return (
    <div className='alert-body'>
      {isPass && (
        <div className='details'>
          {(alert.description || '').split('\n').map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}
      {!isPass && parsed && (
        <table className='alert-sections'>
          <tbody>
            {parsed.sections.map((section) => (
              <tr key={section.label}>
                <th className='section-label'>
                  {toTitleCase(section.label) === 'Additional Details'
                    ? 'Details'
                    : toTitleCase(section.label)}
                </th>
                <td className='section-content'>{section.content}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!isPass && !parsed && (
        <div className='details'>
          {(alert.description || '')
            .toLocaleLowerCase()
            .split('\n')
            .map((line) => convertToSentence(line))
            .join('.')}
        </div>
      )}
      <div className='alert-actions'>
        {alert.link && (
          <a
            className='alert-link'
            href={alert.link}
            target='_blank'
            rel='noreferrer'
          >
            {isPass ? 'Full report at WSDOT' : 'Full alert at weather.gov'}
          </a>
        )}
        {showBackToTop && <BackToTop />}
      </div>
    </div>
  );
}

function AlertItem({
  alert,
  icon,
  now,
  showBackToTop,
  showArea,
}: {
  alert: AlertInterface;
  icon: string | null;
  now: number;
  showBackToTop: boolean;
  /** Another alert in the list has the same event: say where this one is */
  showArea: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(() => hashIs(alert.id));

  // An alert letter elsewhere on the page links here: open when followed
  useEffect(
    () =>
      onAlertLink((id) => {
        if (id === alert.id) setOpen(true);
      }),
    [alert.id],
  );

  // Shown only now (a group just opened for this link): bring it into view
  useEffect(() => {
    if (hashIs(alert.id)) ref.current?.scrollIntoView?.({ block: 'start' });
  }, [alert.id]);

  const area =
    showArea && !isPassAlertId(alert.id) ? alertArea(alert.description) : null;
  const isExpired = isAlertExpired(alert, now);
  // "until Thu 4pm" says when to plan around; "expired 2 hours ago" once over
  const expiry = isExpired
    ? formatAlertExpiry(alert.endsEpoch)
    : alertUntil(alert);

  return (
    <div
      ref={ref}
      className={`alert${isExpired ? ' expired' : ''}`}
      id={alert.id}
    >
      <button
        type='button'
        className='alert-summary'
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className='alert-icon' aria-hidden='true'>
          {icon}
        </span>
        <span className='alert-text'>
          <span className='alert-event'>{alert.event}</span>
          {expiry && <span className='till'>{expiry}</span>}
          {area && <span className='alert-area'>{area}</span>}
        </span>
        <span className='alert-chevron' aria-hidden='true' />
      </button>
      {open && <AlertBody alert={alert} showBackToTop={showBackToTop} />}
    </div>
  );
}

function AlertDetail({
  alertsById,
  allAlertIds,
  letterIds,
  now = Date.now(),
  backToTop: showBackToTop = false,
  groupAbove = Infinity,
}: AlertDetailProps) {
  const alerts = (allAlertIds || [])
    .map((id) => alertsById?.[id])
    .filter((a): a is AlertInterface => !!a);
  const idsKey = alerts.map((a) => a.id).join('\n');
  const [groupOpen, setGroupOpen] = useState(() =>
    alerts.some((a) => hashIs(a.id)),
  );

  // A letter linking to an alert inside the closed group opens the group
  useEffect(() => {
    const ids = new Set(idsKey.split('\n'));
    return onAlertLink((id) => {
      if (ids.has(id)) setGroupOpen(true);
    });
  }, [idsKey]);

  if (!allAlertIds || alerts.length === 0) return null;

  const seen = new Set<string>();
  const repeated = new Set<string>();
  alerts.forEach(({ event }) => (seen.has(event) ? repeated : seen).add(event));
  const list = alerts.map((alert) => (
    <AlertItem
      key={alert.id}
      alert={alert}
      icon={getAlertIconFromAllAlerts(letterIds || allAlertIds, alert.id)}
      now={now}
      showBackToTop={showBackToTop}
      showArea={repeated.has(alert.event)}
    />
  ));
  if (alerts.length <= groupAbove) {
    return (
      <div className='alert-details alert-warning'>
        {list}
        {showBackToTop && <BackToTop />}
      </div>
    );
  }

  // Many alerts (often the same advisory for several zones): one line first
  const events = [...new Set(alerts.map((a) => a.event))].join(', ');
  return (
    <div className='alert-details alert-warning'>
      <div className='alert alert-group'>
        <button
          type='button'
          className='alert-summary'
          aria-expanded={groupOpen}
          onClick={() => setGroupOpen((v) => !v)}
        >
          <i className='wi wi-lightning alert-icon' aria-hidden='true' />
          <span className='alert-text'>
            <span className='alert-event'>{alerts.length} weather alerts</span>
            <span className='till'>{events}</span>
          </span>
          <span className='alert-chevron' aria-hidden='true' />
        </button>
        {groupOpen && <div className='alert-group__list'>{list}</div>}
      </div>
      {showBackToTop && <BackToTop />}
    </div>
  );
}

export default AlertDetail;
// "alerts": [
//     {
//       "event": "Avalanche Warning",
//       "headline": "Avalanche Warning issued April 17 at 11:39AM PDT  by NWS Seattle",
//       "description": "...THE NORTHWEST AVALANCHE CENTER HAS ISSUED A SPECIAL AVALANCHE\nBULLETIN...\n* WHAT..UNIQUELY DANGEROUS AVALANCHE CONDITIONS ARE EXPECTED DUE TO\nPROLONGED HOT AND SUNNY WEATHER. LARGE AND DESTRUCTIVE WET\nAVALANCHES COULD OCCUR.\n* WHERE...THE OLYMPIC MOUNTAINS AND WASHINGTON CASCADES FROM THE\nCOLUMBIA RIVER TO THE CANADIAN BORDER.\n* WHEN...IN EFFECT THROUGH SUN 1830 PDT.\n* IMPACTS...MULTIPLE DAYS OF ABOVE FREEZING TEMPERATURES AND\nCONTINUED FORECASTED HOT AND SUNNY WEATHER MAY PRODUCE A NATURAL\nSPRING AVALANCHE CYCLE. THIS COULD INCLUDE WET, HEAVY, AND\nPOTENTIALLY DESTRUCTIVE SLIDES THAT CROSS COMMON ROUTES.\nADDITIONALLY, TRAVELERS MAY EASILY TRIGGER AVALANCHES ON ANY STEEP\nOPEN SLOPES.\n* PRECAUTIONARY/PREPAREDNESS ACTIONS...PAY ATTENTION TO THE SLOPES\nABOVE YOU. LIMIT ANY TIME YOU SPEND NEAR AND UNDERNEATH STEEP AND\nHANGING SNOW, ESPECIALLY DURING THE HEAT OF THE DAY.\nCONSULT WWW.NWAC.US OR WWW.AVALANCHE.ORG FOR FURTHER INFORMATION.\nADDITIONAL INFORMATION... THIS BULLETIN DOES NOT APPLY TO SKI\nAREAS WHERE AVALANCHE MITIGATION MEASURES ARE PERFORMED.\nSIMILAR AVALANCHE DANGER MAY EXIST AT LOCATIONS OUTSIDE THE\nCOVERAGE AREA OF THIS OR ANY AVALANCHE CENTER.",
//       "ends": "2021-04-18T18:30:00",
//       "endsEpoch": 1618795800,
//       "id": "NOAA-NWS-ALERTS-WA12619ABCAC9C.AvalancheWarning.12619AD89588WA.SEWSABSEW.48f14a084d383b4e2e16869bf8a0f678",
//       "language": "en",
//       "link": "https://alerts.weather.gov/cap/wwacapget.php?x=NOAA-NWS-ALERTS-WA12619ABCAC9C.AvalancheWarning.12619AD89588WA.SEWSABSEW.48f14a084d383b4e2e16869bf8a0f678"
//     }
//   ],
