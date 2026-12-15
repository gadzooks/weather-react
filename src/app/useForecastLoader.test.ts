import { describe, expect, it } from 'vitest';
import { hasUpcomingDays } from './useForecastLoader';
import type { ForecastResponse } from '../interfaces/ForecastResponseInterface';

const withDates = (dates: string[]) => ({ dates }) as ForecastResponse;
const now = new Date(2026, 11, 15, 10); // Dec 15 2026, 10am local

describe('hasUpcomingDays', () => {
  it('is true when today or a later day is in the forecast', () => {
    expect(hasUpcomingDays(withDates(['2026-12-14', '2026-12-15']), now)).toBe(
      true,
    );
    expect(hasUpcomingDays(withDates(['2026-12-20']), now)).toBe(true);
  });

  it('is false when every day is past, e.g. a months-old cache', () => {
    expect(hasUpcomingDays(withDates(['2026-01-20', '2026-01-21']), now)).toBe(
      false,
    );
  });

  it('is false for an empty or missing date list', () => {
    expect(hasUpcomingDays(withDates([]), now)).toBe(false);
    expect(hasUpcomingDays({} as ForecastResponse, now)).toBe(false);
  });
});
