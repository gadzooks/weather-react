// avalanche.ts
// NWAC's avalanche forecasts, straight from avalanche.org's public API (no
// key, open to browsers), not through our Worker:
// - the map layer: every zone with its shape, danger rating and travel
//   advice (~15 KB);
// - one zone's forecast: the bottom line, danger by elevation for today and
//   tomorrow, and the avalanche problems (~9 KB), fetched when opened.
// Kept in memory for 30 minutes; never cached for offline use.

import type {
  AvalancheDetail,
  AvalancheZone,
  DangerByElevation,
} from '../utils/avalanche';
import { htmlToText } from '../utils/avalanche';
import fetchWithRetries from './retry';

const API = 'https://api.avalanche.org/v2/public';
const CENTER = 'NWAC';
const CACHE_MS = 30 * 60 * 1000;
const OPTIONS = { timeout: 10000, maxRetries: 1 };

interface Cached<T> {
  at: number;
  value: Promise<T>;
}

function cached<T>(
  cache: Map<string, Cached<T>>,
  key: string,
  load: () => Promise<T>,
): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  const value = load();
  cache.set(key, { at: Date.now(), value });
  // A failure isn't kept: the next try asks again
  value.catch(() => cache.delete(key));
  return value;
}

const zonesCache = new Map<string, Cached<AvalancheZone[]>>();
const detailCache = new Map<string, Cached<AvalancheDetail>>();

interface MapFeature {
  id: number;
  geometry?: {
    type: string;
    coordinates: unknown;
  };
  properties: {
    name: string;
    danger_level: number;
    travel_advice?: string;
    link: string;
    off_season?: boolean;
    start_date: string;
    end_date: string;
  };
}

function polygonsOf(geometry: MapFeature['geometry']) {
  if (!geometry) return [];
  if (geometry.type === 'Polygon') {
    return [geometry.coordinates as AvalancheZone['polygons'][number]];
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates as AvalancheZone['polygons'];
  }
  return [];
}

export function fetchAvalancheZones(): Promise<AvalancheZone[]> {
  return cached(zonesCache, CENTER, async () => {
    const res = await fetchWithRetries(
      `${API}/products/map-layer/${CENTER}`,
      OPTIONS,
    );
    if (!res.ok) throw new Error(`NWAC map layer: ${res.status}`);
    const body: { features?: MapFeature[] } = await res.json();
    return (body.features || []).map(({ id, geometry, properties: p }) => ({
      id,
      name: p.name,
      dangerLevel: p.danger_level,
      travelAdvice: p.travel_advice || '',
      link: p.link,
      offSeason: !!p.off_season,
      start: p.start_date,
      end: p.end_date,
      polygons: polygonsOf(geometry),
    }));
  });
}

interface ProductBody {
  bottom_line?: string;
  danger?: (DangerByElevation & { valid_day: string })[];
  forecast_avalanche_problems?: { name: string; likelihood: string }[];
}

function band(
  danger: ProductBody['danger'],
  day: string,
): DangerByElevation | undefined {
  const d = danger?.find((x) => x.valid_day === day);
  return d ? { upper: d.upper, middle: d.middle, lower: d.lower } : undefined;
}

export function fetchAvalancheDetail(zoneId: number): Promise<AvalancheDetail> {
  return cached(detailCache, String(zoneId), async () => {
    const res = await fetchWithRetries(
      `${API}/product?type=forecast&center_id=${CENTER}&zone_id=${zoneId}`,
      OPTIONS,
    );
    if (!res.ok) throw new Error(`NWAC forecast: ${res.status}`);
    const body: ProductBody = await res.json();
    return {
      bottomLine: htmlToText(body.bottom_line),
      today: band(body.danger, 'current'),
      tomorrow: band(body.danger, 'tomorrow'),
      problems: (body.forecast_avalanche_problems || []).map((p) => ({
        name: p.name,
        likelihood: p.likelihood,
      })),
    };
  });
}
