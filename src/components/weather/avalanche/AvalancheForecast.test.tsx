import type { ReactElement } from 'react';
import {
  fireEvent,
  render as renderInDom,
  screen,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  fetchAvalancheDetail,
  fetchAvalancheZones,
} from '../../../api/avalanche';
import type { AvalancheZone } from '../../../utils/avalanche';
import AvalancheForecast from './AvalancheForecast';

// The credit line links to /avalanche-danger
const render = (ui: ReactElement) =>
  renderInDom(<MemoryRouter>{ui}</MemoryRouter>);

vi.mock('../../../api/avalanche');

const DAY = 24 * 60 * 60 * 1000;
const zone: AvalancheZone = {
  id: 3028,
  name: 'Snoqualmie Pass',
  dangerLevel: 4,
  travelAdvice: 'Very dangerous avalanche conditions.',
  link: 'https://nwac.us/forecasts/avalanche/snoqualmie-pass',
  offSeason: false,
  start: new Date(Date.now() - DAY / 2).toISOString(),
  end: new Date(Date.now() + DAY / 2).toISOString(),
  polygons: [
    [
      [
        [-121.6, 47.3],
        [-121.2, 47.3],
        [-121.2, 47.5],
        [-121.6, 47.5],
        [-121.6, 47.3],
      ],
    ],
  ],
};
const pass = { latitude: 47.42, longitude: -121.41 };
const seattle = { latitude: 47.6, longitude: -122.33 };

beforeEach(() => {
  vi.mocked(fetchAvalancheZones).mockResolvedValue([zone]);
  vi.mocked(fetchAvalancheDetail).mockResolvedValue({
    bottomLine: 'Heavy snow and wind will produce dangerous conditions.',
    today: { upper: 4, middle: 3, lower: 3 },
    tomorrow: { upper: 3, middle: 3, lower: 2 },
    problems: [
      { name: 'Storm Slab', likelihood: 'likely', size: [], locations: [] },
    ],
    expires: '2026-12-25T02:00:00+00:00',
  });
});

it('shows the danger and advice for the zone a place is in', async () => {
  render(<AvalancheForecast points={[pass]} />);
  expect(await screen.findByText('Snoqualmie Pass')).toBeInTheDocument();
  expect(screen.getByText('4 High')).toBeInTheDocument();
  expect(
    screen.getByText('Very dangerous avalanche conditions.'),
  ).toBeInTheDocument();
  expect(screen.getByText('Northwest Avalanche Center')).toBeInTheDocument();
  expect(
    screen.getByText(/^For information only, not a safety tool\./),
  ).toBeInTheDocument();
});

it('opens the bottom line, elevations and problems on a tap', async () => {
  render(<AvalancheForecast points={[pass]} />);
  const row = await screen.findByRole('button', { name: /Snoqualmie Pass/ });
  expect(row).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(row);
  expect(row).toHaveAttribute('aria-expanded', 'true');
  expect(
    await screen.findByText(/Heavy snow and wind will produce/),
  ).toBeInTheDocument();
  expect(screen.getByText('Above treeline')).toBeInTheDocument();
  expect(screen.getByText(/Storm Slab \(likely\)/)).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: /Full forecast on NWAC/ }),
  ).toHaveAttribute('href', zone.link);
  expect(fetchAvalancheDetail).toHaveBeenCalledWith(3028);
});

it('shows nothing for a place outside every zone', async () => {
  const { container } = render(<AvalancheForecast points={[seattle]} />);
  await vi.waitFor(() => expect(fetchAvalancheZones).toHaveBeenCalled());
  await Promise.resolve();
  expect(container).toBeEmptyDOMElement();
});

it('says when it failed, with Try again', async () => {
  vi.mocked(fetchAvalancheZones).mockRejectedValueOnce(new Error('down'));
  render(<AvalancheForecast points={[pass]} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Snoqualmie Pass')).toBeInTheDocument();
});
