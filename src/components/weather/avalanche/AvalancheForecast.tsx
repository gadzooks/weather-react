// AvalancheForecast.tsx
// NWAC's avalanche forecast for the zones these places are in, at the top
// of the Trip Reports tab. One row per zone: the danger rating and NWAC's
// travel advice; a tap opens the bottom line, danger by elevation (today and
// tomorrow) and the avalanche problems. Nothing shows for places outside
// every zone, off season, or while it loads. Until the user agrees it is for
// information only (utils/avalancheConsent.ts), AvalancheConsentPrompt
// stands in for it, and no zone's forecast is fetched.

import { useEffect, useState } from 'react';
import {
  fetchAvalancheDetail,
  fetchAvalancheZones,
} from '../../../api/avalanche';
import {
  dangerName,
  forecastDayWord,
  forecastWeekdays,
  parseApiTime,
  zonesForPoints,
  type AvalancheDetail,
  type AvalancheZone,
  type Point,
} from '../../../utils/avalanche';
import { useAvalancheConsent } from '../../../utils/avalancheConsent';
import { AvalancheConsentPrompt } from './AvalancheConsent';
import './AvalancheForecast.scss';

function DangerChip({ level, short }: { level: number; short?: boolean }) {
  const rated = level >= 1 && level <= 5;
  if (!rated) {
    return <span className='danger-chip danger-chip--none'>No rating</span>;
  }
  return (
    <span className={`danger-chip danger-chip--${level}`}>
      {level}
      {short ? (
        <span className='visually-hidden'> {dangerName(level)}</span>
      ) : (
        ` ${dangerName(level)}`
      )}
    </span>
  );
}

const ELEVATIONS: { key: 'upper' | 'middle' | 'lower'; label: string }[] = [
  { key: 'upper', label: 'Above treeline' },
  { key: 'middle', label: 'Near treeline' },
  { key: 'lower', label: 'Below treeline' },
];

type Load<T> =
  { state: 'loading' } | { state: 'error' } | { state: 'done'; value: T };

/** Loads once per key; retry() asks again */
function useLoad<T>(load: () => Promise<T>, key: unknown) {
  const [state, setState] = useState<Load<T>>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setState({ state: 'loading' });
    load()
      .then((value) => live && setState({ state: 'done', value }))
      .catch(() => live && setState({ state: 'error' }));
    return () => {
      live = false;
    };
  }, [key, attempt]);
  return [state, () => setAttempt((n) => n + 1)] as const;
}

function ZoneDetail({ zone }: { zone: AvalancheZone }) {
  const [load, retry] = useLoad<AvalancheDetail>(
    () => fetchAvalancheDetail(zone.id),
    zone.id,
  );

  const nwacLink = (
    <a
      className='avy-zone__link'
      href={zone.link}
      target='_blank'
      rel='noreferrer'
    >
      Full forecast on NWAC ›
    </a>
  );

  if (load.state === 'loading') {
    return (
      <div className='avy-zone__detail'>
        <p className='avy-status' role='status'>
          Loading…
        </p>
      </div>
    );
  }
  if (load.state === 'error') {
    return (
      <div className='avy-zone__detail'>
        <p className='avy-status'>
          Couldn&apos;t load the details.{' '}
          <button type='button' className='avy-retry' onClick={retry}>
            Try again
          </button>
        </p>
        {nwacLink}
      </div>
    );
  }

  const { bottomLine, today, tomorrow, problems } = load.value;
  const [todayDay, nextDay] = forecastWeekdays(zone.end);
  return (
    <div className='avy-zone__detail'>
      {bottomLine && <p className='avy-zone__bottom-line'>{bottomLine}</p>}
      {today && (
        <table className='avy-bands'>
          <thead>
            <tr>
              <th scope='col'>
                <span className='visually-hidden'>Elevation</span>
              </th>
              <th scope='col'>{todayDay}</th>
              {tomorrow && <th scope='col'>{nextDay}</th>}
            </tr>
          </thead>
          <tbody>
            {ELEVATIONS.map(({ key, label }) => (
              <tr key={key}>
                <th scope='row'>{label}</th>
                <td>
                  <DangerChip level={today[key]} />
                </td>
                {tomorrow && (
                  <td>
                    <DangerChip level={tomorrow[key]} short />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {problems.length > 0 && (
        <p className='avy-zone__problems'>
          <span className='avy-zone__label'>Problems: </span>
          {problems.map((p) => `${p.name} (${p.likelihood})`).join(', ')}
        </p>
      )}
      {nwacLink}
    </div>
  );
}

function ZoneRow({ zone }: { zone: AvalancheZone }) {
  const [open, setOpen] = useState(false);
  return (
    <li className='avy-zone'>
      <button
        type='button'
        className='avy-zone__summary'
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className='avy-zone__head'>
          <DangerChip level={zone.dangerLevel} />
          <span className='avy-zone__name'>{zone.name}</span>
          <span className='avy-zone__toggle' aria-hidden='true'>
            {open ? '▴' : '▾'}
          </span>
        </span>
        {zone.travelAdvice && (
          <span className='avy-zone__advice'>{zone.travelAdvice}</span>
        )}
      </button>
      {open && <ZoneDetail zone={zone} />}
    </li>
  );
}

interface AvalancheForecastProps {
  /** The places shown: the zones they are in get a row */
  points: Point[];
}

function AvalancheForecast({ points }: AvalancheForecastProps) {
  const [load, retry] = useLoad(fetchAvalancheZones, 'zones');
  const consent = useAvalancheConsent();

  // Quiet while it loads: most of the time there's nothing for a city
  if (load.state === 'loading') return null;
  if (load.state === 'error') {
    // Not agreed yet: nothing to retry for
    if (!consent.shown) return null;
    return (
      <p className='avy-status avy-status--page'>
        Avalanche forecast didn&apos;t load.{' '}
        <button type='button' className='avy-retry' onClick={retry}>
          Try again
        </button>
      </p>
    );
  }

  const zones = zonesForPoints(load.value, points);
  if (zones.length === 0) return null;
  if (!consent.shown) return <AvalancheConsentPrompt />;

  // NWAC issues every zone together, so one day for all of them
  const now = new Date();
  const { end } = zones[0];
  const expired = parseApiTime(end).getTime() < now.getTime();

  return (
    <section className='avy' aria-labelledby='avy-title'>
      <h2 id='avy-title' className='avy__title'>
        Avalanche forecast
        <span className='avy__day'>
          {expired
            ? ' · out of date'
            : ` · ${forecastDayWord(end, now).replace(/^./, (c) => c.toUpperCase())}`}
        </span>
      </h2>
      <ul className='avy__zones'>
        {zones.map((zone) => (
          <ZoneRow key={zone.id} zone={zone} />
        ))}
      </ul>
      <p className='avy__credit'>
        From the{' '}
        <a href='https://nwac.us' target='_blank' rel='noreferrer'>
          Northwest Avalanche Center
        </a>
      </p>
      <p className='avy__disclaimer'>
        For information only, not a safety tool. Read NWAC&apos;s full forecast
        and decide for yourself; we accept no liability for any harm.
      </p>
    </section>
  );
}

export default AvalancheForecast;
