// DaySummaryCard.tsx
// The answer first: what the day looks like, in a few lines.

import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import type {
  ActivityWindow,
  HourlyForecastInterface,
  RainWindow,
} from '../../../interfaces/HourlyForecastInterface';
import classify, { SNOW_AMOUNT } from '../../../utils/dayCondition';
import { feelsLikeHigh } from '../../../utils/feelsLike';
import './DaySummaryCard.scss';

export interface DaySummaryStats {
  tempMax: number;
  tempMin: number;
  precipTotal: number;
  maxPrecipProb: number;
  maxWindGust: number;
  avgCloudCover: number;
  maxUvIndex: number;
}

interface DaySummaryCardProps {
  /** Day-level forecast (same data as the summary grid cell) */
  day: DailyForecastInterface | undefined;
  /** Fallback stats computed from hourly data */
  stats: DaySummaryStats;
  /** The day's hours, for the feels-like high when `day` has none */
  hours?: HourlyForecastInterface[];
  sunrise: string | null;
  sunset: string | null;
  bestWindow: ActivityWindow | null;
  rainWindows: RainWindow[];
}

/** Show UV only when it calls for real protection */
export const UV_SHOWN = 6;

function shortTime(time: string | null): string {
  if (!time) return '';
  const [h, m] = time.split(':');
  const hour = parseInt(h, 10);
  const suffix = hour >= 12 ? 'p' : 'a';
  return `${hour % 12 || 12}:${m}${suffix}`;
}

function daylightLength(sunrise: string | null, sunset: string | null) {
  if (!sunrise || !sunset) return null;
  const toMin = (t: string) => {
    const [h, m] = t.split(':').map((x) => parseInt(x, 10));
    return h * 60 + m;
  };
  const mins = toMin(sunset) - toMin(sunrise);
  if (mins <= 0) return null;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

function uvLabel(uv: number): string {
  if (uv <= 7) return 'High';
  if (uv <= 10) return 'Very high';
  return 'Extreme';
}

function DaySummaryCard({
  day,
  stats,
  hours = [],
  sunrise,
  sunset,
  bestWindow,
  rainWindows,
}: DaySummaryCardProps) {
  const high = day?.tempmax ?? stats.tempMax;
  const low = day?.tempmin ?? stats.tempMin;
  const chance = day?.precipprob ?? stats.maxPrecipProb;
  const amount = day?.precip ?? stats.precipTotal;
  const snow = day?.snow ?? 0;
  const gust = day?.windgust ?? stats.maxWindGust;
  const uv = day?.uvindex ?? stats.maxUvIndex;
  const feels = feelsLikeHigh({
    tempmax: high,
    sunriseEpoch: day?.sunriseEpoch,
    sunsetEpoch: day?.sunsetEpoch,
    hours: day?.hours?.length ? day.hours : hours,
  });

  const { iconClass, label } = classify({
    tempmax: high,
    precip: amount,
    precipprob: chance,
    preciptype: day?.preciptype,
    snow,
    cloudcover: day?.cloudcover ?? stats.avgCloudCover,
    icon: day?.icon,
  });

  const facts: string[] = [];
  if (Math.round(chance) > 0) {
    let precip = `${Math.round(chance)}% · ${amount.toFixed(2)}"`;
    if (snow >= SNOW_AMOUNT) precip += ` (${Math.round(snow)}" snow)`;
    facts.push(precip);
  } else {
    facts.push('Dry');
  }
  if (gust) facts.push(`Gusts ${Math.round(gust)} mph`);

  const daylight = daylightLength(sunrise, sunset);

  return (
    <section className='day-summary' aria-label='Day summary'>
      <div className='day-summary__main'>
        <i className={`${iconClass} day-summary__icon`} aria-hidden='true' />
        <div className='day-summary__condition'>{label}</div>
        <div className='day-summary__temps'>
          <span className='day-summary__high'>{Math.round(high)}°</span>
          <span className='day-summary__low'>{Math.round(low)}°</span>
          {feels !== null && (
            <span className='day-summary__feels'>feels {feels}°</span>
          )}
        </div>
      </div>

      <div className='day-summary__facts'>
        <i className='wi wi-raindrop' aria-hidden='true' />
        {facts.join(' · ')}
        {uv >= UV_SHOWN && (
          <span className='day-summary__uv'>
            UV {Math.round(uv)} {uvLabel(uv)}
          </span>
        )}
      </div>

      {sunrise && sunset && (
        <div className='day-summary__line'>
          <i className='wi wi-sunrise' aria-hidden='true' />
          {shortTime(sunrise)} – {shortTime(sunset)}
          {daylight && (
            <span className='day-summary__muted'> · {daylight} daylight</span>
          )}
        </div>
      )}

      {bestWindow && rainWindows.length > 0 && (
        <div className='day-summary__line day-summary__window'>
          <i className='wi wi-day-sunny' aria-hidden='true' />
          Driest {bestWindow.label}
          <span className='day-summary__muted'>
            {' '}
            · wet {rainWindows.map((w) => w.label).join(', ')}
          </span>
        </div>
      )}
    </section>
  );
}

export default DaySummaryCard;
