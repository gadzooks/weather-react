import {
  computeMatches,
  isCriteriaActive,
  matchesCriteria,
  summarizeCriteria,
} from './weatherFilter';
import type { DailyForecastInterface } from '../interfaces/DailyForecastInterface';

const day = (
  tempmax: number,
  tempmin: number,
  precipprob: number,
  precip = 0,
): DailyForecastInterface =>
  ({ tempmax, tempmin, precipprob, precip }) as DailyForecastInterface;

describe('isCriteriaActive', () => {
  it('is false for empty / missing criteria', () => {
    expect(isCriteriaActive({})).toBe(false);
    expect(isCriteriaActive(null)).toBe(false);
    expect(isCriteriaActive({ highMin: undefined })).toBe(false);
  });

  it('is true when any bound is set, including 0', () => {
    expect(isCriteriaActive({ maxPrecipChance: 0 })).toBe(true);
    expect(isCriteriaActive({ lowMin: 32 })).toBe(true);
  });
});

describe('matchesCriteria', () => {
  it('matches everything with no criteria', () => {
    expect(matchesCriteria(day(40, 30, 90, 1), {})).toBe(true);
  });

  it('applies the high temp range inclusively (rounded)', () => {
    const c = { highMin: 70, highMax: 110 };
    expect(matchesCriteria(day(69.6, 50, 0), c)).toBe(true); // rounds to 70
    expect(matchesCriteria(day(69.4, 50, 0), c)).toBe(false);
    expect(matchesCriteria(day(110, 50, 0), c)).toBe(true);
    expect(matchesCriteria(day(111, 50, 0), c)).toBe(false);
  });

  it('applies the low temp range', () => {
    expect(matchesCriteria(day(60, 31, 0), { lowMin: 32 })).toBe(false);
    expect(matchesCriteria(day(60, 32, 0), { lowMin: 32 })).toBe(true);
    expect(matchesCriteria(day(80, 65, 0), { lowMax: 60 })).toBe(false);
  });

  it('applies max chance of precip', () => {
    expect(matchesCriteria(day(75, 50, 5), { maxPrecipChance: 5 })).toBe(true);
    expect(matchesCriteria(day(75, 50, 6), { maxPrecipChance: 5 })).toBe(false);
  });

  it('applies max precip amount', () => {
    expect(
      matchesCriteria(day(75, 50, 30, 0.05), { maxPrecipAmount: 0.1 }),
    ).toBe(true);
    expect(
      matchesCriteria(day(75, 50, 30, 0.2), { maxPrecipAmount: 0.1 }),
    ).toBe(false);
    expect(matchesCriteria(day(75, 50, 30, 0.01), { maxPrecipAmount: 0 })).toBe(
      false,
    );
  });

  it('combines criteria (the "70-110 and 5% rain" example)', () => {
    const c = { highMin: 70, highMax: 110, maxPrecipChance: 5 };
    expect(matchesCriteria(day(78, 52, 0), c)).toBe(true);
    expect(matchesCriteria(day(78, 52, 20), c)).toBe(false);
    expect(matchesCriteria(day(62, 45, 0), c)).toBe(false);
  });
});

describe('summarizeCriteria', () => {
  it('describes the active bounds', () => {
    expect(
      summarizeCriteria({ highMin: 70, highMax: 110, maxPrecipChance: 5 }),
    ).toBe('High 70–110° · ≤5% precip');
    expect(summarizeCriteria({ lowMin: 32, maxPrecipAmount: 0 })).toBe(
      'Low ≥32° · no precip',
    );
    expect(summarizeCriteria({ highMax: 60, maxPrecipAmount: 0.1 })).toBe(
      'High ≤60° · ≤0.1"',
    );
  });
});

describe('computeMatches', () => {
  it('computes per-location, per-day and totals', () => {
    const result = computeMatches(
      {
        a: [day(75, 50, 0), day(60, 40, 0)],
        b: [day(50, 40, 80), day(80, 55, 0)],
        c: [day(40, 30, 90), day(45, 30, 90)],
      },
      { highMin: 70 },
      2,
    );
    expect(result.byLocation.a).toEqual([true, false]);
    expect(result.byLocation.b).toEqual([false, true]);
    expect(result.byLocation.c).toEqual([false, false]);
    expect(result.byDay).toEqual([true, true]);
    expect(result.matchingDays).toBe(2);
    expect(result.matchingLocations).toBe(2);
  });
});
