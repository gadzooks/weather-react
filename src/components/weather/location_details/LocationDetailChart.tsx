// LocationDetailChart.tsx
// The location page's chart: every forecast day as a column. Plain SVG, no
// chart library.
//
//   readout      the chosen day in words, above the chart, so nothing floats
//                over the bars: "Sat, Dec 27", high / low, condition, and
//                as on the grid the rain chance from 30% and the amount.
//                Today until a day is chosen.
//   temperature  one bar per day from the low to the high, coloured by
//                temperature (blue below freezing, warm colours when hot);
//                the chosen day's high and low are written at its ends.
//                32° is a dashed line when it's in range.
//   rain / snow  a second panel with its own scale (inches), never a second
//                axis on the temperature panel. Snow is paler than rain.
//   days         weekday over date; weekends in the weekend colour.
//
// Tap or drag across the chart (or hover with a mouse) to choose a day; arrow
// keys step through days. A sideways drag here doesn't turn the page
// (data-no-swipe). The day table below has every number too.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { format } from 'fecha';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import type { ForecastDates } from '../../../interfaces/ForecastResponseInterface';
import classify from '../../../utils/dayCondition';
import { PRECIP_CHANCE_SHOWN } from '../forecast_summary/DayCell';
import './LocationDetailChart.scss';

export interface LocationDetailChartProps {
  forecast: DailyForecastInterface[];
  forecastDates: ForecastDates;
}

// Layout, in px
const PAD_LEFT = 40; // axis labels: 60°, 1.2"
const PAD_RIGHT = 8;
const TEMP_TOP = 24; // room for the chosen day's high above its bar
const TEMP_HEIGHT = 128;
const PRECIP_GAP = 30; // room for the chosen day's low below its bar
const PRECIP_HEIGHT = 44;
const DAY_LABELS = 38;
const HEIGHT = TEMP_TOP + TEMP_HEIGHT + PRECIP_GAP + PRECIP_HEIGHT + DAY_LABELS;
const TEMP_BOTTOM = TEMP_TOP + TEMP_HEIGHT;
const PRECIP_TOP = TEMP_BOTTOM + PRECIP_GAP;
const PRECIP_BOTTOM = PRECIP_TOP + PRECIP_HEIGHT;

/** The precip scale's top: a dry week still reads as dry */
const MIN_PRECIP_SCALE = 0.5;
/** Less than this doesn't draw a bar */
const PRECIP_SHOWN = 0.01;
/** Columns at least this wide say "Sat", narrower ones "S" */
const WIDE_COLUMN = 32;

/** Temperature colours, as gradient stops at these temperatures (°F); the
 * colours are CSS (.day-chart__stop--n), so the light theme has its own */
const TEMP_STOPS = [0, 32, 50, 65, 80, 95];

const isSnow = (d: DailyForecastInterface) =>
  (d.snow ?? 0) >= 0.1 || !!d.preciptype?.includes('snow');

const fmtTemp = (t: number) => `${Math.round(t)}°`;

function fmtPrecip(inches: number): string {
  if (inches < PRECIP_SHOWN) return '';
  return inches < 0.1 ? `${inches.toFixed(2)}"` : `${inches.toFixed(1)}"`;
}

/** Ticks every 10° (20° for a wide range), with room around the data */
function tempScale(days: DailyForecastInterface[]) {
  const lows = days.map((d) => d.tempmin);
  const highs = days.map((d) => d.tempmax);
  let lo = Math.floor((Math.min(...lows) - 3) / 10) * 10;
  let hi = Math.ceil((Math.max(...highs) + 3) / 10) * 10;
  if (hi - lo < 30) {
    lo -= 10;
    hi += 10;
  }
  const step = hi - lo > 60 ? 20 : 10;
  const ticks: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) ticks.push(t);
  const y = (t: number) => TEMP_BOTTOM - ((t - lo) / (hi - lo)) * TEMP_HEIGHT;
  return { lo, hi, ticks, y };
}

