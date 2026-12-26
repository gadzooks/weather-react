// selectors.ts
// The forecast every view shows: the API's, with "My location" as the first
// region and WSDOT pass alerts merged in, and each alert once with its areas
// (groupAlerts). Worked out from the slice's raw inputs, again only when one
// of them changes, so reducers never rebuild the 5 MB forecast.

import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import type { ForecastResponseStatus } from '../../interfaces/ForecastResponseInterface';
import { injectPointForecast } from './pointForecast';
import { injectPassAlerts } from './passAlerts';
import { groupAlerts } from './groupAlerts';

/** The merged forecast from the slice's own state (tests use this) */
export const mergedForecast = createSelector(
  [
    (s: ForecastResponseStatus) => s.apiForecast,
    (s: ForecastResponseStatus) => s.point,
    (s: ForecastResponseStatus) => s.passes,
  ],
  (forecast, point, passes) =>
    forecast
      ? groupAlerts(
          injectPassAlerts(injectPointForecast(forecast, point), passes),
        )
      : null,
);

export const selectForecast = (state: RootState) =>
  mergedForecast(state.forecast);
