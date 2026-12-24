// wtaTrails.ts
// The hikes each trip report names (WTA's "Trails Hiked", with trailhead,
// high point and gain), from the Worker's /api/wta/trails. The listing
// already carries `trails` for reports the Worker has looked up; this asks
// for the rest, TRAILS_BATCH at a time (the Worker reads WTA for them, a few
// seconds). A report's trails never change, so they're kept in memory for
// the session. A report left out of an answer (WTA failed) isn't kept, so a
// later visit asks again.

import apiFetch from './apiFetch';
import type { Trail } from '../interfaces/TripReportInterface';

const WEATHER_API = import.meta.env.VITE_WEATHER_API;

/** Reports per request (the Worker's MAX_IDS) */
export const TRAILS_BATCH = 10;

const known = new Map<string, Trail[]>();

/** For tests */
export function clearTrailsCache() {
  known.clear();
}

/** Only these ids are WTA trip reports the Worker can look up */
export const isReportId = (id: string) => /^trip_report-[\d.-]+$/.test(id);

/** The trails already fetched this session, if any */
export const knownTrails = (id: string) => known.get(id);

/**
 * Trails for up to TRAILS_BATCH reports, by id. Reports the Worker couldn't
 * read are missing from the result. Throws when the request fails.
 */
export async function fetchTrails(
  ids: string[],
): Promise<Map<string, Trail[]>> {
  const result = new Map<string, Trail[]>();
  const ask = ids.filter((id) => {
    const hit = known.get(id);
    if (hit) result.set(id, hit);
    return !hit && isReportId(id);
  });
  if (ask.length === 0) return result;
  const response = await apiFetch(
    `${WEATHER_API}/api/wta/trails?ids=${ask.map(encodeURIComponent).join(',')}`,
    { maxRetries: 0, timeout: 30000 },
  );
  if (!response.ok) throw new Error(`Trails: HTTP ${response.status}`);
  const json = (await response.json()) as {
    data: { trails: Record<string, Trail[]> };
  };
  Object.entries(json.data.trails).forEach(([id, trails]) => {
    if (!ask.includes(id) || !Array.isArray(trails)) return;
    known.set(id, trails);
    result.set(id, trails);
  });
  return result;
}
