import { describe, expect, it } from 'vitest';
import {
  alertSpans,
  spansDuring,
  alertDayFlags,
  alertsForDate,
  alertUntil,
  isAlertExpired,
  locationAlertIds,
} from './alertDays';
import type { RegionsById } from '../interfaces/ForecastResponseInterface';
import type { AlertInterface } from '../interfaces/AlertInterface';

// Local time, so the end day doesn't depend on the test machine's time zone
const epoch = (y: number, m: number, d: number, h: number) =>
  new Date(y, m - 1, d, h).getTime() / 1000;

const alert = (id: string, endsEpoch: number): AlertInterface => ({
  id,
  event: 'Winter Storm Warning',
  headline: 'Winter Storm Warning issued',
  description: '',
  ends: '',
  link: '',
  endsEpoch,
});

const alertsById = {
  storm: alert('storm', epoch(2026, 12, 17, 16)), // ends Thu Dec 17, 4pm
  wind: alert('wind', epoch(2026, 12, 15, 22)), // ends Tue Dec 15, 10pm
};

describe('alertsForDate', () => {
  it('includes alerts that end on or after the date', () => {
    expect(
      alertsForDate(['storm', 'wind'], alertsById, '2026-12-15').map(
        (a) => a.id,
      ),
    ).toEqual(['storm', 'wind']);
    expect(
      alertsForDate(['storm', 'wind'], alertsById, '2026-12-17').map(
        (a) => a.id,
      ),
    ).toEqual(['storm']);
  });

  it('is empty after every alert has ended, or with no alerts', () => {
    expect(alertsForDate(['storm'], alertsById, '2026-12-18')).toEqual([]);
    expect(alertsForDate(undefined, alertsById, '2026-12-15')).toEqual([]);
    expect(alertsForDate(['storm'], null, '2026-12-15')).toEqual([]);
    expect(alertsForDate(['missing'], alertsById, '2026-12-15')).toEqual([]);
  });
  it('leaves out alerts that have ended by now, when given', () => {
    const now = epoch(2026, 12, 15, 23) * 1000; // after the wind ends
    expect(
      alertsForDate(['storm', 'wind'], alertsById, '2026-12-15', now).map(
        (a) => a.id,
      ),
    ).toEqual(['storm']);
  });
});

describe('alertsForDate with a later onset', () => {
  it('covers every day through the end, before the onset too', () => {
    // A Small Craft Advisory issued Tue for Wed 8am-6pm reads "until Wed
    // 6pm": both Tue and Wed are marked
    const later = {
      ...alert('later', epoch(2026, 12, 16, 18)),
      onsetEpoch: epoch(2026, 12, 16, 8),
    };
    const byId = { later };
    expect(alertsForDate(['later'], byId, '2026-12-15')).toEqual([later]);
    expect(alertsForDate(['later'], byId, '2026-12-16')).toEqual([later]);
    expect(alertsForDate(['later'], byId, '2026-12-17')).toEqual([]);
  });
});

describe('locationAlertIds', () => {
  it('collects ids from the location entries inside regions', () => {
    const regions = {
      allIds: ['a', 'b'],
      byId: {
        a: { name: 'a', locations: [{ name: 'pass', alertIds: ['x'] }] },
        b: {
          name: 'b',
          locations: [
            { name: 'pass', alertIds: ['x', 'y'] },
            { name: 'other', alertIds: ['z'] },
          ],
        },
      },
    } as unknown as RegionsById;
    expect(locationAlertIds(regions, 'pass')).toEqual(['x', 'y']);
    expect(locationAlertIds(regions, 'nowhere')).toEqual([]);
    expect(locationAlertIds(undefined, 'pass')).toEqual([]);
  });
});

describe('alertDayFlags', () => {
  const tueMorning = epoch(2026, 12, 15, 8) * 1000;

  it('flags each covered day', () => {
    expect(
      alertDayFlags(
        ['storm'],
        alertsById,
        ['2026-12-16', '2026-12-17', '2026-12-18'],
        tueMorning,
      ),
    ).toEqual([true, true, false]);
  });

  it('flags every day of a multi-day alert that started days ago', () => {
    const long = {
      ...alert('long', epoch(2026, 12, 17, 16)),
      onsetEpoch: epoch(2026, 12, 12, 4),
    };
    expect(
      alertDayFlags(
        ['long'],
        { long },
        ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'],
        tueMorning,
      ),
    ).toEqual([true, true, true, false]);
  });

  it('stops flagging an alert once it has ended', () => {
    const tueNight = epoch(2026, 12, 15, 23) * 1000;
    // wind ended Tue 10pm; storm still runs to Thu
    expect(
      alertDayFlags(['wind'], alertsById, ['2026-12-15'], tueMorning),
    ).toEqual([true]);
    expect(
      alertDayFlags(['wind'], alertsById, ['2026-12-15'], tueNight),
    ).toEqual([false]);
    expect(
      alertDayFlags(['wind', 'storm'], alertsById, ['2026-12-15'], tueNight),
    ).toEqual([true]);
  });
});

describe('isAlertExpired', () => {
  it('is true from the moment the alert ends', () => {
    const end = alertsById.wind.endsEpoch * 1000;
    expect(isAlertExpired(alertsById.wind, end - 1)).toBe(false);
    expect(isAlertExpired(alertsById.wind, end)).toBe(true);
    expect(isAlertExpired(undefined, end)).toBe(false);
  });
});

describe('alertUntil', () => {
  it('reads as a weekday and time', () => {
    expect(alertUntil(alertsById.storm)).toBe('until Thu 4pm');
    expect(alertUntil(alert('x', epoch(2026, 12, 15, 0)))).toBe(
      'until Tue 12am',
    );
  });
});

describe('alertSpans', () => {
  const HOUR = 3600 * 1000;
  const now = new Date(2026, 11, 18, 12).getTime();
  const make = (id: string, onsetH: number | null, endH: number) =>
    ({
      id,
      event: id,
      endsEpoch: (now + endH * HOUR) / 1000,
      ...(onsetH === null ? {} : { onsetEpoch: (now + onsetH * HOUR) / 1000 }),
    }) as AlertInterface;

  it('keeps alerts still in effect, from their onset (or now) to their end', () => {
    const spans = alertSpans(
      [make('later', 3, 10), make('no-onset', null, 2), make('over', -5, -1)],
      now,
    );
    expect(spans.map((s) => [s.alert.id, s.from, s.to])).toEqual([
      ['later', now + 3 * HOUR, now + 10 * HOUR],
      ['no-onset', now, now + 2 * HOUR],
    ]);
    expect(spansDuring(spans, now + HOUR, now + 2 * HOUR)).toHaveLength(1);
    expect(spansDuring(spans, now + 2 * HOUR, now + 3 * HOUR)).toHaveLength(0);
    expect(spansDuring(spans, now + 3 * HOUR, now + 4 * HOUR)).toHaveLength(1);
  });
});
