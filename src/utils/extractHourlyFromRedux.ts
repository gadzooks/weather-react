// extractHourlyFromRedux.ts
// One day's hours at one place, from the forecast already in the store: the
// API sends every day's hours with the main forecast, so no request is needed.

import type { HourlyForecastResponse } from '../interfaces/HourlyForecastInterface';
import type { ForecastResponse } from '../interfaces/ForecastResponseInterface';

/** The hours of `date` (YYYY-MM-DD) at `locationName`, or null when the
 * place or the day isn't in the forecast (a past day, a wrong slug) */
export function extractHourlyFromRedux(
  forecast: ForecastResponse | null,
  locationName: string,
  date: string,
): HourlyForecastResponse | null {
  const location = forecast?.locations.byId[locationName];
  const day = forecast?.forecasts.byId[locationName]?.find(
    (d) => d.datetime === date,
  );
  if (!location || !day) return null;

  return {
    location: locationName,
    locationDescription: location.description,
    date,
    sunrise: day.sunrise,
    sunriseEpoch: day.sunriseEpoch,
    sunset: day.sunset,
    sunsetEpoch: day.sunsetEpoch,
    hours: day.hours || [],
  };
}
