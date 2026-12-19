// nowcast.ts
// Turns a short-range forecast (Near me, today at a place) into what a person
// outdoors asks: is it about to rain, when does it stop, what is tonight like?
// Pure functions of the forecast and the current time, so the words stay right
// while offline.
//
// The model is good to about a quarter hour at best, less further out, so
// every time says "about" and gets rounder with distance.

import { format } from 'fecha';
import type {
  NearbyForecast,
  NearbyHour,
} from '../features/nearby/nearbyForecast';
import { shortTime } from './alertDays';
import { SNOW_MAX_TEMP, type ConditionInput } from './dayCondition';

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
export const STEP_MS = 15 * MIN;

/** A step this wet (0.1 mm, the least the model reports) counts as rain */
export const WET_STEP = 0.004;
/** The model flickers dry for a step or two inside one storm */
export const DRY_GAP_MS = 30 * MIN;
/** Hours ahead, times are whole hours: a shorter break can't be promised */
const FAR_MS = 6 * HOUR;
const FAR_DRY_GAP_MS = 90 * MIN;
/** A single trace step isn't worth announcing */
export const SPELL_MIN_PRECIP = 0.008;
/** The 15-minute model reaches this far; later steps come from hourly data */
export const DETAILED_MS = 16 * HOUR;
/** Older than this, minutes would be made up */
export const STALE_MS = 3 * HOUR;
/** Below this chance, a dry model run is just dry (%) */
const CHANCE_WORTH_SAYING = 25;
/** ...and this chance is worth a mention ahead of the spell we expect */
const CHANCE_BEFORE_SPELL = 40;
/** Snow measures about 7x its liquid in this model */
const SNOW_RATIO = 7;

export type WetKind = 'rain' | 'snow' | 'mix';

export interface TimelineStep {
  start: number;
  precip: number;
  snow: number;
  temp: number;
  gust: number;
  /** Beyond the 15-minute model: rougher */
  estimated: boolean;
}

export interface WetSpell {
  start: number;
  end: number;
  kind: WetKind;
  precip: number;
  snow: number;
  /** Still going when the forecast runs out */
  openEnded: boolean;
}

export const elevationText = (f: NearbyForecast) =>
  `${f.elevationFt.toLocaleString('en-US')} ft`;

export const isStale = (f: NearbyForecast, now: number) =>
  now - f.fetchedAt > STALE_MS;

/**
 * The 24 hours from now in 15-minute steps. Where the steps run out (an
 * older forecast) the hours fill in, a quarter of the hour's amount each.
 */
export function timeline(
  f: NearbyForecast,
  now: number,
  span = 24 * HOUR,
): TimelineStep[] {
  const steps: TimelineStep[] = f.steps.map((s) => ({
    start: s.start,
    precip: s.precip,
    snow: s.snow,
    temp: s.temp,
    gust: s.gust,
    estimated: s.start > f.fetchedAt + DETAILED_MS,
  }));
  let next = steps.length ? steps[steps.length - 1].start + STEP_MS : 0;
  f.hours.forEach((h) => {
    for (let k = 0; k < 4; k += 1) {
      const start = h.start + k * STEP_MS;
      if (start >= next) {
        steps.push({
          start,
          precip: h.precip / 4,
          snow: h.snow / 4,
          temp: h.temp,
          gust: h.gust,
          estimated: true,
        });
        next = start + STEP_MS;
      }
    }
  });
  return steps.filter(
    (s) => s.start + STEP_MS > now && s.start + STEP_MS <= now + span + STEP_MS,
  );
}

function wetKind(precip: number, snow: number): WetKind {
  const frozen = precip ? snow / SNOW_RATIO / precip : 0;
  if (frozen >= 0.6) return 'snow';
  return frozen <= 0.15 ? 'rain' : 'mix';
}

/** A trace step at freezing has no snow depth yet, but it isn't rain */
export const looksLikeSnow = (s: { snow: number; temp: number }) =>
  s.snow > 0 || s.temp < SNOW_MAX_TEMP;

