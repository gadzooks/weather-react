import { fireEvent, render } from '@testing-library/react';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import { calculateWeekends } from '../../../utils/date';
import LocationDetailChart from './LocationDetailChart';

const day = (
  date: string,
  tempmax: number,
  tempmin: number,
  precip: number,
  extra: Partial<DailyForecastInterface> = {},
) =>
  ({
    datetime: date,
    tempmax,
    tempmin,
    precip,
    precipprob: precip ? 80 : 5,
    cloudcover: precip ? 90 : 10,
    preciptype: precip ? ['rain'] : null,
    ...extra,
  }) as DailyForecastInterface;

const now = new Date();
const dates = [0, 1, 2].map(
  (i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i),
);
const forecast = [
  day('d0', 46, 37, 0.4),
  day('d1', 31, 19, 0),
  day('d2', 33, 28, 0.6, { snow: 3, preciptype: ['snow'] }),
];

function renderChart() {
  return render(
    <LocationDetailChart
      forecast={forecast}
      forecastDates={{
        dates: forecast.map((d) => d.datetime),
        parsedDates: dates,
        weekends: calculateWeekends(dates),
      }}
    />,
  );
}

it('reads out today first: high / low and rain as on the grid', () => {
  const { container } = renderChart();
  const readout = container.querySelector('.day-chart__readout')!;
  expect(readout.textContent).toContain('Today');
  expect(readout.textContent).toContain('46° / 37°');
  expect(container.querySelector('.day-chart__wet')?.textContent).toBe(
    'Precipitation 80% · 0.4"',
  );
  // One range bar per day, rain bars only where it rains
  expect(container.querySelectorAll('.day-chart__temp')).toHaveLength(3);
  expect(container.querySelectorAll('.day-chart__precip')).toHaveLength(2);
  expect(container.querySelectorAll('.day-chart__precip--snow')).toHaveLength(
    1,
  );
});

it('arrow keys choose a day; a dry day says no rain', () => {
  const { container } = renderChart();
  const plot = container.querySelector('.day-chart__plot')!;
  fireEvent.keyDown(plot, { key: 'ArrowRight' });
  const readout = container.querySelector('.day-chart__readout')!;
  expect(readout.textContent).toContain('31° / 19°');
  expect(container.querySelector('.day-chart__wet')).toBeNull();
  fireEvent.keyDown(plot, { key: 'ArrowRight' });
  expect(container.querySelector('.day-chart__wet')?.textContent).toBe(
    'Precipitation 80% · 3.0" snow',
  );
  // Stops at the last day
  fireEvent.keyDown(plot, { key: 'ArrowRight' });
  expect(readout.textContent).toContain('33° / 28°');
});
