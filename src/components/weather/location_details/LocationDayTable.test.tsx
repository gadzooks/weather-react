import { fireEvent, render, screen } from '@testing-library/react';
import { parse } from 'fecha';
import { expect, it, vi } from 'vitest';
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
  w2: {
    id: 'w2',
    event: 'Flood Watch',
    headline: '',
    description: '',
    ends: '',
    link: '',
    endsEpoch,
  },
};

const renderTable = (
  alertIds: string[] | undefined,
  onDayClick?: (date: string) => void,
) =>
  render(
    <LocationDayTable
      forecast={forecast}
      parsedDates={parsedDates}
      weekends={forecast.map(() => false)}
      alertDays={forecast.map(() => false)}
      alertIds={alertIds}
      alertsById={alertsById}
      now={endsEpoch * 1000 - 3 * 86400 * 1000}
      scores={forecast.map((d) => hikeScore(d))}
      showAqi={false}
      onDayClick={onDayClick}
    />,
  );

it('marks the days an alert covers with one bolt, linking to it', () => {
  const { container } = renderTable(['w1']);
  const cells = container.querySelectorAll('tbody td.alerts-col');
  expect(cells).toHaveLength(forecast.length);
  const marked = [...cells].map((c) => !!c.querySelector('a.alert-mark'));
  expect(marked).toEqual([true, true, true, false, false]);
  expect(cells[0].querySelector('a')?.getAttribute('href')).toBe('#w1');
});

it("links a day with several alerts to the page's alerts box", () => {
  const { container } = renderTable(['w1', 'w2']);
  const bolt = container.querySelector('tbody td.alerts-col a.alert-mark');
  expect(bolt?.getAttribute('href')).toBe('#page-alerts');
  expect(bolt?.getAttribute('aria-label')).toMatch(/^2 alerts: /);
});

it('has no alert column without alerts', () => {
  const { container } = renderTable([]);
  expect(container.querySelector('.alerts-col')).toBeNull();
});

it('opens why a day scored as it did, without opening the day', () => {
  const onDayClick = vi.fn();
  const { container } = renderTable([], onDayClick);
  const score = hikeScore(forecast[0]);
  const button = screen.getAllByRole('button', { name: /^Hike score/ })[0];
  expect(button).toHaveAttribute('aria-expanded', 'false');

  fireEvent.click(button);
  expect(onDayClick).not.toHaveBeenCalled();
  expect(button).toHaveAttribute('aria-expanded', 'true');
  const why = container.querySelector('tr.hike-reasons-row');
  expect(why?.textContent).toContain(`${score.score}/100`);
  score.reasons.forEach((reason) => expect(why?.textContent).toContain(reason));

  // A second tap closes it; the rest of the row still opens the day
  fireEvent.click(button);
  expect(container.querySelector('tr.hike-reasons-row')).toBeNull();
  fireEvent.click(container.querySelectorAll('tbody tr')[0]);
  expect(onDayClick).toHaveBeenCalledWith(forecast[0].datetime);
});

it('keeps one day’s reasons open at a time', () => {
  const { container } = renderTable([]);
  const buttons = screen.getAllByRole('button', { name: /^Hike score/ });
  fireEvent.click(buttons[0]);
  fireEvent.click(buttons[1]);
  expect(container.querySelectorAll('tr.hike-reasons-row')).toHaveLength(1);
  expect(buttons[0]).toHaveAttribute('aria-expanded', 'false');
  expect(buttons[1]).toHaveAttribute('aria-expanded', 'true');
});
