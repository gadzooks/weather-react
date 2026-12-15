// DayAlerts.tsx
// Weather alerts in effect for this location on this day, summarized at the
// top of the one-day page. Tap an alert to read the full text.

import { useState } from 'react';
import type { AlertInterface } from '../../../interfaces/AlertInterface';
import { alertUntil } from '../../../utils/alertDays';
import './DayAlerts.scss';

// NWS text is hard-wrapped; keep its paragraph breaks, join the rest
const unwrap = (text: string) => text.replace(/([^\n])\n(?!\n)/g, '$1 ');

function DayAlert({ alert }: { alert: AlertInterface }) {
  const [open, setOpen] = useState(false);

  return (
    <li className='day-alert'>
      <button
        type='button'
        className='day-alert__summary'
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <i className='wi wi-lightning day-alert__icon' aria-hidden='true' />
        <span className='day-alert__event'>{alert.event}</span>
        <span className='day-alert__until'>{alertUntil(alert)}</span>
        <span className='day-alert__chevron' aria-hidden='true'>
          {open ? '▾' : '▸'}
        </span>
      </button>
      {open && (
        <div className='day-alert__body'>
          {alert.headline && (
            <p className='day-alert__headline'>{alert.headline}</p>
          )}
          {alert.description && (
            <p className='day-alert__description'>
              {unwrap(alert.description)}
            </p>
          )}
          {alert.link && (
            <a
              className='day-alert__link'
              href={alert.link}
              target='_blank'
              rel='noreferrer'
            >
              Full alert at weather.gov
            </a>
          )}
        </div>
      )}
    </li>
  );
}

function DayAlerts({ alerts }: { alerts: AlertInterface[] }) {
  if (alerts.length === 0) return null;
  return (
    <ul
      className='day-alerts alert-for-this-day'
      aria-label={`${alerts.length} weather alert${alerts.length > 1 ? 's' : ''}`}
    >
      {alerts.map((alert) => (
        <DayAlert key={alert.id} alert={alert} />
      ))}
    </ul>
  );
}

export default DayAlerts;
