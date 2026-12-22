// HourTable.test.tsx
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { NearbyForecast } from '../../../features/nearby/nearbyForecast';
import HourTable from './HourTable';

const at = (hour: number, minute = 0) =>
  new Date(2026, 11, 18, hour, minute).getTime();

it('marks the hours the sun rises and sets in, with the time', () => {
  const forecast = {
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
  } as unknown as NearbyForecast;
  render(<HourTable forecast={forecast} steps={[]} now={at(6)} />);

  const row = (name: string) => screen.getByLabelText(name).closest('tr');
  expect(row('sunrise 7:53am')?.textContent).toMatch(/^7am/);
  expect(row('sunset 4pm')?.textContent).toMatch(/^4pm/);
  expect(screen.getAllByRole('img')).toHaveLength(2);
});
