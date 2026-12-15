// AlertDetail.tsx
// Weather alerts as a list of one-line summaries (icon, event, when it ends).
// Tap one to read the full text; it also opens when an alert link (#id)
// points at it. Used on every page that lists alerts.

import { useEffect, useState } from 'react';
import type { AlertsById } from '../../../interfaces/ForecastResponseInterface';
import type { AlertInterface } from '../../../interfaces/AlertInterface';
import { getAlertIconFromAllAlerts } from '../../../model/alert';
import { formatAlertExpiry } from '../../../utils/date';
import { alertUntil } from '../../../utils/alertDays';
import convertToSentence from '../../../utils/string';
import {
  parseAlertDescription,
  toTitleCase,
} from '../../../utils/parseAlertDescription';
import './AlertDetail.scss';

export interface AlertDetailProps {
  alertsById: AlertsById | undefined;
  allAlertIds: string[] | undefined;
  /** With more alerts than this, show one summary line that opens the list */
  groupAbove?: number;
}

function AlertBody({ alert }: { alert: AlertInterface }) {
  const parsed = parseAlertDescription(alert.description || '');
  return (
    <div className='alert-body'>
      {parsed ? (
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
      ) : (
        <div className='details'>
          {(alert.description || '')
            .toLocaleLowerCase()
            .split('\n')
            .map((line) => convertToSentence(line))
            .join('.')}
        </div>
      )}
      {alert.link && (
        <a
          className='alert-link'
          href={alert.link}
          target='_blank'
          rel='noreferrer'
        >
          Full alert at weather.gov
        </a>
      )}
    </div>
  );
}

function AlertItem({
  alert,
  icon,
}: {
  alert: AlertInterface;
  icon: string | null;
}) {
  const [open, setOpen] = useState(
    () => window.location.hash === `#${alert.id}`,
  );

  // An alert letter elsewhere on the page links here: open when followed
  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === `#${alert.id}`) setOpen(true);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [alert.id]);

  const isExpired =
    alert.endsEpoch != null && alert.endsEpoch * 1_000 < Date.now();
  // "until Thu 4pm" says when to plan around; "expired 2 hours ago" once over
  const expiry = isExpired
    ? formatAlertExpiry(alert.endsEpoch)
    : alertUntil(alert);

  return (
    <div className={`alert${isExpired ? ' expired' : ''}`} id={alert.id}>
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
        </span>
        <span className='alert-chevron' aria-hidden='true' />
      </button>
      {open && <AlertBody alert={alert} />}
    </div>
  );
}

function AlertDetail({
  alertsById,
  allAlertIds,
  groupAbove = Infinity,
}: AlertDetailProps) {
  const [groupOpen, setGroupOpen] = useState(false);
  const alerts = (allAlertIds || [])
    .map((id) => alertsById?.[id])
    .filter((a): a is AlertInterface => !!a);
  if (!allAlertIds || alerts.length === 0) return null;

  const list = alerts.map((alert) => (
    <AlertItem
      key={alert.id}
      alert={alert}
      icon={getAlertIconFromAllAlerts(allAlertIds, alert.id)}
    />
  ));
  if (alerts.length <= groupAbove) {
    return <div className='alert-details alert-warning'>{list}</div>;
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