/** Rain and snow spells, short dry gaps joined */
export function wetSpells(steps: TimelineStep[]): WetSpell[] {
  const spells: WetSpell[] = [];
  steps.forEach((s) => {
    if (s.precip < WET_STEP) return;
    const last = spells[spells.length - 1];
    const far = s.start - steps[0].start > FAR_MS;
    const gap = far ? FAR_DRY_GAP_MS : DRY_GAP_MS;
    if (last && s.start - last.end <= gap) {
      last.end = s.start + STEP_MS;
      last.precip += s.precip;
      last.snow += s.snow;
    } else {
      spells.push({
        start: s.start,
        end: s.start + STEP_MS,
        kind: 'rain',
        precip: s.precip,
        snow: s.snow,
        openEnded: false,
      });
    }
  });
  const dataEnd = steps.length ? steps[steps.length - 1].start + STEP_MS : 0;
  return spells
    .filter((s) => s.precip >= SPELL_MIN_PRECIP)
    .map((s) => {
      const kind = wetKind(s.precip, s.snow);
      return { ...s, kind, openEnded: s.end >= dataEnd };
    });
}

const NAME: Record<WetKind, string> = {
  rain: 'Rain',
  snow: 'Snow',
  mix: 'Rain and snow',
};
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

const dayNumber = (t: number) => {
  const d = new Date(t);
  return Math.round(
    Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / (24 * HOUR),
  );
};

/** Rounded to what the forecast can tell this far ahead */
function roundTime(t: number, now: number): number {
  const ahead = t - now;
  let unit = HOUR;
  if (ahead <= 2 * HOUR) unit = STEP_MS;
  else if (ahead <= 6 * HOUR) unit = 30 * MIN;
  return Math.round(t / unit) * unit;
}

/** "4:45pm", "9am Saturday" once it is past tonight */
export function clock(t: number, now: number): string {
  const rounded = roundTime(t, now);
  const date = new Date(rounded);
  const time = shortTime(date);
  const days = dayNumber(rounded) - dayNumber(now);
  const tonight = days === 0 || (days === 1 && date.getHours() < 5);
  return tonight ? time : `${time} ${format(date, 'dddd')}`;
}

/** "tonight", "this afternoon", "tomorrow morning" */
export function dayPart(t: number, now: number): string {
  const hour = new Date(t).getHours();
  const days = dayNumber(t) - dayNumber(now);
  const nowHour = new Date(now).getHours();
  if (days === 0) {
    if (hour >= 18 || (hour < 5 && nowHour < 5)) return 'tonight';
    if (hour < 12) return 'this morning';
    return 'this afternoon';
  }
  if (days === 1 && hour < 5) return 'tonight';
  if (hour < 12) return 'tomorrow morning';
  return hour < 18 ? 'tomorrow afternoon' : 'tomorrow evening';
}

/** "40 min", "90 min", "2½ hours" */
export function duration(ms: number): string {
  const min = ms / MIN;
  if (min < 57) return `${Math.max(5, Math.round(min / 5) * 5)} min`;
  if (min <= 97) return `${Math.round(min / 15) * 15} min`;
  const halves = Math.round(min / 30);
  return `${Math.floor(halves / 2)}${halves % 2 ? '½' : ''} hours`;
}

/** 'Around 6 inches.', or '' when there is little to speak of */
export function amountText(s: Pick<WetSpell, 'kind' | 'precip' | 'snow'>) {
  if (s.kind !== 'rain' && s.snow >= 0.75) {
    const inches = Math.round(s.snow);
    return `Around ${inches} ${inches === 1 ? 'inch' : 'inches'}${s.kind === 'mix' ? ' of snow' : ''}.`;
  }
  if (s.kind === 'rain' && s.precip >= 0.1) {
    return `Around ${s.precip.toFixed(1)} inches.`;
  }
  return '';
}

export interface Headline {
  title: string;
  detail: string;
}

/** The hour from `from` to `to` with the highest chance */
function likeliestHour(f: NearbyForecast, from: number, to: number) {
  return f.hours
    .filter((h) => h.start + HOUR > from && h.start < to)
    .reduce<NearbyHour | null>(
      (a, h) => (a && a.precipProb >= h.precipProb ? a : h),
      null,
    );
}

const join = (...parts: string[]) => parts.filter(Boolean).join(' ');

function untilText(s: WetSpell, now: number): string {
  return s.openEnded
    ? 'Lasting through the next 24 hours.'
    : `Until about ${clock(s.end, now)}.`;
}

/** A spell in words, for the strip's text alternative */
export function describeSpell(s: WetSpell, now: number): string {
  const from = s.start <= now ? 'now' : `from about ${clock(s.start, now)}`;
  const until = s.openEnded ? '' : ` until about ${clock(s.end, now)}`;
  return join(`${NAME[s.kind]} ${from}${until}.`, amountText(s));
}

