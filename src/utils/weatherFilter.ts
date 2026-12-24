// weatherFilter.ts
//
// Criteria for "show me days/places that look like X" on the summary grid.
// Every bound is optional; an undefined bound is ignored.

import type { DailyForecastInterface } from '../interfaces/DailyForecastInterface';

export interface WeatherCriteria {
  highMin?: number;
  highMax?: number;
  lowMin?: number;
  lowMax?: number;
  /** Max chance of precipitation, 0-100 */
  maxPrecipChance?: number;
  /** Max precipitation amount in inches */
  maxPrecipAmount?: number;
}

export const EMPTY_CRITERIA: WeatherCriteria = {};

export interface CriteriaPreset {
  label: string;
  criteria: WeatherCriteria;
}

export const CRITERIA_PRESETS: CriteriaPreset[] = [
  {
    label: 'Warm & dry',
    criteria: { highMin: 70, highMax: 110, maxPrecipChance: 5 },
  },
  {
    label: 'Mild & dry',
    criteria: { highMin: 50, highMax: 75, maxPrecipChance: 20 },
  },
  { label: 'Above-freezing nights', criteria: { lowMin: 32 } },
];

const isSet = (v: number | undefined | null): v is number =>
  typeof v === 'number' && Number.isFinite(v);

export function isCriteriaActive(
  c: WeatherCriteria | null | undefined,
): boolean {
  if (!c) return false;
  return (
    isSet(c.highMin) ||
    isSet(c.highMax) ||
    isSet(c.lowMin) ||
    isSet(c.lowMax) ||
    isSet(c.maxPrecipChance) ||
    isSet(c.maxPrecipAmount)
  );
}

export function matchesCriteria(
  day: Pick<
    DailyForecastInterface,
    'tempmax' | 'tempmin' | 'precip' | 'precipprob'
  >,
  c: WeatherCriteria,
): boolean {
  const high = Math.round(day.tempmax);
  const low = Math.round(day.tempmin);
  const chance = Math.round(day.precipprob || 0);
  const amount = day.precip || 0;

  if (isSet(c.highMin) && high < c.highMin) return false;
  if (isSet(c.highMax) && high > c.highMax) return false;
  if (isSet(c.lowMin) && low < c.lowMin) return false;
  if (isSet(c.lowMax) && low > c.lowMax) return false;
  if (isSet(c.maxPrecipChance) && chance > c.maxPrecipChance) return false;
  if (isSet(c.maxPrecipAmount) && amount > c.maxPrecipAmount) return false;
  return true;
}

function range(label: string, min?: number, max?: number): string | null {
  if (isSet(min) && isSet(max)) return `${label}${min}–${max}°`;
  if (isSet(min)) return `${label}≥${min}°`;
  if (isSet(max)) return `${label}≤${max}°`;
  return null;
}

/** Short, human summary for the filter chip, e.g. "High 70–110° · ≤5% rain" */
export function summarizeCriteria(c: WeatherCriteria): string {
  const parts = [
    range('High ', c.highMin, c.highMax),
    range('Low ', c.lowMin, c.lowMax),
    isSet(c.maxPrecipChance) ? `≤${c.maxPrecipChance}% precip` : null,
    isSet(c.maxPrecipAmount)
      ? c.maxPrecipAmount === 0
        ? 'no precip'
        : `≤${c.maxPrecipAmount}"`
      : null,
  ].filter(Boolean);
  return parts.join(' · ');
}

export interface CriteriaMatches {
  /** Per location name, one boolean per displayed day */
  byLocation: Record<string, boolean[]>;
  /** One boolean per displayed day: does any location match? */
  byDay: boolean[];
  matchingDays: number;
  matchingLocations: number;
}

/**
 * Compute matches for the given locations. `forecastsByLocation` should already
 * be sliced to the displayed days so indexes line up with the grid columns.
 */
export function computeMatches(
  forecastsByLocation: Record<string, DailyForecastInterface[]>,
  c: WeatherCriteria,
  dayCount: number,
): CriteriaMatches {
  const byLocation: Record<string, boolean[]> = {};
  const byDay = new Array<boolean>(dayCount).fill(false);
  let matchingDays = 0;
  let matchingLocations = 0;

  Object.entries(forecastsByLocation).forEach(([name, days]) => {
    const matches = days.map((d) => matchesCriteria(d, c));
    byLocation[name] = matches;
    const count = matches.filter(Boolean).length;
    matchingDays += count;
    if (count > 0) matchingLocations += 1;
    matches.forEach((m, i) => {
      if (m && i < dayCount) byDay[i] = true;
    });
  });

  return { byLocation, byDay, matchingDays, matchingLocations };
}

/**
 * Pages that use the filter and have its sheet: the grid (/) and one day
 * at every place (/:date). The bottom bar's Filter opens the sheet there,
 * and takes anywhere else to the grid first.
 */
export function pageHasFilter(pathname: string): boolean {
  return pathname === '/' || /^\/\d{4}-\d{2}-\d{2}$/.test(pathname);
}
