// PrecipStrip.tsx
// The next 24 hours of rain and snow, one bar per 15 minutes, as wide as the
// screen. Bars beyond the 15-minute model are faded and said to be
// estimated. The scale is in words (light, moderate, heavy), which hold for
// rain and snow alike. Screen readers get the spells in words instead.

import type { NearbyForecast } from '../../../features/nearby/nearbyForecast';
import { shortTime } from '../../../utils/alertDays';
import {
  type TimelineStep,
  type WetSpell,
  HEAVY_STEP,
  MODERATE_STEP,
  STEP_MS,
  describeSpell,
  isNightAt,
  looksLikeSnow,
} from '../../../utils/nowcast';

const WIDTH = 384;
const HEIGHT = 104;
const BARS = 96;
const BAR = WIDTH / BARS;
/** A drizzle stays low: the scale always reaches "heavy" (inches / 15 min) */
const MIN_SCALE = HEAVY_STEP;
const MAX_BAR = 84;
/** A band needs this much height for its name to fit */
const MIN_BAND = 15;
const HOUR = 60 * 60 * 1000;

interface PrecipStripProps {
  forecast: NearbyForecast;
  steps: TimelineStep[];
  spells: WetSpell[];
  now: number;
}

function PrecipStrip({ forecast, steps: all, spells, now }: PrecipStripProps) {
  const steps = all.slice(0, BARS);
  const start = steps[0].start;
  const x = (t: number) => ((t - start) / STEP_MS) * BAR;
  const scale = Math.max(MIN_SCALE, ...steps.map((s) => s.precip));
  // Square root: light rain stays visible next to a downpour
  const height = (precip: number) => Math.sqrt(precip / scale) * MAX_BAR;

  // From the bottom up, as in the hour table's 15-minute steps
  const moderate = height(MODERATE_STEP);
  const heavy = height(HEAVY_STEP);
  const bands = [
    { name: 'Light', from: 0, to: moderate },
    { name: 'Moderate', from: moderate, to: heavy },
    { name: 'Heavy', from: heavy, to: HEIGHT },
  ].filter((b) => b.to - b.from >= MIN_BAND);

  const wet = steps.filter((s) => s.precip > 0);
  const snowing = wet.filter(looksLikeSnow).length;
  let what = 'Rain and snow (paler)';
  if (snowing === wet.length) what = 'Snow';
  else if (snowing === 0) what = 'Rain';
  const estimated = steps.find((s) => s.estimated);
  const caption = `${what} every 15 minutes.${
    estimated
      ? ` Estimated after ${shortTime(new Date(Math.round(estimated.start / HOUR) * HOUR))}.`
      : ''
  }`;

  const labels = steps.filter((s, i) => {
    const d = new Date(s.start);
    return (
      d.getMinutes() === 0 &&
      d.getHours() % 4 === 0 &&
      // Clear of "Now" and of the right edge
      i > 17 &&
      i < BARS - 6
    );
  });

  // One block per night, not one per step: no seams between them
  const nights: { from: number; to: number }[] = [];
  steps.forEach((s) => {
    if (!isNightAt(forecast, s.start + STEP_MS / 2)) return;
    const last = nights[nights.length - 1];
    if (last?.to === s.start) last.to += STEP_MS;
    else nights.push({ from: s.start, to: s.start + STEP_MS });
  });

  const inWords = spells.map((s) => describeSpell(s, now)).join(' ');

  return (
    <figure className='nearby-strip'>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio='none'
        role='img'
        aria-label={`Next 24 hours. ${inWords}`}
      >
        {nights.map(({ from, to }) => (
          <rect
            key={from}
            className='nearby-strip__night'
            x={x(from)}
            width={x(to) - x(from)}
            height={HEIGHT}
          />
        ))}
        <path
          className='nearby-strip__grid'
          d={`M0 ${HEIGHT - moderate}H${WIDTH}M0 ${HEIGHT - heavy}H${WIDTH}`}
        />
        {wet.map((s) => (
          <rect
            key={s.start}
            className={looksLikeSnow(s) ? 'is-snow' : 'is-rain'}
            x={x(s.start) + 0.4}
            y={HEIGHT - height(s.precip)}
            width={BAR - 0.8}
            height={height(s.precip)}
            rx='1'
            opacity={s.estimated ? 0.55 : 1}
          />
        ))}
        <path
          className='nearby-strip__base'
          d={`M0 ${HEIGHT - 0.5}H${WIDTH}`}
        />
        <path className='nearby-strip__now' d={`M.75 0V${HEIGHT}`} />
      </svg>
      <div className='nearby-strip__scale' aria-hidden='true'>
        {bands.map((b) => (
          <span
            key={b.name}
            style={{ bottom: `${((b.from + b.to) / 2 / HEIGHT) * 100}%` }}
          >
            {b.name}
          </span>
        ))}
      </div>
      <div className='nearby-strip__axis' aria-hidden='true'>
        <span className='nearby-strip__now-label'>Now</span>
        {labels.map((s) => (
          <span
            key={s.start}
            style={{ left: `${(x(s.start) / WIDTH) * 100}%` }}
          >
            {shortTime(new Date(s.start))}
          </span>
        ))}
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

export default PrecipStrip;
