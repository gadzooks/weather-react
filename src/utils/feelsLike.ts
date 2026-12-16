// feelsLike.ts
//
// What the day's high feels like: wind chill on cold, windy days, heat index
// on hot, humid ones. Worked out from the daytime hours (the provider's
// hourly `feelslike`), because the overnight low doesn't matter for a hike.
// The hike score and the day views use this, so they never disagree.

/** Show a feels-like value only when it differs from the temperature by this much */
export const FEELS_LIKE_SHOWN = 5;

/** Daytime when the day has no sunrise/sunset: 8am through 5pm */
const DAY_START_HOUR = 8;
const DAY_END_HOUR = 17;

interface FeelsLikeHour {
  datetime: string; // "14:00:00"
  datetimeEpoch?: number;
  temp?: number;
  feelslike?: number | null;
}

export interface FeelsLikeInput {
  tempmax: number;
  sunriseEpoch?: number;
  sunsetEpoch?: number;
  hours?: FeelsLikeHour[] | null;
}

function isDaytime(hour: FeelsLikeHour, day: FeelsLikeInput): boolean {
  if (day.sunriseEpoch && day.sunsetEpoch && hour.datetimeEpoch) {
    return (
      hour.datetimeEpoch >= day.sunriseEpoch &&
      hour.datetimeEpoch <= day.sunsetEpoch
    );
  }
  const h = parseInt(hour.datetime.split(':')[0], 10);
  return h >= DAY_START_HOUR && h <= DAY_END_HOUR;
}

/** The warmest it feels during daylight, or null without hourly data */
export function daytimeFeelsLikeHigh(day: FeelsLikeInput): number | null {
  const values = (day.hours ?? [])
    .filter((h) => isDaytime(h, day))
    .map((h) => h.feelslike)
    .filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));
  if (values.length === 0) return null;
  return Math.round(Math.max(...values));
}

/**
 * The feels-like high when it matters: at least FEELS_LIKE_SHOWN degrees from
 * the forecast high. Null when it is about the same or there are no hours.
 */
export function feelsLikeHigh(day: FeelsLikeInput): number | null {
  const feels = daytimeFeelsLikeHigh(day);
  if (feels === null) return null;
  return Math.abs(feels - Math.round(day.tempmax)) >= FEELS_LIKE_SHOWN
    ? feels
    : null;
}
