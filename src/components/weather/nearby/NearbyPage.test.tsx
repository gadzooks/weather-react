// Near me inside the app shell, with no main forecast
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { App } from '../../../App';
import forecastReducer from '../../../features/forecast/forecastSlice';
import nearbyReducer from '../../../features/nearby/nearbySlice';
import {
  LS_POINT_ENABLED_KEY,
  saveFlag,
} from '../../../features/forecast/pointForecast';
import {
  LS_NEARBY_KEY,
  type NearbyForecast,
} from '../../../features/nearby/nearbyForecast';
import { fetchNearbyForecast } from '../../../api/nearbyForecast';
import { fetchNwsAlerts } from '../../../api/nwsAlerts';
import NearbyPage from './NearbyPage';

vi.mock('../../../api/apiFetch', () => ({
  default: vi.fn(() => Promise.reject(new Error('no signal'))),
  warmUpApiSession: vi.fn(),
}));
vi.mock('../../../api/nearbyForecast');
vi.mock('../../../api/nwsAlerts');

const MIN = 60 * 1000;

function makeForecast(fetchedAt: number): NearbyForecast {
  const base = Math.floor(fetchedAt / (60 * MIN)) * 60 * MIN;
  const step = {
    temp: 30,
    feelsLike: 22,
    precip: 0.03,
    snow: 0.2,
    wind: 5,
    gust: 14,
  };
  return {
    latitude: 47.424,
    longitude: -121.413,
    elevationFt: 3028,
    steps: Array.from({ length: 104 }, (_, i) => ({
      ...step,
      start: base + i * 15 * MIN,
    })),
    hours: Array.from({ length: 51 }, (_, i) => ({
      ...step,
      start: base + i * 60 * MIN,
      precipProb: 80,
      cloudCover: 90,
      freezingLevel: 2000,
      fog: false,
      thunder: false,
    })),
    sunrises: [],
    sunsets: [],
    fetchedAt,
    alerts: null,
  };
}

const getCurrentPosition = vi.fn();

function open() {
  const store = configureStore({
    reducer: { forecast: forecastReducer, nearby: nearbyReducer },
    middleware: (d) => d({ serializableCheck: false }),
  });
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <App />,
        children: [
          { index: true, element: <p>The grid</p> },
          { path: 'near-me', element: <NearbyPage /> },
        ],
      },
    ],
    { initialEntries: ['/near-me'] },
  );
  return render(
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  getCurrentPosition.mockImplementation((ok) =>
    ok({ coords: { latitude: 47.42391, longitude: -121.41332 } }),
  );
  // jsdom has neither
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition },
  });
  vi.mocked(fetchNearbyForecast).mockImplementation(async () =>
    makeForecast(Date.now()),
  );
  vi.mocked(fetchNwsAlerts).mockResolvedValue([]);
});

it('asks for nothing until the user opts in', async () => {
  open();
  expect(getCurrentPosition).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Use my location' }));
  expect(
    await screen.findByRole('heading', { name: 'Snow for the next 24 hours' }),
  ).toBeInTheDocument();
  expect(fetchNearbyForecast).toHaveBeenCalledWith({
    latitude: 47.424,
    longitude: -121.413,
  });
});

it('shows though the main forecast failed, and opens an hour', async () => {
  saveFlag(LS_POINT_ENABLED_KEY, true);
  open();
  expect(await screen.findByText(/Near you, 3,028 ft/)).toBeInTheDocument();
  const [hour] = screen.getAllByRole('button', { name: /every 15 minutes/ });
  fireEvent.click(hour);
  expect(hour).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getAllByText('Snow').length).toBeGreaterThan(0);
  fireEvent.click(hour);
  expect(hour).toHaveAttribute('aria-expanded', 'false');
});

it('has no Refresh button: pull to refresh does that', async () => {
  saveFlag(LS_POINT_ENABLED_KEY, true);
  localStorage.setItem(LS_NEARBY_KEY, JSON.stringify(makeForecast(Date.now())));
  open();
  expect(await screen.findByText(/Updated just now/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Refresh/ })).toBeNull();
});

it('uses GPS only for a refresh the user asked for', async () => {
  saveFlag(LS_POINT_ENABLED_KEY, true);
  vi.mocked(fetchNearbyForecast).mockRejectedValueOnce(new Error('timeout'));
  localStorage.setItem(
    LS_NEARBY_KEY,
    JSON.stringify(makeForecast(Date.now() - 4 * 60 * MIN)),
  );
  open();
  // The update on open is low-power; Try again is the user asking
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(fetchNearbyForecast).toHaveBeenCalledTimes(2));
  const precise = getCurrentPosition.mock.calls.map(
    ([, , options]) => options.enableHighAccuracy,
  );
  expect(precise).toContain(false);
  expect(precise).toContain(true);
});

it('keeps the last forecast, with its age, when an update fails', async () => {
  saveFlag(LS_POINT_ENABLED_KEY, true);
  vi.mocked(fetchNearbyForecast).mockRejectedValue(new Error('timeout'));
  localStorage.setItem(
    LS_NEARBY_KEY,
    JSON.stringify(makeForecast(Date.now() - 4 * 60 * MIN)),
  );
  open();
  expect(
    await screen.findByText(/Couldn’t reach the weather service/),
  ).toBeInTheDocument();
  expect(screen.getByText(/Forecast from 4 h ago/)).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Now' })).toBeNull();
  expect(
    await screen.findByRole('button', { name: 'Try again' }),
  ).toBeEnabled();
});
