// geolocation.ts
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

export function getCoarsePosition(): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('This browser can’t share its location'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          latitude: roundCoordinate(coords.latitude),
          longitude: roundCoordinate(coords.longitude),
        }),
      reject,
      POSITION_OPTIONS,
    );
  });
}