/** Width of the element, kept up to date */
function useWidth<T extends HTMLElement>(fallback: number) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => {
      if (el.clientWidth > 0) setWidth(el.clientWidth);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

function dayName(date: Date | null | undefined, today: boolean): string {
  if (today) return 'Today';
  return date ? format(date, 'ddd, MMM D') : '';
}

function isToday(date: Date | null | undefined, now = new Date()): boolean {
  return !!date && date.toDateString() === now.toDateString();
}

function Readout({
  day,
  date,
}: {
  day: DailyForecastInterface;
  date: Date | null | undefined;
}) {
  const condition = classify(day);
  const snow = isSnow(day) && (day.snow ?? 0) >= 0.1;
  const amount = snow
    ? `${(day.snow ?? 0).toFixed(1)}" snow`
    : fmtPrecip(day.precip);
  // As on the grid: the chance only from 30%, an amount only when there is one
  const chance =
    day.precipprob >= PRECIP_CHANCE_SHOWN
      ? `${Math.round(day.precipprob)}%`
      : '';
  const wet = [chance, amount].filter(Boolean).join(' · ');
  return (
    <div className='day-chart__readout' aria-live='polite'>
      <div className='day-chart__line'>
        <span className='day-chart__day'>{dayName(date, isToday(date))}</span>
        <span className='day-chart__temps'>
          {fmtTemp(day.tempmax)}
          <span className='day-chart__low'> / {fmtTemp(day.tempmin)}</span>
        </span>
      </div>
      <div className='day-chart__line day-chart__line--second'>
        <span className='day-chart__condition'>
          <i className={condition.iconClass} aria-hidden='true' />{' '}
          {condition.label}
        </span>
        {wet && (
          <span className='day-chart__wet'>
            <span className='visually-hidden'>Precipitation </span>
            {wet}
          </span>
        )}
      </div>
    </div>
  );
}

function LocationDetailChart({
  forecast,
  forecastDates,
}: LocationDetailChartProps) {
  const { parsedDates, weekends } = forecastDates;
  const [ref, width] = useWidth<HTMLDivElement>(360);
  const [chosen, setChosen] = useState(0);
  const days = forecast;
  const count = days.length;

  // Another location, fewer days: stay in range
  useEffect(() => {
    if (chosen >= count) setChosen(0);
  }, [chosen, count]);

  if (count === 0) return null;
  const index = Math.min(chosen, count - 1);

  const plotWidth = Math.max(width - PAD_LEFT - PAD_RIGHT, 50);
  const colWidth = plotWidth / count;
  const x = (i: number) => PAD_LEFT + colWidth * (i + 0.5);
  const barWidth = Math.max(4, Math.min(12, colWidth * 0.42));
  const scale = tempScale(days);
  const maxPrecip = Math.max(
    MIN_PRECIP_SCALE,
    ...days.map((d) => d.precip ?? 0),
  );
  const precipY = (p: number) =>
    PRECIP_BOTTOM - (Math.min(p, maxPrecip) / maxPrecip) * PRECIP_HEIGHT;
  const wide = colWidth >= WIDE_COLUMN;

  const dayAt = (clientX: number, svg: SVGSVGElement) => {
    const left = svg.getBoundingClientRect().left;
    const i = Math.floor((clientX - left - PAD_LEFT) / colWidth);
    return Math.max(0, Math.min(count - 1, i));
  };
  const onPointer = (e: PointerEvent<SVGSVGElement>) => {
    // A mouse chooses by hovering; a finger or pen while touching
    if (e.pointerType !== 'mouse' && e.type === 'pointermove' && !e.buttons) {
      return;
    }
    setChosen(dayAt(e.clientX, e.currentTarget));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    setChosen(Math.max(0, Math.min(count - 1, index + step)));
  };

  const chosenDay = days[index];
  const freezing = scale.lo < 32 && scale.hi > 32;

  return (
    <figure className='day-chart'>
      <Readout day={chosenDay} date={parsedDates[index]} />
      <div
        ref={ref}
        className='day-chart__plot'
        // A focusable chart: arrow keys step through days

        tabIndex={0}
        role='group'
        aria-label='Daily highs, lows and precipitation. Arrow keys choose a day.'
        onKeyDown={onKey}
        data-no-swipe
      >
        <svg
          width={width}
          height={HEIGHT}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          onPointerDown={onPointer}
          onPointerMove={onPointer}
          aria-hidden='true'
        >
          <defs>
            {/* Colour by temperature: fixed to the temperature axis */}
            <linearGradient
              id='day-chart-temp'
              gradientUnits='userSpaceOnUse'
              x1='0'
              x2='0'
              y1={scale.y(TEMP_STOPS[TEMP_STOPS.length - 1])}
              y2={scale.y(TEMP_STOPS[0])}
            >
              {[...TEMP_STOPS].reverse().map((t) => (
                <stop
                  key={t}
                  className={`day-chart__stop--${t}`}
                  offset={
                    (TEMP_STOPS[TEMP_STOPS.length - 1] - t) /
                    (TEMP_STOPS[TEMP_STOPS.length - 1] - TEMP_STOPS[0])
                  }
                />
              ))}
            </linearGradient>
          </defs>

          {/* The chosen day's column */}
          <rect
            className='day-chart__chosen'
            x={PAD_LEFT + colWidth * index + 1}
            y={2}
            width={Math.max(colWidth - 2, 1)}
            height={HEIGHT - 4}
            rx={6}
          />

          {/* Temperature grid */}
          {scale.ticks.map((t) => (
            <g key={t}>
              <line
                className='day-chart__grid'
                x1={PAD_LEFT}
                x2={width - PAD_RIGHT}
                y1={scale.y(t)}
                y2={scale.y(t)}
              />
              <text
                className='day-chart__axis'
                x={PAD_LEFT - 6}
                y={scale.y(t)}
                dy='0.35em'
                textAnchor='end'
              >
                {t}°
              </text>
            </g>
          ))}
          {freezing && (
            <line
              className='day-chart__freezing'
              x1={PAD_LEFT}
              x2={width - PAD_RIGHT}
              y1={scale.y(32)}
              y2={scale.y(32)}
            />
          )}

          {/* High-low bars */}
          {days.map((d, i) => {
            const top = scale.y(d.tempmax);
            const height = Math.max(scale.y(d.tempmin) - top, barWidth);
            return (
              <rect
                key={d.datetime}
                className='day-chart__temp'
                x={x(i) - barWidth / 2}
                y={top}
                width={barWidth}
                height={height}
                rx={barWidth / 2}
                fill='url(#day-chart-temp)'
              />
            );
          })}
          <text
            className='day-chart__value'
            x={x(index)}
            y={scale.y(chosenDay.tempmax) - 7}
            textAnchor='middle'
          >
            {fmtTemp(chosenDay.tempmax)}
          </text>
          <text
            className='day-chart__value day-chart__value--low'
            x={x(index)}
            y={
              Math.max(
                scale.y(chosenDay.tempmin),
                scale.y(chosenDay.tempmax) + barWidth,
              ) + 17
            }
            textAnchor='middle'
          >
            {fmtTemp(chosenDay.tempmin)}
          </text>

          {/* Precipitation, its own scale */}
          <line
            className='day-chart__baseline'
            x1={PAD_LEFT}
            x2={width - PAD_RIGHT}
            y1={PRECIP_BOTTOM}
            y2={PRECIP_BOTTOM}
          />
          {/* The scale's top, in inches */}
          <text
            className='day-chart__axis'
            x={PAD_LEFT - 6}
            y={PRECIP_TOP}
            dy='0.35em'
            textAnchor='end'
          >
            {maxPrecip.toFixed(1)}&quot;
          </text>
          <line
            className='day-chart__grid'
            x1={PAD_LEFT}
            x2={width - PAD_RIGHT}
            y1={PRECIP_TOP}
            y2={PRECIP_TOP}
          />
          {days.map((d, i) => {
            if (!(d.precip >= PRECIP_SHOWN)) return null;
            const top = Math.min(precipY(d.precip), PRECIP_BOTTOM - 2);
            const w = barWidth;
            const r = Math.min(3, w / 2, PRECIP_BOTTOM - top);
            const left = x(i) - w / 2;
            // Rounded top, square on the baseline
            const path = `M${left},${PRECIP_BOTTOM} V${top + r} Q${left},${top} ${left + r},${top} H${left + w - r} Q${left + w},${top} ${left + w},${top + r} V${PRECIP_BOTTOM} Z`;
            return (
              <path
                key={d.datetime}
                className={`day-chart__precip${isSnow(d) ? ' day-chart__precip--snow' : ''}`}
                d={path}
              />
            );
          })}

          {/* Days */}
          {days.map((d, i) => {
            const date = parsedDates[i];
            if (!date) return null;
            const weekday = format(date, 'ddd');
            return (
              <text
                key={d.datetime}
                className={`day-chart__day-label${weekends[i] ? ' day-chart__day-label--weekend' : ''}${i === index ? ' day-chart__day-label--chosen' : ''}`}
                x={x(i)}
                y={PRECIP_BOTTOM + 16}
                textAnchor='middle'
              >
                <tspan x={x(i)}>{wide ? weekday : weekday[0]}</tspan>
                <tspan x={x(i)} dy='1.15em'>
                  {date.getDate()}
                </tspan>
              </text>
            );
          })}
        </svg>
      </div>
    </figure>
  );
}

export default LocationDetailChart;
