// PrecipStrip.test.tsx
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { NearbyForecast } from '../../../features/nearby/nearbyForecast';
import type { AlertInterface } from '../../../interfaces/AlertInterface';
import type { TimelineStep } from '../../../utils/nowcast';
import PrecipStrip from './PrecipStrip';

const MIN = 60 * 1000;
const now = new Date(2026, 11, 18, 12).getTime();
const steps: TimelineStep[] = Array.from({ length: 96 }, (_, i) => ({
  start: now + i * 15 * MIN,
  // Rain from 1pm to 2pm
  precip: i >= 4 && i < 8 ? 0.03 : 0,
  snow: 0,
  temp: 40 - i / 10,
  gust: 12,
  estimated: i >= 8,
}));
const forecast = {
  sunrises: [],
  sunsets: [],
  fetchedAt: now,
} as unknown as NearbyForecast;
const storm = {
  id: 'storm',
  event: 'Winter Storm Warning',
  endsEpoch: (now + 5 * 60 * MIN) / 1000,
} as AlertInterface;

it('reads out the first rain, then the time the arrow keys choose', () => {
  render(
    <PrecipStrip
      forecast={forecast}
      steps={steps}
      spells={[]}
      now={now}
      alertSpans={[
        { alert: storm, from: now + 75 * MIN, to: now + 5 * 60 * MIN },
      ]}
      letterIds={['storm']}
    />,
  );
  const readout = () =>
    document.querySelector('.nearby-strip__readout')?.textContent;
  expect(readout()).toBe('1pmRain 0.03"40°, gusts 12 mph');

  const plot = screen.getByRole('group', { name: /Arrow keys/ });
  fireEvent.keyDown(plot, { key: 'ArrowRight' });
  expect(readout()).toBe(
    '1:15pmRain 0.03"40°, gusts 12 mphA Winter Storm Warning',
  );
  fireEvent.keyDown(plot, { key: 'ArrowRight' });
  fireEvent.keyDown(plot, { key: 'ArrowRight' });
  fireEvent.keyDown(plot, { key: 'ArrowRight' });
  expect(readout()).toBe(
    '2pmDry39°, gusts 12 mphEstimatedA Winter Storm Warning',
  );
  // The storm's hours are tinted
  expect(document.querySelectorAll('.nearby-strip__alert')).toHaveLength(1);
});
