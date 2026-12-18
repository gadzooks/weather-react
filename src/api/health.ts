// health.ts
// The forecast service's build, for Settings → About:
//   GET {VITE_WEATHER_API}/health → { status, environment, build }
// Open (no session), small, asked once per app run; no retries.

import type { BuildInfo } from '../interfaces/BuildInfo';

const WEATHER_API = import.meta.env.VITE_WEATHER_API;

export interface ServiceHealth {
  environment?: string;
  /** Missing on a service deployed before it reported its build */
  build?: BuildInfo;
}

let request: Promise<ServiceHealth> | null = null;

export function fetchServiceHealth(): Promise<ServiceHealth> {
  if (!request) {
    request = fetch(`${WEATHER_API}/health`, {
      signal: AbortSignal.timeout(10000),
    })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<ServiceHealth>;
      })
      .catch((err) => {
        request = null; // try again next time Settings opens
        throw err;
      });
  }
  return request;
}