/** The one sentence the page leads with; null when the forecast is too old */
export function headline(f: NearbyForecast, now: number): Headline | null {
  const steps = timeline(f, now);
  if (!steps.length) return null;
  const spells = wetSpells(steps);
  const first = spells[0];
  const precise = !isStale(f, now);
  const raining = !!first && first.start <= now;
  const dataEnd = steps[steps.length - 1].start + STEP_MS;

  // Storms first: the one to be off the ridge for
  const storm = f.hours.find(
    (h) => h.thunder && h.start + HOUR > now && h.start < dataEnd,
  );
  if (storm) {
    const here = storm.start <= now;
    let detail = '';
    if (raining) {
      detail = `${NAME[first.kind]} now. ${untilText(first, now)}`;
    } else if (first) {
      detail = precise
        ? `Dry for about ${duration(first.start - now)}.`
        : `Dry until about ${clock(first.start, now)}.`;
    }
    const when = here
      ? 'now'
      : `${dayNumber(storm.start) === dayNumber(now) ? '' : `${dayPart(storm.start, now)} `}around ${shortTime(new Date(storm.start))}`;
    return { title: `Thunderstorms possible ${when}`, detail };
  }

  if (!first) {
    const hours = Math.min(24, Math.floor((dataEnd - now) / HOUR + 0.25));
    // This model is dry, but others may not be: the chance comes from many
    const likeliest = likeliestHour(f, now, dataEnd);
    if (likeliest && likeliest.precipProb >= CHANCE_WORTH_SAYING) {
      const when =
        likeliest.start <= now
          ? 'now'
          : `around ${clock(likeliest.start, now)}`;
      return {
        title: `Probably dry for ${hours} hours`,
        detail: `${Math.round(likeliest.precipProb)}% chance of rain or snow ${when}.`,
      };
    }
    return { title: `No rain or snow for ${hours} hours`, detail: '' };
  }

  const name = NAME[first.kind];
  if (raining) {
    const left = first.end - now;
    let title = `${name} until about ${clock(first.end, now)}`;
    if (first.openEnded) title = `${name} for the next 24 hours`;
    else if (precise && left <= 2 * HOUR) {
      title = `${name} for about ${duration(left)}`;
    }
    const next = spells[1];
    let then = '';
    if (next) then = `Then dry until about ${clock(next.start, now)}.`;
    else if (!first.openEnded) then = 'Then dry.';
    return { title, detail: join(then, amountText(first)) };
  }

  const wait = first.start - now;
  if (precise && wait <= 2 * HOUR) {
    return {
      title: `${name} in about ${duration(wait)}`,
      detail: join(untilText(first, now), amountText(first)),
    };
  }
  // Hours that only touch the first spell don't count as before it
  const before = likeliestHour(f, now, first.start - HOUR);
  const maybeSooner =
    before && before.precipProb >= CHANCE_BEFORE_SPELL
      ? `${Math.round(before.precipProb)}% chance of some before then.`
      : '';
  if (wait <= 6 * HOUR) {
    return {
      title: `Dry until about ${clock(first.start, now)}`,
      detail: join(
        first.openEnded
          ? `Then ${lower(name)}.`
          : `Then ${lower(name)} until about ${clock(first.end, now)}.`,
        amountText(first),
        maybeSooner,
      ),
    };
  }
  return {
    title: `${name} ${dayPart(first.start, now)}`,
    detail: join(
      `From about ${shortTime(new Date(roundTime(first.start, now)))}${first.openEnded ? '.' : ` until about ${clock(first.end, now)}.`}`,
      amountText(first),
      maybeSooner,
    ),
  };
}

/** Whether the sun is down at `t` */
export function isNightAt(f: NearbyForecast, t: number): boolean {
  const lastRise = Math.max(-Infinity, ...f.sunrises.filter((s) => s <= t));
  const lastSet = Math.max(-Infinity, ...f.sunsets.filter((s) => s <= t));
  // Before the first sunrise we have, it is still that night
  return lastSet > lastRise || lastRise === -Infinity;
}

export interface Night {
  start: number;
  end: number;
  facts: { label: string; value: string }[];
}

const hundreds = (ft: number) =>
  (Math.round(ft / 100) * 100).toLocaleString('en-US');

