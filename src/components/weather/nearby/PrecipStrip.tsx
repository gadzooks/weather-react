// PrecipStrip.tsx
// The next 24 hours of rain and snow, one bar per 15 minutes, as wide as the
// screen. Bars beyond the 15-minute model are faded and said to be
// estimated. The scale is in words (light, moderate, heavy), which hold for
// rain and snow alike. Screen readers get the spells in words instead.
// Hours under a weather alert are tinted, as alert days are elsewhere. A
// finger on the strip (or arrow keys) reads out its 15 minutes above it: the
// rain, the temperature, the gusts, and any alert. It opens on the first wet
// step, which the headline is about.

import {
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useState,
} from 'react';
import type { NearbyForecast } from '../../../features/nearby/nearbyForecast';
import { getAlertIconFromAllAlerts } from '../../../model/alert';
import {
  type AlertSpan,
  shortTime,
  spansDuring,
} from '../../../utils/alertDays';
import {
  type TimelineStep,
  type WetSpell,
  HEAVY_STEP,
  MODERATE_STEP,
  STEP_MS,
  describeSpell,
  isNightAt,
  looksLikeSnow,
  stepLabel,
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

/** 0.02", or <0.1" of snow */
function amount(s: TimelineStep): string {
  if (looksLikeSnow(s)) return `${s.snow < 0.1 ? '<0.1' : s.snow.toFixed(1)}"`;
  return `${s.precip.toFixed(2)}"`;
}

interface ReadoutProps {
  step: TimelineStep;
  isFirst: boolean;
  alerts: AlertSpan[];
  letterIds: string[];
  /** Keep a line for alerts, so the strip doesn't jump */
  alertLine: boolean;
}

function Readout({
  step,
  isFirst,
  alerts,
  letterIds,
  alertLine,
}: ReadoutProps) {
  const label = stepLabel(step);
  const wet = label !== 'Dry';
  return (
    <div className='nearby-strip__readout' aria-live='polite'>
      <p className='nearby-strip__line'>
        <strong>{isFirst ? 'Now' : shortTime(new Date(step.start))}</strong>
        <span className={wet ? 'nearby-strip__wet' : undefined}>
          {label}
          {wet && ` ${amount(step)}`}
        </span>
      </p>
      <p className='nearby-strip__line nearby-strip__line--second'>
        <span>
          {Math.round(step.temp)}°, gusts {Math.round(step.gust)} mph
        </span>
        {step.estimated && <span>Estimated</span>}
      </p>
      {alertLine && (
        <p className='nearby-strip__line nearby-strip__alert-line'>
          {alerts.map(({ alert }) => (
            <span key={alert.id}>
              <span aria-hidden='true'>
                {getAlertIconFromAllAlerts(letterIds, alert.id)}{' '}
              </span>
              {alert.event}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

interface PrecipStripProps {
  forecast: NearbyForecast;
  steps: TimelineStep[];
  spells: WetSpell[];
  now: number;
  /** Alerts in effect, to tint their hours */
  alertSpans?: AlertSpan[];
  /** Every alert id in the forecast, for the letters */
  letterIds?: string[];
}

function PrecipStrip({
  forecast,
  steps: all,
  spells,
  now,
  alertSpans = [],
  letterIds = [],
}: PrecipStripProps) {
  const steps = all.slice(0, BARS);
  const firstWet = Math.max(
    0,
    steps.findIndex((s) => s.precip > 0),
  );
  const [chosen, setChosen] = useState<number | null>(null);
  // A new forecast (or the clock moving on) starts again at the first rain
  useEffect(() => setChosen(null), [forecast.fetchedAt]);
  const index = Math.min(chosen ?? firstWet, steps.length - 1);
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

  // Alerts, cut to the strip
  const end = start + steps.length * STEP_MS;
  const shownAlerts = spansDuring(alertSpans, start, end);
  const step = steps[index];
  const stepAlerts = spansDuring(shownAlerts, step.start, step.start + STEP_MS);

  const stepAt = (clientX: number, el: Element) => {
    const { left, width } = el.getBoundingClientRect();
    const i = Math.floor(((clientX - left) / width) * BARS);
    return Math.max(0, Math.min(steps.length - 1, i));
  };
  const onPointer = (e: PointerEvent<SVGSVGElement>) => {
    // A mouse chooses by hovering; a finger or pen while touching
    if (e.pointerType !== 'mouse' && e.type === 'pointermove' && !e.buttons) {
      return;
    }
    setChosen(stepAt(e.clientX, e.currentTarget));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!move) return;
    e.preventDefault();
    setChosen(Math.max(0, Math.min(steps.length - 1, index + move)));
  };

  return (
    <figure className='nearby-strip'>
      <Readout
        step={step}
        isFirst={index === 0}
        alerts={stepAlerts}
        letterIds={letterIds}
        alertLine={shownAlerts.length > 0}
      />
      <div
        className='nearby-strip__plot'
        // A focusable strip: arrow keys step through it
        tabIndex={0}
        role='group'
        aria-label='Every 15 minutes. Arrow keys choose a time.'
        onKeyDown={onKey}
        data-no-swipe
      >
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio='none'
          role='img'
          aria-label={`Next 24 hours. ${inWords}`}
          onPointerDown={onPointer}
          onPointerMove={onPointer}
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
          {shownAlerts.map(({ alert, from, to }) => {
            const x0 = x(Math.max(from, start));
            const x1 = x(Math.min(to, end));
            return (
              <g key={alert.id}>
                <rect
                  className='nearby-strip__alert'
                  x={x0}
                  width={x1 - x0}
                  height={HEIGHT}
                />
                <rect
                  className='nearby-strip__alert-edge'
                  x={x0}
                  width={x1 - x0}
                  height={3}
                />
              </g>
            );
          })}
          <rect
            className='nearby-strip__chosen'
            x={x(step.start)}
            width={BAR}
            height={HEIGHT}
          />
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
      </div>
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
