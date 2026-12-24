// ForecastAlerts.test.tsx
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { AlertInterface } from '../../../interfaces/AlertInterface';
import { AlertsSummary } from './ForecastAlerts';

const at = (day: number, hour: number) =>
  new Date(2026, 11, day, hour).getTime();
const span = (id: string, event: string, to: number) => ({
  alert: { id, event, endsEpoch: to / 1000 } as AlertInterface,
  from: at(18, 9),
  to,
});

it('names one alert, and counts several up to the last end', () => {
  const { rerender } = render(
    <AlertsSummary
      spans={[span('a', 'Flood Watch', at(19, 18))]}
      letterIds={['a', 'b']}
    />,
  );
  expect(screen.getByRole('link').textContent).toBe(
    'AFlood Watch · until Sat 6pmDetails ↓',
  );

  rerender(
    <AlertsSummary
      spans={[
        span('a', 'Flood Watch', at(19, 18)),
        span('b', 'Wind Advisory', at(18, 21)),
      ]}
      letterIds={['a', 'b']}
    />,
  );
  expect(
    screen.getByRole('link', { name: /^2 alerts until Sat 6pm/ }),
  ).toHaveAttribute('href', '#forecast-alerts');
});

it('shows nothing without an alert in effect', () => {
  const { container } = render(<AlertsSummary spans={[]} letterIds={[]} />);
  expect(container).toBeEmptyDOMElement();
});