function freezingText(hours: NearbyHour[]): string | null {
  const levels = hours
    .map((h) => h.freezingLevel)
    .filter((l): l is number => l !== null);
  if (!levels.length) return null;
  const first = levels[0];
  const low = Math.min(...levels);
  const high = Math.max(...levels);
  if (first - low >= 500 && first - low >= high - first) {
    return `${hundreds(first)} ft, down to ${hundreds(low)} ft`;
  }
  if (high - first >= 500) {
    return `${hundreds(first)} ft, up to ${hundreds(high)} ft`;
  }
  return `${hundreds(first)} ft`;
}

/** The coming night (or what is left of this one), for a tent */
export function tonight(f: NearbyForecast, now: number): Night | null {
  const end = f.sunrises.find((s) => s > now + HOUR);
  if (!end) return null;
  const sunset = f.sunsets.filter((s) => s < end).pop();
  const start = Math.max(now, sunset ?? now);
  const hours = f.hours.filter((h) => h.start + HOUR > start && h.start <= end);
  if (!hours.length) return null;

  const at = (t: number) =>
    t <= now ? 'now' : `around ${shortTime(new Date(t))}`;
  const coldest = hours.reduce((a, b) => (b.temp < a.temp ? b : a));
  const gustiest = hours.reduce((a, b) => (b.gust > a.gust ? b : a));
  const spells = wetSpells(timeline(f, now, 36 * HOUR)).filter(
    (s) => s.end > start && s.start < end,
  );
  const wet = spells
    .map((s) => {
      const from = s.start <= start ? '' : clock(s.start, now);
      const to = s.end >= end ? '' : clock(s.end, now);
      const name = NAME[s.kind];
      if (from && to) return `${name} ${from} to ${to}`;
      if (from) return `${name} from ${from}`;
      if (to) return `${name} until ${to}`;
      return `${name} all night`;
    })
    .map((text, i) => (i ? lower(text) : text))
    .slice(0, 3)
    .join(', ');

  const facts = [
    {
      label: 'Low',
      value: `${Math.round(coldest.temp)}° ${at(coldest.start)}`,
    },
    { label: 'Rain or snow', value: wet || 'None' },
    {
      label: 'Strongest gust',
      value: `${Math.round(gustiest.gust)} mph ${at(gustiest.start)}`,
    },
  ];
  const freezing = freezingText(hours);
  if (freezing) facts.push({ label: 'Freezing level', value: freezing });
  return { start, end, facts };
}

/** An hour as utils/dayCondition wants it, for the icon and its label */
export function hourCondition(
  f: NearbyForecast,
  h: NearbyHour,
): ConditionInput {
  const kind = wetKind(h.precip, h.snow);
  return {
    // The model itself says snow: don't let 35° turn it back into rain
    temp: kind === 'snow' ? Math.min(h.temp, SNOW_MAX_TEMP) : h.temp,
    precip: h.precip,
    precipprob: h.precipProb,
    preciptype: { rain: ['rain'], snow: ['snow'], mix: ['rain', 'snow'] }[kind],
    snow: h.snow,
    cloudcover: h.cloudCover,
    icon: h.fog ? 'fog' : undefined,
    thunder: h.thunder,
    isNight: isNightAt(f, h.start + HOUR / 2),
  };
}

/** The same for this quarter hour: what it is doing now, not all hour */
export function stepCondition(
  f: NearbyForecast,
  s: TimelineStep,
  hour: NearbyHour,
): ConditionInput {
  const wet = s.precip >= WET_STEP;
  return {
    ...hourCondition(f, {
      ...hour,
      temp: s.temp,
      // As an hourly rate
      precip: wet ? s.precip * 4 : 0,
      snow: wet ? s.snow * 4 : 0,
      precipProb: wet ? 100 : 0,
      thunder: hour.thunder && wet,
    }),
    isNight: isNightAt(f, s.start + STEP_MS / 2),
  };
}

/** Inches in 15 minutes; about 0.1 and 0.3 inches an hour */
export const MODERATE_STEP = 0.025;
export const HEAVY_STEP = 0.075;

/** "Dry", "Light rain", "Snow", "Heavy rain" */
export function stepLabel(s: TimelineStep): string {
  if (s.precip < WET_STEP) return 'Dry';
  const name = looksLikeSnow(s) ? 'snow' : 'rain';
  if (s.precip >= HEAVY_STEP) return `Heavy ${name}`;
  if (s.precip < MODERATE_STEP) return `Light ${name}`;
  return name.charAt(0).toUpperCase() + name.slice(1);
}
