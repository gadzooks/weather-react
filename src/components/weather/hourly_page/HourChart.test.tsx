import { fireEvent, render } from '@testing-library/react';
import type { HourlyForecastInterface } from '../../../interfaces/HourlyForecastInterface';
import HourChart from './HourChart';

const hours = Array.from(
  { length: 24 },
  (_, i) =>
    ({
      datetime: `${String(i).padStart(2, '0')}:00:00`,
      temp: 30 + i,
      feelslike: i === 13 ? 30 + i - 8 : 30 + i,
      precip: i === 13 ? 0.05 : 0,
      precipprob: i === 13 ? 60 : 5,
      preciptype: i === 13 ? ['rain'] : null,
      snow: 0,
      windspeed: 5,
      windgust: i === 13 ? 18 : 5,
      cloudcover: 50,
    }) as HourlyForecastInterface,
);

const readout = (c: HTMLElement) =>
  c.querySelector('.hour-chart__readout')!.textContent;

it('opens on noon and reads the chosen hour out above the chart', () => {
  const { container } = render(
    <HourChart hours={hours} sunrise='07:55:00' sunset='16:22:00' />,
  );
  expect(readout(container)).toMatch(/^Noon42°/);
  // Dry, calm: no rain line, no gusts
  expect(container.querySelector('.hour-chart__wet')).toBeNull();
  expect(readout(container)).toContain('Wind 5 mph');
  expect(readout(container)).not.toContain('gusts');

  fireEvent.keyDown(container.querySelector('.hour-chart__plot')!, {
    key: 'ArrowRight',
  });
  expect(readout(container)).toMatch(/^1 PM43° feels 35°/);
  expect(container.querySelector('.hour-chart__wet')?.textContent).toBe(
    'Precipitation 60% · 0.05"',
  );
  expect(readout(container)).toContain('Wind 5 mph, gusts 18');
  // A bar only from 10%: the one rainy hour
  expect(container.querySelectorAll('.hour-chart__precip')).toHaveLength(1);
  // Night before sunrise and after sunset, in all three panels
  expect(container.querySelectorAll('.hour-chart__night')).toHaveLength(6);
});

it('opens on the current hour today', () => {
  const { container } = render(
    <HourChart hours={hours} sunrise={null} sunset={null} currentHour={7} />,
  );
  expect(readout(container)).toMatch(/^7 AM37°/);
});
