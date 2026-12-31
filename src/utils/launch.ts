// launch.ts
// Where the app opens, from its plain / address, once per session (a reload
// while on the grid stays on the grid; links to any other page are
// untouched):
// - Someone who has never been here: the landing page (/welcome), once.
// - With "My location" on: Near me.
// - Otherwise the grid.

import {
  LS_POINT_ENABLED_KEY,
  loadFlag,
} from '../features/forecast/pointForecast';
import { LS_FORECAST_CACHE_KEY } from './forecastCache';
import {
  WELCOME_PATH,
  WELCOME_SEEN_KEY,
} from '../components/weather/welcome/welcomePath';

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

/** Call once, before the router reads the address */
export function openLaunchPage() {
  let launched = false;
  try {
    launched = sessionStorage.getItem(LAUNCHED_KEY) === '1';
    sessionStorage.setItem(LAUNCHED_KEY, '1');
  } catch {
    // No storage: "My location" can't have been saved either
  }
  const { pathname, search, hash } = window.location;
  if (launched || pathname !== '/' || search || hash) return;
  if (loadFlag(LS_POINT_ENABLED_KEY)) {
    window.history.replaceState(null, '', NEAR_ME_PATH);
  } else if (isFirstVisit()) {
    // Once only, even if they leave it at once: Places is a tap away
    localStorage.setItem(WELCOME_SEEN_KEY, '1');
    window.history.replaceState(null, '', WELCOME_PATH);
  }
}

export default openLaunchPage;
