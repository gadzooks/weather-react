// launch.ts
// Where the app opens, from its plain / address, once per session (a reload
// while on the grid stays on the grid; links to any other page are
// untouched):
// - Someone who has never been here: the landing page, once. It is a static
//   page (welcome/index.html), so the caller leaves for it.
// - The old /welcome route's address: the static page too.
// - With "My location" on: Near me.
// - Otherwise the grid.

import {
  LS_POINT_ENABLED_KEY,
  loadFlag,
} from '../features/forecast/pointForecast';
import { LS_FORECAST_CACHE_KEY } from './forecastCache';
import { WELCOME_PATH, WELCOME_SEEN_KEY } from '../welcome/welcomePath';

export const NEAR_ME_PATH = '/near-me';
const LAUNCHED_KEY = 'launched';

/** Never been here: no landing page seen and no forecast kept. The
 * forecast check spares people who used the app before the landing page. */
function isFirstVisit(): boolean {
  try {
    return (
      !localStorage.getItem(WELCOME_SEEN_KEY) &&
      !localStorage.getItem(LS_FORECAST_CACHE_KEY)
    );
  } catch {
    // No storage: it would show on every visit
    return false;
  }
}

/** Call once, before the router reads the address. Returns the address to
 * leave the app for (the landing page), or null to draw the app here. */
export function openLaunchPage(): string | null {
  // Without the slash, Render and the service worker give the app's own
  // index.html; the router has no such page
  if (window.location.pathname === '/welcome') return WELCOME_PATH;
  let launched = false;
  try {
    launched = sessionStorage.getItem(LAUNCHED_KEY) === '1';
    sessionStorage.setItem(LAUNCHED_KEY, '1');
  } catch {
    // No storage: "My location" can't have been saved either
  }
  const { pathname, search, hash } = window.location;
  if (launched || pathname !== '/' || search || hash) return null;
  if (loadFlag(LS_POINT_ENABLED_KEY)) {
    window.history.replaceState(null, '', NEAR_ME_PATH);
  } else if (isFirstVisit()) {
    // Once only, even if they leave it at once: the page has the way back
    localStorage.setItem(WELCOME_SEEN_KEY, '1');
    return WELCOME_PATH;
  }
  return null;
}

export default openLaunchPage;
