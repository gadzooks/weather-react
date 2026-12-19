// launch.ts
// Where the app opens. With "My location" on, opening the app (its plain /
// address) goes to Near me. Once per session: a reload while on the grid
// stays on the grid, and links to any other page are untouched.

import {
  LS_POINT_ENABLED_KEY,
  loadFlag,
} from '../features/forecast/pointForecast';

export const NEAR_ME_PATH = '/near-me';
const LAUNCHED_KEY = 'launched';

/** Call once, before the router reads the address */
export function openOnNearMe() {
  let launched = false;
  try {
    launched = sessionStorage.getItem(LAUNCHED_KEY) === '1';
    sessionStorage.setItem(LAUNCHED_KEY, '1');
  } catch {
    // No storage: "My location" can't have been saved either
  }
  const { pathname, search, hash } = window.location;
  if (launched || pathname !== '/' || search || hash) return;
  if (!loadFlag(LS_POINT_ENABLED_KEY)) return;
  window.history.replaceState(null, '', NEAR_ME_PATH);
}

export default openOnNearMe;
