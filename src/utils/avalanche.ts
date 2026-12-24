// avalanche.ts
// NWAC avalanche forecasts (avalanche.org's public API): which forecast zone
// a place is in, and the danger scale's words. The zones are NWAC's own
// shapes, so a place outside every zone (a city, the coast) has none.
//
// rateHike: the danger a WTA hike meets, from the elevation bands it reaches
// in its zone. The one place that decides it; the trip report card only
// shows the result (hikeLineWords, hikeReasons).
//
// Where the Worker's terrain job has matched the hike's route (trail.terrain),
// the reasons also say which way the open steep slopes above it face, and
// which problems are on slopes facing those ways. Only what was found: the
// model misses some slopes, so "none found" is never said. It changes
// neither the danger nor whether a line shows.

import type { Trail } from '../interfaces/TripReportInterface';
import {
  ATES_LABEL,
  AVALANCHE_TERRAIN,
  type AvalancheTerrain,
} from '../model/avalancheTerrain';
import { shortTime } from './alertDays';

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

/** NWAC's elevation bands, roughly below, near and above treeline */
export type Band = 'lower' | 'middle' | 'upper';
/** Low to high */
export const BANDS: Band[] = ['lower', 'middle', 'upper'];

export interface FeetRange {
  lowFt: number;
  highFt: number;
}

/** A zone's bands in feet */
export type ZoneBands = Record<Band, FeetRange>;

export type Direction = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';
/** Clockwise from north */
export const DIRECTIONS: Direction[] = [
  'N',
  'NE',
  'E',
  'SE',
  'S',
  'SW',
  'W',
  'NW',
];

/** Where a problem is: one slope direction in one band */
export interface ProblemLocation {
  direction: Direction;
  band: Band;
}

export interface AvalancheProblem {
  name: string;
  likelihood: string;
  /** NWAC's size range, smallest first ("1.5", "2.5") */
  size: string[];
  locations: ProblemLocation[];
}

