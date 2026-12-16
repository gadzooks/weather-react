// hikeScore.ts
//
// One hiking score (0-100) for a day, used by the location and date pages.
// Starts at 100 and subtracts for rain/snow, temperature, wind and visibility.
// Temperature is the daytime feels-like high when it differs from the high
// (feelsLike.ts), so wind chill and heat index count; otherwise the high.
// Rain and snow use the same "likely" / "possible" rules as the weather icons
// (dayCondition), so a score never disagrees with the icon beside it.

import { classifyCondition, type ConditionInput } from './dayCondition';
import { feelsLikeHigh, type FeelsLikeInput } from './feelsLike';

export type HikeRating = 'great' | 'fair' | 'poor';

export interface HikeScoreInput extends ConditionInput, FeelsLikeInput {
  tempmax: number;
  windspeed?: number | null;
  windgust?: number | null;
  visibility?: number | null;
}

export interface HikeScoreResult {
  score: number;
  rating: HikeRating;
  /** Why points were taken off, e.g. "Rain likely (-40)" */
  reasons: string[];
}

export const GREAT_SCORE = 75;
export const FAIR_SCORE = 50;

export const RATING_LABEL: Record<HikeRating, string> = {
  great: 'Great',
  fair: 'Fair',
  poor: 'Poor',
};

export function hikeScore(day: HikeScoreInput): HikeScoreResult {
  const reasons: string[] = [];
  let score = 100;
  const take = (points: number, reason: string) => {
    score -= points;
    reasons.push(`${reason} (-${points})`);
  };

  const condition = classifyCondition(day);
  if (condition === 'snow' || condition === 'mixed') take(40, 'Snow likely');
  else if (condition === 'rain') take(40, 'Rain likely');
  else if (condition === 'snow-showers') take(20, 'Chance of snow');
  else if (condition === 'showers') take(20, 'Chance of showers');
  else if (day.precipprob > 10)
    take(5, `${Math.round(day.precipprob)}% precip`);

  const feels = feelsLikeHigh(day);
  const high = feels ?? Math.round(day.tempmax);
  const temp = feels === null ? `high ${high}°` : `feels ${high}°`;
  if (high < 25) take(30, `Very cold, ${temp}`);
  else if (high < 35) take(20, `Cold, ${temp}`);
  else if (high < 45) take(10, `Chilly, ${temp}`);
  else if (high > 95) take(30, `Very hot, ${temp}`);
  else if (high > 85) take(15, `Hot, ${temp}`);

  const gust = day.windgust ?? 0;
  const wind = day.windspeed ?? 0;
  if (gust >= 40 || wind >= 25) {
    take(25, `Strong wind, gusts ${Math.round(Math.max(gust, wind))} mph`);
  } else if (gust >= 30 || wind >= 15) {
    take(10, `Windy, gusts ${Math.round(Math.max(gust, wind))} mph`);
  }

  if (day.visibility != null) {
    if (day.visibility < 3) take(15, `Poor visibility, ${day.visibility} mi`);
    else if (day.visibility < 6) take(5, `Hazy, ${day.visibility} mi`);
  }

  score = Math.max(0, score);
  const rating: HikeRating =
    score >= GREAT_SCORE ? 'great' : score >= FAIR_SCORE ? 'fair' : 'poor';
  return { score, rating, reasons };
}

/** Multi-line tooltip: "Hiking: Fair (60/100)" plus the reasons */
export function hikeScoreTooltip({ score, rating, reasons }: HikeScoreResult) {
  return [
    `Hiking: ${RATING_LABEL[rating]} (${score}/100)`,
    ...(reasons.length ? reasons : ['No concerns']),
  ].join('\n');
}
