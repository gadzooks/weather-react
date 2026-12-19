// geolocation.ts
// Two kinds of position:
//
// getNearbyPosition, for the "Near me" page: to 3 decimals (~110 m), because
// in steep terrain the elevation, and with it the temperature, changes that
// fast. Low power and at most 2 minutes old for automatic updates; GPS when
// the user taps Refresh, as cell positions can be miles off in the mountains.
//
// getCoarsePosition, for the grid's "Near you" row:
// A coarse, low-power position for "My location": no GPS spin-up
// (enableHighAccuracy false → Wi-Fi/cell), a fix up to 15 minutes old is
// fine, and one reading per refresh (no watchPosition). Rounded to 2
// decimals (~1 km), which is all a forecast needs and all we send.

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export const POSITION_OPTIONS = {
  enableHighAccuracy: false,
  maximumAge: 15 * 60 * 1000,
  timeout: 20 * 1000,
};

export const roundCoordinate = (n: number) => Math.round(n * 100) / 100;

export function positionErrorMessage(err: unknown): string {
  // GeolocationPositionError: 1 denied, 2 unavailable, 3 timeout
  const code = (err as { code?: number } | undefined)?.code;
  if (code === 1) return 'Location permission is off for this site';
  if (code === 2) return 'Your position isn’t available right now';
  if (code === 3) return 'Finding your position took too long';
  return err instanceof Error ? err.message : 'Couldn’t find your position';
}

const NEARBY_OPTIONS = { ...POSITION_OPTIONS, maximumAge: 2 * 60 * 1000 };
const GPS_OPTIONS = {
  enableHighAccuracy: true,
  maximumAge: 30 * 1000,
  timeout: 20 * 1000,
};

function getPosition(
  options: typeof POSITION_OPTIONS,
  round: (n: number) => number,
): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('This browser can’t share its location'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          latitude: round(coords.latitude),
          longitude: round(coords.longitude),
        }),
      reject,
      options,
    );
  });
}

export const getCoarsePosition = () =>
  getPosition(POSITION_OPTIONS, roundCoordinate);

const roundNearby = (n: number) => Math.round(n * 1000) / 1000;

/** `precise`: use GPS, falling back to the quick position without a fix */
export async function getNearbyPosition(
  precise = false,
): Promise<Coordinates> {
  if (precise) {
    try {
      return await getPosition(GPS_OPTIONS, roundNearby);
    } catch (err) {
      // 1: permission denied; asking again won't help
      if ((err as { code?: number }).code === 1) throw err;
    }
  }
  return getPosition(NEARBY_OPTIONS, roundNearby);
}