export interface AvalancheDetail {
  /** The forecaster's summary, as plain text */
  bottomLine: string;
  /** -1 where unrated */
  today?: DangerByElevation;
  tomorrow?: DangerByElevation;
  problems: AvalancheProblem[];
  /** ISO time the forecast stops being current ('' if not given) */
  expires: string;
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

/** The zone a place is in, in season or not */
export function zoneAt(
  zones: AvalancheZone[],
  { latitude, longitude }: Point,
): AvalancheZone | undefined {
  return zones.find((z) =>
    z.polygons.some((p) => inPolygon([longitude, latitude], p)),
  );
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
  points.forEach((point) => {
    const zone = zoneAt(zones, point);
    if (zone && !zone.offSeason && !found.includes(zone)) found.push(zone);
  });
  return found;
}

/** A trail's trailhead, as a place */
export const trailhead = (trail: Trail): Point => ({
  latitude: trail.lat,
  longitude: trail.lon,
});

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

/** The forecast's weekday, and the day after it: "Thursday", "Friday" */
function forecastWeekdayNames(endIso: string): [string, string] {
  const end = parseApiTime(endIso);
  const next = new Date(end.getTime() + 86_400_000);
  return [WEEKDAYS[end.getDay()], WEEKDAYS[next.getDay()]];
}

/** Short weekday of the forecast's day, and of the day after it */
export function forecastWeekdays(endIso: string): [string, string] {
  const [day, next] = forecastWeekdayNames(endIso);
  return [day.slice(0, 3), next.slice(0, 3)];
}

// ---------- Parsing the API's words ----------

/** "Lower Elevations <br>4500-2500ft" → 2,500 to 4,500 ft (either order) */
export function parseBandName(
  name: string | null | undefined,
): FeetRange | undefined {
  const m = (name || '')
    .replace(/,/g, '')
    .match(/(\d+)\s*(?:-|–|to)\s*(\d+)\s*(?:ft|feet)/i);
  if (!m) return undefined;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return { lowFt: Math.min(a, b), highFt: Math.max(a, b) };
}

/**
 * A zone's bands from the center config's `elevation_band_names`; undefined
 * unless all three have elevations (some zones have empty strings)
 */
export function parseZoneBands(
  names: Partial<Record<Band, string | null>> | null | undefined,
): ZoneBands | undefined {
  const lower = parseBandName(names?.lower);
  const middle = parseBandName(names?.middle);
  const upper = parseBandName(names?.upper);
  return lower && middle && upper ? { lower, middle, upper } : undefined;
}

const DIRECTION_WORDS: Record<string, Direction> = {
  north: 'N',
  northeast: 'NE',
  east: 'E',
  southeast: 'SE',
  south: 'S',
  southwest: 'SW',
  west: 'W',
  northwest: 'NW',
};

/** "northwest upper" → NW slopes in the upper band */
export function parseProblemLocation(
  location: string,
): ProblemLocation | undefined {
  const [word, band] = location.trim().toLowerCase().split(/\s+/);
  const direction = DIRECTION_WORDS[word];
  if (!direction || !BANDS.includes(band as Band)) return undefined;
  return { direction, band: band as Band };
}

// ---------- Words ----------

/**
 * Slope directions in words: "all slopes"; a run of neighbours as a range,
 * "N–E slopes" (also past north: "NW–NE slopes"); otherwise a list,
 * "N, NE and W slopes".
 */
export function slopeWords(directions: Direction[]): string {
  const has = new Set(directions.map((d) => DIRECTIONS.indexOf(d)));
  const idx = [...has].filter((i) => i >= 0).sort((a, b) => a - b);
  if (idx.length === 0) return '';
  if (idx.length === DIRECTIONS.length) return 'all slopes';
  if (idx.length === 1) return `${DIRECTIONS[idx[0]]} slopes`;
  // A run has exactly one direction whose left neighbour isn't in it
  const starts = idx.filter((i) => !has.has((i + 7) % 8));
  if (starts.length === 1) {
    const end = (starts[0] + idx.length - 1) % 8;
    return `${DIRECTIONS[starts[0]]}–${DIRECTIONS[end]} slopes`;
  }
  const names = idx.map((i) => DIRECTIONS[i]);
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} slopes`;
}

const ft = (n: number) => `${n.toLocaleString('en-US')} ft`;
const range = ({ lowFt, highFt }: FeetRange) =>
  `${lowFt.toLocaleString('en-US')}–${highFt.toLocaleString('en-US')} ft`;

/** "3 Considerable" */
export const dangerWords = (level: number) => `${level} ${dangerName(level)}`;

// ---------- A hike's rating ----------

export interface ProblemReason {
  name: string;
  likelihood: string;
  size: string[];
  /** On which slopes, in words ('' when NWAC doesn't say) */
  slopes: string;
  /** The problem's slopes that the route has open above it, in words, or '' */
  onRoute: string;
}

/** The open steep slopes the terrain job found above a hike's route */
export interface RouteSlopes {
  /** Trails measured along, and the route's length one way */
  along: string[];
  lengthMi: number;
  /** The ways they mainly face (FACE_MIN_HA and FACE_MIN_SHARE), N first */
  faces: Direction[];
  /** Their elevation range, feet */
  startFt?: [number, number];
  /** Route length across them */
  crossesMi: number;
}

/** A direction counts as one the route's open slopes face from this much */
export const FACE_MIN_HA = 1;
export const FACE_MIN_SHARE = 0.1;
/** Crossings shorter than this aren't mentioned */
const CROSS_MIN_MI = 0.1;

/** The slopes above a trail's route; undefined unless some were found */
export function routeSlopes(trail: Trail): RouteSlopes | undefined {
  const t = trail.terrain;
  const e = t?.exposure;
  if (!t || !e || !(e.startHa > 0)) return undefined;
  const faces = DIRECTIONS.filter((d) => {
    const ha = e.startHaByAspect[d] ?? 0;
    return ha >= FACE_MIN_HA && ha >= e.startHa * FACE_MIN_SHARE;
  });
  if (faces.length === 0) return undefined;
  return {
    along: t.along,
    lengthMi: t.lengthMi,
    faces,
    startFt: e.startFt,
    crossesMi: e.crossesMi,
  };
}

export interface TrailRating {
  trail: Trail;
  zone: AvalancheZone;
  /** The forecast's day for a line: "today", "tomorrow", "Thursday" */
  dayWord: string;
  /** Its weekday and the next one, for the reasons: "Thursday", "Friday" */
  day: string;
  nextDay: string;
  /** Trailhead, estimated: highest point minus gain, never below 0 */
  startFt: number;
  topFt: number;
  /** The zone's bands; undefined when NWAC gives none for it */
  zoneBands?: ZoneBands;
  /** The bands the hike reaches, low to high ([] without zoneBands) */
  bands: Band[];
  /** Below every band, but avalanche paths cross it: rated by the lower band */
  belowBands: boolean;
  /** The highest danger in the bands reached (or the zone, without bands) */
  level: number;
  /** A more dangerous band higher up, out of reach */
  higher?: { band: Band; level: number };
  /** The problems listed for the bands reached */
  problems: ProblemReason[];
  /** The next day's danger at these elevations, when it differs */
  next?: number;
  terrain?: AvalancheTerrain;
  /** Open steep slopes above the route, where the terrain job found some */
  slopes?: RouteSlopes;
}

export type HikeRating =
  /** Nothing to show: no trails, no zone, off season, below every band */
  | { kind: 'none' }
  /** In season, but no rating for the day (Olympics on weekdays) */
  | { kind: 'unrated'; zone: AvalancheZone; dayWord: string }
  /** The forecast has run out: never show it as current */
  | { kind: 'expired'; expired: Date }
  /**
   * `worst` is the most dangerous trail, `trails` every rated one; with
   * `multiple` (the report names several trails) the line names the trail
   */
  | {
      kind: 'rated';
      worst: TrailRating;
      trails: TrailRating[];
      multiple: boolean;
    };

const NONE: HikeRating = { kind: 'none' };

const dangerAt = (d: DangerByElevation, bands: Band[]) =>
  Math.max(...bands.map((b) => d[b] ?? -1));

function rateTrail(
  trail: Trail,
  zones: AvalancheZone[],
  bandsByZone: Map<number, ZoneBands>,
  forecasts: Map<number, AvalancheDetail>,
  now: Date,
  terrainBySlug: Record<string, AvalancheTerrain>,
): HikeRating | TrailRating {
  const zone = zoneAt(zones, trailhead(trail));
  if (!zone || zone.offSeason) return NONE;
  const detail = forecasts.get(zone.id);
  if (!detail) return NONE;

  const endIso = detail.expires || zone.end;
  const expires = parseApiTime(endIso);
  if (expires.getTime() <= now.getTime()) {
    return { kind: 'expired', expired: expires };
  }
  const dayWord = forecastDayWord(endIso, now);
  const { today, tomorrow } = detail;
  if (!today) return { kind: 'unrated', zone, dayWord };

  const topFt = Math.max(0, trail.topFt);
  const startFt = Math.max(0, topFt - trail.gainFt);
  // Bracket access: slugs come from WTA via the API
  const terrain = Object.prototype.hasOwnProperty.call(
    terrainBySlug,
    trail.slug,
  )
    ? terrainBySlug[trail.slug]
    : undefined;
  const zoneBands = bandsByZone.get(zone.id);

  let reached: Band[] = BANDS; // without elevations: the zone's highest
  let belowBands = false;
  if (zoneBands) {
    reached = BANDS.filter(
      (b) =>
        topFt >= zoneBands[b].lowFt &&
        (b === 'upper' || startFt < zoneBands[b].highFt),
    );
    if (reached.length === 0) {
      // Below every band: nothing, unless avalanche paths cross the trail
      if (!terrain || terrain.ates === 'simple') return NONE;
      reached = ['lower'];
      belowBands = true;
    }
  }

  const level = dangerAt(today, reached);
  if (level < 1) return { kind: 'unrated', zone, dayWord };

  let higher: TrailRating['higher'];
  if (zoneBands) {
    BANDS.slice(BANDS.indexOf(reached[reached.length - 1]) + 1).forEach(
      (band) => {
        const above = today[band] ?? -1;
        if (above > (higher?.level ?? level)) higher = { band, level: above };
      },
    );
  }

  const slopes = routeSlopes(trail);
  const problems = detail.problems.flatMap((p): ProblemReason[] => {
    const here = p.locations.filter((l) => reached.includes(l.band));
    // Listed for other bands only: not this hike's problem
    if (p.locations.length > 0 && here.length === 0) return [];
    const directions = here.map((l) => l.direction);
    return [
      {
        name: p.name,
        likelihood: p.likelihood,
        size: p.size,
        slopes: slopeWords(directions),
        onRoute: slopeWords(
          (slopes?.faces ?? []).filter((d) => directions.includes(d)),
        ),
      },
    ];
  });

  const nextLevel = tomorrow ? dangerAt(tomorrow, reached) : -1;
  const [day, nextDay] = forecastWeekdayNames(endIso);
  return {
    trail,
    zone,
    dayWord,
    day,
    nextDay,
    startFt,
    topFt,
    zoneBands,
    bands: zoneBands ? reached : [],
    belowBands,
    level,
    higher,
    problems,
    next: nextLevel >= 1 && nextLevel !== level ? nextLevel : undefined,
    terrain,
    slopes,
  };
}

/**
 * The avalanche danger a trip report's hikes meet on the forecast day: for
 * each trail, the highest danger in the NWAC bands between its trailhead and
 * top, in the zone its trailhead is in. A report with several trails shows
 * the worst. `forecasts` holds the zones' forecasts by zone id; a zone
 * without one (not loaded) gives nothing.
 */
export function rateHike(
  trails: Trail[] | undefined,
  zones: AvalancheZone[],
  bands: Map<number, ZoneBands>,
  forecasts: Map<number, AvalancheDetail>,
  now: Date,
  terrain: Record<string, AvalancheTerrain> = AVALANCHE_TERRAIN,
): HikeRating {
  if (!trails || trails.length === 0) return NONE;
  const results = trails.map((t) =>
    rateTrail(t, zones, bands, forecasts, now, terrain),
  );
  const rated = results.filter((r): r is TrailRating => !('kind' in r));
  if (rated.length > 0) {
    const worst = rated.reduce((a, b) => (b.level > a.level ? b : a));
    return { kind: 'rated', worst, trails: rated, multiple: trails.length > 1 };
  }
  const others = results as HikeRating[];
  return (
    others.find((r) => r.kind === 'expired') ||
    others.find((r) => r.kind === 'unrated') ||
    NONE
  );
}

// ---------- A hike's rating in words ----------

/**
 * The line after the danger chip: "on steep open slopes up to 3,900 ft
 * today". Danger is on slopes, not the trail: NWAC rates avalanche terrain
 * (about 30° and steeper, open enough to slide) in each band.
 */
export function hikeLineWords(r: TrailRating, multipleTrails: boolean): string {
  const on = multipleTrails ? ` on ${r.trail.name}` : '';
  let where: string;
  if (r.belowBands) {
    where = `where avalanche paths cross ${multipleTrails ? r.trail.name : 'the trail'}`;
  } else if (!r.zoneBands) {
    where = `on steep open slopes${on}`;
  } else {
    where = `on steep open slopes up to ${ft(r.topFt)}${on}`;
  }
  const day = /^(today|tomorrow)$/.test(r.dayWord)
    ? r.dayWord
    : `on ${r.dayWord}`;
  const terrain = r.terrain ? ` · ${ATES_LABEL[r.terrain.ates]} terrain` : '';
  return `${where} ${day}${terrain}`;
}

/** "No avalanche rating today · Olympics" */
export const unratedWords = (zone: AvalancheZone, dayWord: string) =>
  `No avalanche rating ${dayWord} · ${zone.name}`;

/** "Avalanche forecast expired Thu 6pm" */
export const expiredWords = (expired: Date) =>
  `Avalanche forecast expired ${WEEKDAYS[expired.getDay()].slice(0, 3)} ${shortTime(expired)}`;

function bandsWords(bands: Band[], zb: ZoneBands): string {
  const span = range({
    lowFt: zb[bands[0]].lowFt,
    highFt: zb[bands[bands.length - 1]].highFt,
  });
  if (bands.length === 1) return `only the ${bands[0]} band (${span})`;
  if (bands.length === BANDS.length) return `all three bands (${span})`;
  return `the ${bands[0]} and ${bands[1]} bands (${span})`;
}

function problemWords(p: ProblemReason): string {
  const sizes = [...new Set(p.size)];
  return [
    p.name.toLowerCase(),
    p.likelihood,
    sizes.length > 0 ? `size ${sizes.join('–')}` : '',
    p.slopes ? `on ${p.slopes}` : '',
  ]
    .filter(Boolean)
    .join(', ')
    .concat(p.onRoute ? `; open ${p.onRoute} lie above this route` : '');
}

const miles = (mi: number) => `${Math.round(mi * 10) / 10} mi`;

/** "Open steep E–SW slopes rise above this route, about 3,550–6,250 ft; …" */
function slopesWords(s: RouteSlopes): string {
  const near50 = (n: number) => Math.round(n / 50) * 50;
  const height = s.startFt
    ? `, about ${range({ lowFt: near50(s.startFt[0]), highFt: near50(s.startFt[1]) })}`
    : '';
  const crosses =
    s.crossesMi >= CROSS_MIN_MI
      ? `; the trail crosses them for about ${miles(s.crossesMi)}`
      : '';
  const along =
    s.along.length > 0
      ? `along ${s.along.join(', ')} (${miles(s.lengthMi)})`
      : `along the route (${miles(s.lengthMi)})`;
  return `Open steep ${slopeWords(s.faces)} rise above this route${height}${crosses}. Worked out from maps ${along}; it can miss some.`;
}

export interface Reason {
  label: string;
  text: string;
}

/** Why a trail got its rating, one labelled line each */
export function hikeReasons(r: TrailRating): Reason[] {
  const reasons: Reason[] = [
    { label: 'Zone', text: `${r.zone.name} · ${r.day}'s forecast` },
  ];
  // The trailhead is an estimate: to the nearest 50 ft, so it reads as one
  const span = `about ${ft(Math.round(r.startFt / 50) * 50)} to ${ft(r.topFt)}`;
  const zb = r.zoneBands;
  if (!zb) {
    reasons.push(
      {
        label: 'Elevation',
        text: `${span}; NWAC gives no band elevations for this zone`,
      },
      { label: 'Danger', text: `${dangerWords(r.level)}, the zone's highest` },
    );
  } else if (r.belowBands) {
    reasons.push(
      {
        label: 'Elevation',
        text: `${span}, below the lower band (${range(zb.lower)})`,
      },
      {
        label: 'Danger there',
        text: `${dangerWords(r.level)} in the lower band, where avalanche paths above the trail start`,
      },
    );
  } else {
    const higher = r.higher
      ? ` (${dangerWords(r.higher.level)} in the ${r.higher.band} band, out of reach)`
      : '';
    reasons.push(
      { label: 'Elevation', text: `${span}, so ${bandsWords(r.bands, zb)}` },
      { label: 'Danger there', text: `${dangerWords(r.level)}${higher}` },
    );
  }
  if (r.slopes) reasons.push({ label: 'Slopes', text: slopesWords(r.slopes) });
  r.problems.forEach((p) =>
    reasons.push({ label: 'Problem', text: problemWords(p) }),
  );
  if (r.terrain) {
    reasons.push({
      label: 'Terrain',
      text: `${ATES_LABEL[r.terrain.ates]} (ATES). ${r.terrain.note}`,
    });
  }
  if (r.next !== undefined) {
    reasons.push({
      label: r.nextDay,
      text: `${dangerWords(r.next)} ${zb ? 'at these elevations' : 'at its highest'}`,
    });
  }
  return reasons;
}
