import { render } from '@testing-library/react';
import { parse } from 'fecha';
import { expect, it } from 'vitest';
import mockWeatherForecastNormalized from '../../../api/mockData';
import type {
  AlertsById,
  ForecastResponse,
} from '../../../interfaces/ForecastResponseInterface';
import { hikeScore } from '../../../utils/hikeScore';
import LocationDayTable from './LocationDayTable';

const response = mockWeatherForecastNormalized()
  .data as unknown as ForecastResponse;
const forecast = response.forecasts.byId.seattle.slice(0, 5);
const parsedDates = forecast.map((d) => parse(d.datetime, 'YYYY-MM-DD'));
// An alert that ends at noon on the third day: it covers days 1–3
const endsEpoch = new Date(`${forecast[2].datetime}T12:00:00`).getTime() / 1000;
const alertsById: AlertsById = {
  w1: {
    id: 'w1',
    event: 'Wind Advisory',
    headline: '',
    description: '',
    ends: '',
    link: '',
    endsEpoch,
  },
};

const renderTable = (alertIds: string[] | undefined) =>
  render(
    <LocationDayTable
      forecast={forecast}
      parsedDates={parsedDates}
      weekends={forecast.map(() => false)}
      alertDays={forecast.map(() => false)}
      alertIds={alertIds}
      alertsById={alertsById}
      // The forecast's full list decides the letter: w1 is the second, B
      letterIds={['other', 'w1']}
      now={endsEpoch * 1000 - 3 * 86400 * 1000}
      scores={forecast.map((d) => hikeScore(d))}
      showAqi={false}
    />,
  );

it('marks the days an alert covers with its letter, linking to it', () => {
  const { container } = renderTable(['w1']);
  const cells = container.querySelectorAll('tbody td.alerts-col');
  expect(cells).toHaveLength(forecast.length);
  const letters = [...cells].map((c) => c.textContent);
  expect(letters).toEqual(['B', 'B', 'B', '', '']);
  expect(cells[0].querySelector('a')?.getAttribute('href')).toBe('#w1');
});

it('has no alert column without alerts', () => {
  const { container } = renderTable([]);
  expect(container.querySelector('.alerts-col')).toBeNull();
});
