// avalanche.ts
// NWAC avalanche forecasts (avalanche.org's public API): which forecast zone
// a place is in, and the danger scale's words. The zones are NWAC's own
// shapes, so a place outside every zone (a city, the coast) has none.

/** [longitude, latitude] */
type Position = [number, number];
/** Outer ring first, then holes */
type Polygon = Position[][];

export interface AvalancheZone {
  id: number;
  name: string;
  /** -1 or 0: no rating; 1 Low … 5 Extreme */
  dangerLevel: number;
  travelAdvice: string;
  /** NWAC's page for the zone */
  link: string;
  offSeason: boolean;
  /** ISO times the forecast is good for */
  start: string;
  end: string;
  polygons: Polygon[];
}

export interface DangerByElevation {
  upper: number;
  middle: number;
  lower: number;
}

export interface AvalancheProblem {
  name: string;
  likelihood: string;
}

export interface AvalancheDetail {
  /** The forecaster's summary, as plain text */
  bottomLine: string;
  today?: DangerByElevation;
  tomorrow?: DangerByElevation;
  problems: AvalancheProblem[];
}

const DANGER_NAMES: Record<number, string> = {
  1: 'Low',
  2: 'Moderate',
  3: 'Considerable',
  4: 'High',
  5: 'Extreme',
};

export function dangerName(level: number): string {
  return DANGER_NAMES[level] || 'No rating';
}

/** Ray casting: is the point inside the ring? */
function inRing([x, y]: Position, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function inPolygon(point: Position, [outer, ...holes]: Polygon): boolean {
  return (
    !!outer && inRing(point, outer) && !holes.some((h) => inRing(point, h))
  );
}

export interface Point {
  latitude: number;
  longitude: number;
}

/**
 * The zones these places are in, once each, in the order of the places.
 * Off-season zones are left out.
 */
export function zonesForPoints(
  zones: AvalancheZone[],
  points: Point[],
): AvalancheZone[] {
  const found: AvalancheZone[] = [];
  points.forEach(({ latitude, longitude }) => {
    const zone = zones.find(
      (z) =>
        !z.offSeason &&
        z.polygons.some((p) => inPolygon([longitude, latitude], p)),
    );
    if (zone && !found.includes(zone)) found.push(zone);
  });
  return found;
}

/** HTML from the forecast → plain text, one space between paragraphs */
export function htmlToText(html: string | null | undefined): string {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
}

/** The API's times: the map layer leaves off the "Z", but they are UTC */
export function parseApiTime(iso: string): Date {
  return new Date(/(Z|[+-]\d\d:?\d\d)$/i.test(iso) ? iso : `${iso}Z`);
}

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const dayStart = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/**
 * The day a forecast is for, in words: it runs from the evening before to
 * the evening of that day (6pm to 6pm), so it is the day it ends on.
 * "today", "tomorrow", else the weekday.
 */
export function forecastDayWord(endIso: string, now: Date): string {
  const end = parseApiTime(endIso);
  const days = Math.round((dayStart(end) - dayStart(now)) / 86_400_000);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return WEEKDAYS[end.getDay()];
}

/** Short weekday of the forecast's day, and of the day after it */
export function forecastWeekdays(endIso: string): [string, string] {
  const end = parseApiTime(endIso);
  const next = new Date(end.getTime() + 86_400_000);
  return [
    WEEKDAYS[end.getDay()].slice(0, 3),
    WEEKDAYS[next.getDay()].slice(0, 3),
  ];
}
