// nwsPlace.ts
// The nearest town to a point, from the National Weather Service: the
// "relativeLocation" of /points (city, and the distance and bearing from it
// to the point). No key, and the NWS already gets the position for alerts.
// US only: elsewhere it answers 404.

import fetchWithRetries from './retry';
import type { Coordinates } from '../utils/geolocation';

export interface NearPlace {
  city: string;
  state: string;
  /** From the town to the point */
  miles: number;
  /** Degrees, from the town to the point */
  bearing: number;
}

interface NwsPoint {
  properties?: {
    relativeLocation?: {
      properties?: {
        city?: string;
        state?: string;
        distance?: { value?: number | null };
        bearing?: { value?: number | null };
      };
    };
  };
}

const METERS_PER_MILE = 1609.344;
/** Closer than this, you are in the town: just its name */
export const IN_TOWN_MILES = 1;

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function compassPoint(degrees: number): string {
  const i = Math.round((((degrees % 360) + 360) % 360) / 45) % 8;
  return COMPASS[i];
}

export function mapNwsPlace(json: NwsPoint): NearPlace | null {
  const p = json.properties?.relativeLocation?.properties;
  if (!p?.city) return null;
  return {
    city: p.city,
    state: p.state ?? '',
    miles: (p.distance?.value ?? 0) / METERS_PER_MILE,
    bearing: p.bearing?.value ?? 0,
  };
}

/** "North Bend", or "3 mi NE of North Bend" */
export function nearPlaceText(place: NearPlace): string {
  if (place.miles < IN_TOWN_MILES) return place.city;
  return `${Math.round(place.miles)} mi ${compassPoint(place.bearing)} of ${place.city}`;
}

/** For a narrow column: "North Bend", or "Near North Bend" */
export function nearPlaceShort(place: NearPlace): string {
  return place.miles < IN_TOWN_MILES ? place.city : `Near ${place.city}`;
}

export async function fetchNearPlace(
  coords: Coordinates,
): Promise<NearPlace | null> {
  // At most 4 decimals, or the NWS answers with a redirect
  const lat = +coords.latitude.toFixed(4);
  const lon = +coords.longitude.toFixed(4);
  const response = await fetchWithRetries(
    `https://api.weather.gov/points/${lat},${lon}`,
    { timeout: 10000, maxRetries: 1 },
  );
  if (!response.ok) throw new Error(`NWS point: HTTP ${response.status}`);
  return mapNwsPlace((await response.json()) as NwsPoint);
}

export default fetchNearPlace;
