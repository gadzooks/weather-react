// HourTable.test.tsx
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { NearbyForecast } from '../../../features/nearby/nearbyForecast';
import type { AlertInterface } from '../../../interfaces/AlertInterface';
import type { AlertSpan } from '../../../utils/alertDays';
import HourTable from './HourTable';

const at = (hour: number, minute = 0) =>
  new Date(2026, 11, 18, hour, minute).getTime();

const makeForecast = () =>
  ({
    hours: Array.from({ length: 12 }, (_, i) => ({
      start: at(6 + i),
      temp: 40,
      feelsLike: 40,
      precip: 0,
      snow: 0,
      precipProb: 0,
      wind: 3,
      gust: 5,
      cloudCover: 20,
      code: 0,
      cape: 0,
      freezingLevel: 5000,
      fog: false,
      thunder: false,
    })),
    sunrises: [at(7, 53)],
    // On the hour: belongs to the hour it starts
    sunsets: [at(16)],
  }) as unknown as NearbyForecast;

it('marks the hours the sun rises and sets in, with the time', () => {
  const forecast = makeForecast();
  render(<HourTable forecast={forecast} steps={[]} now={at(6)} />);

  const row = (name: string) => screen.getByLabelText(name).closest('tr');
  expect(row('sunrise 7:53am')?.textContent).toMatch(/^7am/);
  expect(row('sunset 4pm')?.textContent).toMatch(/^4pm/);
  expect(screen.getAllByRole('img')).toHaveLength(2);
});

it('names an alert over the hour it starts in, and marks the hours it covers', () => {
  const alert = (id: string, event: string, to: number) =>
    ({ id, event, endsEpoch: to / 1000 }) as AlertInterface;
  const spans: AlertSpan[] = [
    // Already on: named over the first hour
    { alert: alert('wind', 'Wind Advisory', at(8)), from: at(5), to: at(8) },
    {
      alert: alert('storm', 'Winter Storm Warning', at(12)),
      from: at(10, 30),
      to: at(12),
    },
  ];
  render(
    <HourTable
      forecast={makeForecast()}
      steps={[]}
      now={at(6)}
      alertSpans={spans}
      letterIds={['wind', 'storm']}
    />,
  );

  const rows = [...document.querySelectorAll('tbody tr')].map(
    (r) => `${r.classList.contains('is-alert') ? '!' : ''}${r.textContent}`,
  );
  expect(rows.slice(1, 4)).toEqual([
    'AWind Advisory · until Fri 8am',
    '!6amClear40°5mph',
    '!7am7:53Clear40°5mph',
  ]);
  expect(rows[4]).not.toMatch(/^!/);
  expect(rows.indexOf('BWinter Storm Warning · until Fri 12pm')).toBe(
    rows.findIndex((r) => r.includes('10am')) - 1,
  );
  expect(rows.filter((r) => r.startsWith('!'))).toHaveLength(4);

  fireEvent.click(screen.getByRole('link', { name: /Winter Storm Warning/ }));
  expect(window.location.hash).toBe('#storm');
});
