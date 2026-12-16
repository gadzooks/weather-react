// passConditions.ts
// Fetches WSDOT pass reports on app open and on every refresh, next to the
// forecast. They are about right now, so they are kept in memory only: no
// offline copy. A failed fetch keeps the last reports (or none).

import type { AppDispatch } from './store';
import { setPasses } from '../features/forecast/forecastSlice';
import { fetchPassConditions } from '../api/passConditions';

let inFlight = false;

export async function updatePassConditions(dispatch: AppDispatch) {
  if (inFlight) return;
  inFlight = true;
  try {
    dispatch(setPasses(await fetchPassConditions()));
  } catch (err) {
    // 503 until the API has a WSDOT access code: the app just shows no passes
    console.warn('[passConditions] Could not load pass conditions', err);
  } finally {
    inFlight = false;
  }
}
