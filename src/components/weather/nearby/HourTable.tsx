// HourTable.tsx
// The next 48 hours, one row per hour, grouped by day. For the first 24 a tap
// on the row opens its 15-minute steps.

import { Fragment, useState } from 'react';
import { format } from 'fecha';
import type {
  NearbyForecast,
  NearbyHour,
} from '../../../features/nearby/nearbyForecast';
import classify from '../../../utils/dayCondition';
import { shortTime } from '../../../utils/alertDays';
import {
  type TimelineStep,
  hourCondition,
  looksLikeSnow,
  stepLabel,
} from '../../../utils/nowcast';

const HOUR = 60 * 60 * 1000;
const MAX_HOURS = 48;
/** As on the grid: a small chance isn't worth a number */
const CHANCE_SHOWN = 30;

function Amount({ precip, snow }: { precip: number; snow: number }) {
  if (snow > 0) {
    return (
      <span className='is-snow'>{snow < 0.1 ? '<0.1' : snow.toFixed(1)}"</span>
    );
  }
  return precip >= 0.005 ? (
    <span className='is-rain'>{precip.toFixed(2)}"</span>
  ) : null;
}

const localDay = (t: number) => format(new Date(t), 'YYYY-MM-DD');
const isWeekend = (t: number) => [0, 6].includes(new Date(t).getDay());

interface SunEvent {
  name: 'Sunrise' | 'Sunset';
  at: number;
}

/** The sunrise or sunset within an hour, if there is one */
function sunEvent(f: NearbyForecast, start: number): SunEvent | null {
  const inHour = (t: number) => t >= start && t < start + HOUR;
  const rise = f.sunrises.find(inHour);
  if (rise !== undefined) return { name: 'Sunrise', at: rise };
  const set = f.sunsets.find(inHour);
  return set === undefined ? null : { name: 'Sunset', at: set };
}

const sunLabel = (sun: SunEvent) =>
  `${sun.name.toLowerCase()} ${shortTime(new Date(sun.at))}`;

/** Icon and time under the hour, which already says am or pm */
function SunTime({ sun }: { sun: SunEvent }) {
  return (
    <small className='nearby-hours__sun' role='img' aria-label={sunLabel(sun)}>
      <i className={`wi wi-${sun.name.toLowerCase()}`} aria-hidden='true' />
      {format(new Date(sun.at), 'h:mm')}
    </small>
  );
}

function amountHeading(hours: NearbyHour[]): string {
  const snow = hours.some((h) => h.snow > 0);
  const rain = hours.some((h) => h.snow === 0 && h.precip >= 0.005);
  if (snow && rain) return 'Precip';
  return snow ? 'Snow' : 'Rain';
}

interface HourTableProps {
  forecast: NearbyForecast;
  steps: TimelineStep[];
  now: number;
}

function HourTable({ forecast, steps, now }: HourTableProps) {
  const [open, setOpen] = useState<number | null>(null);
  const hours = forecast.hours
    .filter((h) => h.start + HOUR > now)
    .slice(0, MAX_HOURS);

  return (
    <table className='nearby-hours'>
      <thead>
        <tr>
          <th scope='col'>Time</th>
          <th scope='col'>Weather</th>
          <th scope='col'>Temp</th>
          <th scope='col'>{amountHeading(hours)}</th>
          <th scope='col'>Gust</th>
        </tr>
      </thead>
      <tbody>
        {hours.map((h, i) => {
          const isNewDay =
            i === 0 || localDay(h.start) !== localDay(hours[i - 1].start);
          const quarters = steps.filter(
            (s) => s.start >= h.start && s.start < h.start + HOUR,
          );
          const isOpen = open === h.start && quarters.length > 0;
          const { iconClass, shortLabel } = classify(
            hourCondition(forecast, h),
          );
          const time = shortTime(new Date(h.start));
          const sun = sunEvent(forecast, h.start);
          const hourAndSun = (
            <span>
              {time}
              {sun && <SunTime sun={sun} />}
            </span>
          );
          return (
            <Fragment key={h.start}>
              {isNewDay && (
                <tr
                  className={`nearby-hours__day${isWeekend(h.start) ? ' is-weekend' : ''}`}
                >
                  <th colSpan={5} scope='colgroup'>
                    {localDay(h.start) === localDay(now)
                      ? 'Today'
                      : format(new Date(h.start), 'dddd')}
                  </th>
                </tr>
              )}
              <tr
                className={`nearby-hours__hour${isOpen ? ' is-open' : ''}`}
                // The button in the row is the keyboard way in; its click
                // bubbles up to here
                onClick={
                  quarters.length
                    ? () => setOpen(isOpen ? null : h.start)
                    : undefined
                }
              >
                <th scope='row'>
                  {quarters.length ? (
                    <button
                      type='button'
                      aria-expanded={isOpen}
                      aria-label={`${time}${sun ? `, ${sunLabel(sun)}` : ''}, every 15 minutes`}
                    >
                      <span
                        className='nearby-hours__chevron'
                        aria-hidden='true'
                      >
                        ›
                      </span>
                      {hourAndSun}
                    </button>
                  ) : (
                    <div className='nearby-hours__plain'>{hourAndSun}</div>
                  )}
                </th>
                <td>
                  <span className='nearby-hours__weather'>
                    <i className={iconClass} aria-hidden='true' />
                    {shortLabel}
                  </span>
                </td>
                <td className='nearby-hours__temp'>{Math.round(h.temp)}°</td>
                <td>
                  <Amount precip={h.precip} snow={h.snow} />
                  {h.precipProb >= CHANCE_SHOWN && (
                    <small>{Math.round(h.precipProb)}%</small>
                  )}
                </td>
                <td>
                  {Math.round(h.gust)}
                  <small>mph</small>
                </td>
              </tr>
              {isOpen &&
                quarters.map((s) => (
                  <tr key={s.start} className='nearby-hours__quarter'>
                    <th scope='row'>{format(new Date(s.start), 'h:mm')}</th>
                    <td>{stepLabel(s)}</td>
                    <td>{Math.round(s.temp)}°</td>
                    <td>
                      <Amount
                        precip={looksLikeSnow(s) ? 0 : s.precip}
                        snow={s.snow}
                      />
                    </td>
                    <td>{Math.round(s.gust)}</td>
                  </tr>
                ))}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}

export default HourTable;
