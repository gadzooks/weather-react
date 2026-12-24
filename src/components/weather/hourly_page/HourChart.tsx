// HourChart.tsx
// One day hour by hour, for the location-day page: one column per hour.
// Plain SVG, the same kind of chart as the location page's
// (location_details/LocationDetailChart).
//
//   readout      the chosen hour in words, above the chart, so nothing floats
//                over it: "2 PM", temperature (feels-like when 5°+ off),
//                condition, rain chance from 30% and amount, wind and gusts.
//                Noon until an hour is chosen; now, today.
//   temperature  a line coloured by temperature (common/chart/TempGradient),
//                feels-like dashed when it differs; 32° dashed blue.
//   rain / snow  the chance as bars, 0–100%, from 10%; faint below 30% (as the grid
//                shows a chance only from 30%), snow paler than rain.
//   wind         speed as a line, gusts dashed, mph.
//   night        shaded behind every panel, before sunrise and after sunset;
//                a gold line at sunrise and sunset, its icon and time
//                ("7:55a") under the hours.
//
// Each panel has its own scale and a name over it; never two axes on one.
// Tap or drag across the chart (or hover with a mouse) to choose an hour;
// arrow keys step through hours. A sideways drag doesn't turn the page
// (data-no-swipe). The readout above it gives that hour's numbers in words.

import { useEffect, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { HourlyForecastInterface } from '../../../interfaces/HourlyForecastInterface';
import classify from '../../../utils/dayCondition';
import { FEELS_LIKE_SHOWN } from '../../../utils/feelsLike';
import { PRECIP_CHANCE_SHOWN } from '../forecast_summary/DayCell';
import TempGradient from '../common/chart/TempGradient';
import useWidth from '../common/chart/useWidth';
import './HourChart.scss';

// Layout, in px
const PAD_LEFT = 40; // axis labels: 40°, 100%, 30
const PAD_RIGHT = 10;
const CAPTION = 18; // a panel's name, over it
const TEMP_HEIGHT = 96;
const PRECIP_HEIGHT = 44;
const WIND_HEIGHT = 44;
const PANEL_GAP = 10;
const HOUR_LABELS = 22;
const SUN_LABELS = 20; // sunrise and sunset times, under the hours

const TEMP_TOP = CAPTION + 6;
const TEMP_BOTTOM = TEMP_TOP + TEMP_HEIGHT;
const PRECIP_TOP = TEMP_BOTTOM + PANEL_GAP + CAPTION;
const PRECIP_BOTTOM = PRECIP_TOP + PRECIP_HEIGHT;
const WIND_TOP = PRECIP_BOTTOM + PANEL_GAP + CAPTION;
const WIND_BOTTOM = WIND_TOP + WIND_HEIGHT;
const HEIGHT = WIND_BOTTOM + HOUR_LABELS + SUN_LABELS;

/** The wind scale's top: a calm day still reads as calm */
const MIN_WIND_SCALE = 20;
/** Below this chance, no bar: a row of slivers is noise */
const PRECIP_BAR_SHOWN = 10;
/** The hour a day opens on when it isn't today */
const DEFAULT_HOUR = 12;

const hourOf = (h: HourlyForecastInterface) =>
  parseInt(h.datetime.split(':')[0], 10);

/** "07:55:00" → 7.92 */
function clockHours(time: string | null | undefined): number | null {
  if (!time) return null;
  const [h, m] = time.split(':').map(Number);
  return Number.isFinite(h) ? h + (m || 0) / 60 : null;
}

function hourName(hour: number): string {
  if (hour === 0) return '12 AM';
  if (hour === 12) return 'Noon';
  return hour < 12 ? `${hour} AM` : `${hour - 12} PM`;
}

/** "07:55:00" → "7:55a" */
function sunTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  const suffix = h < 12 ? 'a' : 'p';
  return `${h % 12 || 12}:${String(m || 0).padStart(2, '0')}${suffix}`;
}

// weather-icons glyphs (src/css/weather-icons.css .wi-sunrise, .wi-sunset)
const SUNRISE_GLYPH = '\uf051';
const SUNSET_GLYPH = '\uf052';

function hourTick(hour: number): string {
  if (hour === 0) return '12a';
  if (hour === 12) return '12p';
  return hour < 12 ? `${hour}a` : `${hour - 12}p`;
}

const isSnow = (h: HourlyForecastInterface) =>
  (h.snow ?? 0) > 0 || !!h.preciptype?.includes('snow');

