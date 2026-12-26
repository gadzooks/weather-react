import { describe, expect, it } from 'vitest';
import mockWeatherForecastNormalized from '../../api/mockData';
import type { ForecastResponse } from '../../interfaces/ForecastResponseInterface';
import type { DailyForecastInterface } from '../../interfaces/DailyForecastInterface';
import forecastReducer, {
  mergeForecast,
  setPointEnabled,
  setPointForecast,
} from './forecastSlice';
import { mergedForecast } from './selectors';
import {
  alignDays,
  injectPointForecast,
  POINT_LOCATION,
  POINT_REGION,
  stripPointForecast,
  type PointForecast,
} from './pointForecast';

const base = () =>
  mockWeatherForecastNormalized().data as unknown as ForecastResponse;
const day = (datetime: string, tempmax = 50) =>
  ({ datetime, tempmax }) as DailyForecastInterface;

function point(dates: string[]): PointForecast {
  return {
    latitude: 47.61,
    longitude: -122.33,
    days: dates.map((d) => day(d)),
    alerts: [
      {
        id: 'a1',
        event: 'Winter Storm Warning',
        headline: '',
        description: '',
        ends: '',
        endsEpoch: 0,
        link: '',
      },
    ],
    fetchedAt: 0,
  };
}

describe('injectPointForecast', () => {
  it("keeps the service's fetch time through inject and strip", () => {
    const forecast = { ...base(), fetchedAt: 1_700_000_000_000 };
    const merged = injectPointForecast(forecast, point(forecast.dates));
    expect(merged.fetchedAt).toBe(forecast.fetchedAt);
    expect(stripPointForecast(merged).fetchedAt).toBe(forecast.fetchedAt);
  });

  it('adds "Near you" as the first region with its own alerts', () => {
    const forecast = base();
    const merged = injectPointForecast(forecast, point(forecast.dates));
    expect(merged.regions.allIds[0]).toBe(POINT_REGION);
    const loc = merged.regions.byId[POINT_REGION].locations[0];
    expect(loc.name).toBe(POINT_LOCATION);
    expect(loc.alertIds).toEqual([`${POINT_LOCATION}:a1`]);
    expect(merged.alertsById[`${POINT_LOCATION}:a1`].event).toBe(
      'Winter Storm Warning',
    );
    expect(merged.forecasts.byId[POINT_LOCATION]).toHaveLength(
      forecast.dates.length,
    );
  });

  it('is idempotent and can be stripped back to the original', () => {
    const forecast = base();
    const p = point(forecast.dates);
    const twice = injectPointForecast(injectPointForecast(forecast, p), p);
    expect(
      twice.regions.allIds.filter((id) => id === POINT_REGION),
    ).toHaveLength(1);
    expect(
      twice.allAlertIds.filter((id) => id.startsWith(POINT_LOCATION)),
    ).toHaveLength(1);
    // The mock has no alert fields; stripping leaves empty ones
    expect(stripPointForecast(twice)).toEqual({
      ...forecast,
      alertsById: {},
      allAlertIds: [],
    });
  });
});

describe('alignDays', () => {
  const now = new Date(2026, 11, 15, 12);

  it('fills past days the point lacks, so indexes line up', () => {
    const aligned = alignDays(
      ['2026-12-14', '2026-12-15', '2026-12-16'],
      [day('2026-12-15', 40), day('2026-12-16', 41)],
      now,
    );
    expect(aligned.map((d) => d.datetime)).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
    ]);
    expect(aligned[1].tempmax).toBe(40);
  });

  it('stops at the first missing day from today on', () => {
    const aligned = alignDays(
      ['2026-12-15', '2026-12-16', '2026-12-17'],
      [day('2026-12-15'), day('2026-12-17')],
      now,
    );
    expect(aligned.map((d) => d.datetime)).toEqual(['2026-12-15']);
  });
});

describe('forecast slice with My location', () => {
  it('keeps My location when the main forecast refreshes, drops it when turned off', () => {
    const forecast = base();
    let state = forecastReducer(undefined, setPointEnabled(true));
    state = forecastReducer(state, setPointForecast(point(forecast.dates)));
    state = forecastReducer(
      state,
      mergeForecast({ isLoaded: true, forecast, error: null }),
    );
    expect(mergedForecast(state)?.regions.allIds[0]).toBe(POINT_REGION);

    state = forecastReducer(
      state,
      mergeForecast({ isLoaded: true, forecast: base(), error: null }),
    );
    expect(mergedForecast(state)?.regions.allIds[0]).toBe(POINT_REGION);

    state = forecastReducer(state, setPointEnabled(false));
    expect(mergedForecast(state)?.regions.byId[POINT_REGION]).toBeUndefined();
    expect(state.point).toBeNull();
  });
});
