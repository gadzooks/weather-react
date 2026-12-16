import { forecastTempNow } from './hourNow';

const at = (iso: string) => Date.parse(iso) / 1000;

const days = [
  {
    hours: [
      { datetimeEpoch: at('2026-12-16T10:00:00Z'), temp: 30.4 },
      { datetimeEpoch: at('2026-12-16T11:00:00Z'), temp: 31.6 },
    ],
  },
  { hours: [{ datetimeEpoch: at('2026-12-17T00:00:00Z'), temp: 20 }] },
];

it('rounds the temperature of the hour that covers now', () => {
  expect(forecastTempNow(days, new Date('2026-12-16T10:59:00Z'))).toBe(30);
  expect(forecastTempNow(days, new Date('2026-12-16T11:00:00Z'))).toBe(32);
  expect(forecastTempNow(days, new Date('2026-12-17T00:30:00Z'))).toBe(20);
});

it('is null without hours or outside them', () => {
  expect(forecastTempNow([{}], new Date('2026-12-16T10:30:00Z'))).toBeNull();
  expect(forecastTempNow(undefined)).toBeNull();
  expect(forecastTempNow(days, new Date('2026-12-16T15:00:00Z'))).toBeNull();
});