function fmtPrecip(inches: number): string {
  if (!(inches >= 0.01)) return '';
  return inches < 0.1 ? `${inches.toFixed(2)}"` : `${inches.toFixed(1)}"`;
}

/** Ticks every 5° (10°, 20° for wider ranges), with room around the data */
function tempScale(temps: number[]) {
  const min = Math.min(...temps);
  const max = Math.max(...temps);
  let step = 5;
  if (max - min > 20) step = 10;
  if (max - min > 50) step = 20;
  let lo = Math.floor((min - 2) / step) * step;
  let hi = Math.ceil((max + 2) / step) * step;
  if (hi - lo < 2 * step) {
    lo -= step;
    hi += step;
  }
  const ticks: number[] = [];
  for (let t = lo; t <= hi; t += step) ticks.push(t);
  const y = (t: number) => TEMP_BOTTOM - ((t - lo) / (hi - lo)) * TEMP_HEIGHT;
  return { lo, hi, ticks, y };
}

function Readout({
  hour,
  isNight,
}: {
  hour: HourlyForecastInterface;
  isNight: boolean;
}) {
  const condition = classify({ ...hour, isNight });
  const temp = Math.round(hour.temp);
  const feels = Math.round(hour.feelslike);
  const chance =
    hour.precipprob >= PRECIP_CHANCE_SHOWN
      ? `${Math.round(hour.precipprob)}%`
      : '';
  const snow = isSnow(hour) && hour.snow > 0;
  const amount = snow
    ? `${hour.snow.toFixed(1)}" snow`
    : fmtPrecip(hour.precip);
  const wet = [chance, amount].filter(Boolean).join(' · ');
  const speed = Math.round(hour.windspeed);
  const gust = Math.round(hour.windgust);
  return (
    <div className='hour-chart__readout' aria-live='polite'>
      <div className='hour-chart__line'>
        <span className='hour-chart__hour'>{hourName(hourOf(hour))}</span>
        <span className='hour-chart__temp'>
          {temp}°
          {Math.abs(feels - temp) >= FEELS_LIKE_SHOWN && (
            <span className='hour-chart__muted'> feels {feels}°</span>
          )}
        </span>
      </div>
      <div className='hour-chart__line hour-chart__line--second'>
        <span className='hour-chart__condition'>
          <i className={condition.iconClass} aria-hidden='true' />{' '}
          {condition.label}
        </span>
        {wet && (
          <span className='hour-chart__wet'>
            <span className='visually-hidden'>Precipitation </span>
            {wet}
          </span>
        )}
      </div>
      <div className='hour-chart__line hour-chart__line--second'>
        <span>
          Wind {speed} mph
          {gust > speed && `, gusts ${gust}`}
        </span>
      </div>
    </div>
  );
}

interface HourChartProps {
  hours: HourlyForecastInterface[];
  /** "07:55:00", from the day */
  sunrise: string | null;
  sunset: string | null;
  /** Today: opens on this hour instead of noon */
  currentHour?: number | null;
}

function HourChart({ hours, sunrise, sunset, currentHour }: HourChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>(360);
  const count = hours.length;
  const opening = Math.max(
    0,
    hours.findIndex((h) => hourOf(h) === (currentHour ?? DEFAULT_HOUR)),
  );
  const [chosen, setChosen] = useState(opening);

  // Another day: open on its noon (or now) again
  useEffect(() => {
    setChosen(opening);
  }, [hours, opening]);

  if (count === 0) return null;
  const index = Math.min(chosen, count - 1);

  const plotWidth = Math.max(width - PAD_LEFT - PAD_RIGHT, 50);
  const colWidth = plotWidth / count;
  const x = (i: number) => PAD_LEFT + colWidth * (i + 0.5);
  const right = width - PAD_RIGHT;

  // Temperature, feels-like on the same scale (same unit, one axis)
  const temps = hours.map((h) => h.temp);
  const feels = hours.map((h) => h.feelslike);
  const showFeels = hours.some(
    (h) => Math.abs(h.feelslike - h.temp) >= FEELS_LIKE_SHOWN,
  );
  const scale = tempScale(showFeels ? [...temps, ...feels] : temps);
  const freezing = scale.lo < 32 && scale.hi > 32;
  const line = (values: number[], y: (v: number) => number) =>
    values
      .map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
      .join(' ');

  const precipY = (p: number) => PRECIP_BOTTOM - (p / 100) * PRECIP_HEIGHT;
  const windMax = Math.max(
    MIN_WIND_SCALE,
    Math.ceil(Math.max(...hours.map((h) => h.windgust || 0)) / 10) * 10,
  );
  const windY = (v: number) => WIND_BOTTOM - (v / windMax) * WIND_HEIGHT;
  const barWidth = Math.max(3, Math.min(10, colWidth * 0.6));

  // Night: before sunrise, after sunset (in hours from the first column)
  const first = hourOf(hours[0]);
  const xAt = (clock: number) => PAD_LEFT + (clock - first) * colWidth;
  const rise = clockHours(sunrise);
  const set = clockHours(sunset);
  const nights: [number, number][] = [];
  if (rise !== null) nights.push([PAD_LEFT, Math.min(xAt(rise), right)]);
  if (set !== null) nights.push([Math.max(xAt(set), PAD_LEFT), right]);
  // Sunrise and sunset: a line through the panels, the time under the hours
  const suns = (
    [
      [rise, sunrise, SUNRISE_GLYPH, 'Sunrise'],
      [set, sunset, SUNSET_GLYPH, 'Sunset'],
    ] as const
  )
    .filter(([at]) => at !== null && xAt(at) > PAD_LEFT && xAt(at) < right)
    .map(([at, time, glyph, name]) => ({
      x: xAt(at as number),
      time: sunTime(time as string),
      glyph,
      name,
    }));
  const isNightAt = (hour: number) =>
    rise !== null && set !== null && (hour + 0.5 < rise || hour + 0.5 > set);

  const hourAt = (clientX: number, svg: SVGSVGElement) => {
    const left = svg.getBoundingClientRect().left;
    const i = Math.floor((clientX - left - PAD_LEFT) / colWidth);
    return Math.max(0, Math.min(count - 1, i));
  };
  const onPointer = (e: PointerEvent<SVGSVGElement>) => {
    // A mouse chooses by hovering; a finger or pen while touching
    if (e.pointerType !== 'mouse' && e.type === 'pointermove' && !e.buttons) {
      return;
    }
    setChosen(hourAt(e.clientX, e.currentTarget));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    setChosen(Math.max(0, Math.min(count - 1, index + step)));
  };

  const chosenHour = hours[index];
  const panels: [string, number, number][] = [
    [
      showFeels ? 'Temperature · feels like dashed' : 'Temperature',
      TEMP_TOP,
      TEMP_BOTTOM,
    ],
    ['Rain / snow chance', PRECIP_TOP, PRECIP_BOTTOM],
    ['Wind mph · gusts dashed', WIND_TOP, WIND_BOTTOM],
  ];

  return (
    <figure className='hour-chart'>
      <Readout hour={chosenHour} isNight={isNightAt(hourOf(chosenHour))} />
      <div
        ref={ref}
        className='hour-chart__plot'
        // A focusable chart: arrow keys step through hours

        tabIndex={0}
        role='group'
        aria-label='Hour by hour: temperature, rain chance and wind. Arrow keys choose an hour.'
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
            <TempGradient id='hour-chart-temp' y={scale.y} />
          </defs>

          {/* Night, behind every panel */}
          {panels.map(([name, top, bottom]) =>
            nights.map(([from, to]) =>
              to > from ? (
                <rect
                  key={`${name}-${from}`}
                  className='hour-chart__night'
                  x={from}
                  y={top}
                  width={to - from}
                  height={bottom - top}
                />
              ) : null,
            ),
          )}

          {/* The chosen hour's column */}
          <rect
            className='hour-chart__chosen'
            x={PAD_LEFT + colWidth * index}
            y={TEMP_TOP - 4}
            width={colWidth}
            height={WIND_BOTTOM - TEMP_TOP + HOUR_LABELS}
            rx={Math.min(4, colWidth / 2)}
          />

          {/* Panel names */}
          {panels.map(([name, top]) => (
            <text
              key={name}
              className='hour-chart__caption'
              x={PAD_LEFT}
              y={top - 8}
            >
              {name}
            </text>
          ))}

          {/* Temperature */}
          {scale.ticks.map((t) => (
            <g key={t}>
              <line
                className='hour-chart__grid'
                x1={PAD_LEFT}
                x2={right}
                y1={scale.y(t)}
                y2={scale.y(t)}
              />
              <text
                className='hour-chart__axis'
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
              className='hour-chart__freezing'
              x1={PAD_LEFT}
              x2={right}
              y1={scale.y(32)}
              y2={scale.y(32)}
            />
          )}
          {showFeels && (
            <path className='hour-chart__feels' d={line(feels, scale.y)} />
          )}
          <path
            className='hour-chart__temp-line'
            d={line(temps, scale.y)}
            stroke='url(#hour-chart-temp)'
          />
          <circle
            className='hour-chart__dot'
            cx={x(index)}
            cy={scale.y(chosenHour.temp)}
            r={4.5}
            fill='url(#hour-chart-temp)'
          />

          {/* Rain / snow chance */}
          <line
            className='hour-chart__grid'
            x1={PAD_LEFT}
            x2={right}
            y1={PRECIP_TOP}
            y2={PRECIP_TOP}
          />
          <text
            className='hour-chart__axis'
            x={PAD_LEFT - 6}
            y={PRECIP_TOP}
            dy='0.35em'
            textAnchor='end'
          >
            100%
          </text>
          <line
            className='hour-chart__baseline'
            x1={PAD_LEFT}
            x2={right}
            y1={PRECIP_BOTTOM}
            y2={PRECIP_BOTTOM}
          />
          {hours.map((h, i) => {
            if (!(h.precipprob >= PRECIP_BAR_SHOWN)) return null;
            const top = Math.min(precipY(h.precipprob), PRECIP_BOTTOM - 1.5);
            const classes = [
              'hour-chart__precip',
              isSnow(h) && 'hour-chart__precip--snow',
              h.precipprob < PRECIP_CHANCE_SHOWN && 'hour-chart__precip--faint',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <rect
                key={h.datetime}
                className={classes}
                x={x(i) - barWidth / 2}
                y={top}
                width={barWidth}
                height={PRECIP_BOTTOM - top}
                rx={Math.min(2, barWidth / 2)}
              />
            );
          })}

          {/* Wind */}
          <line
            className='hour-chart__grid'
            x1={PAD_LEFT}
            x2={right}
            y1={WIND_TOP}
            y2={WIND_TOP}
          />
          <text
            className='hour-chart__axis'
            x={PAD_LEFT - 6}
            y={WIND_TOP}
            dy='0.35em'
            textAnchor='end'
          >
            {windMax}
          </text>
          <line
            className='hour-chart__baseline'
            x1={PAD_LEFT}
            x2={right}
            y1={WIND_BOTTOM}
            y2={WIND_BOTTOM}
          />
          <path
            className='hour-chart__gust'
            d={line(
              hours.map((h) => Math.min(h.windgust || 0, windMax)),
              windY,
            )}
          />
          <path
            className='hour-chart__wind'
            d={line(
              hours.map((h) => Math.min(h.windspeed || 0, windMax)),
              windY,
            )}
          />

          {/* Hours: every 6, and the chosen one */}
          {hours.map((h, i) => {
            const hour = hourOf(h);
            const chosenOne = i === index;
            if (hour % 6 !== 0 && !chosenOne) return null;
            // Keep a 6-hour tick away from the chosen hour's label
            if (!chosenOne && Math.abs(i - index) * colWidth < 30) return null;
            return (
              <text
                key={h.datetime}
                className={`hour-chart__tick${chosenOne ? ' hour-chart__tick--chosen' : ''}`}
                x={x(i)}
                y={WIND_BOTTOM + 15}
                textAnchor='middle'
              >
                {hourTick(hour)}
              </text>
            );
          })}

          {/* Sunrise, sunset */}
          {suns.map((sun) => {
            // Near an edge, the label runs inward instead of off the chart
            let anchor: 'start' | 'middle' | 'end' = 'middle';
            if (sun.x - PAD_LEFT < 30) anchor = 'start';
            if (right - sun.x < 30) anchor = 'end';
            return (
              <g key={sun.name}>
                <line
                  className='hour-chart__sun-line'
                  x1={sun.x}
                  x2={sun.x}
                  y1={TEMP_TOP}
                  y2={WIND_BOTTOM + HOUR_LABELS + 2}
                />
                <text
                  className='hour-chart__sun'
                  x={sun.x}
                  y={WIND_BOTTOM + HOUR_LABELS + 14}
                  textAnchor={anchor}
                >
                  <tspan className='hour-chart__sun-icon'>{sun.glyph}</tspan>{' '}
                  {sun.time}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </figure>
  );
}

export default HourChart;
