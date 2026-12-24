// Today at a place shows the same detail as Near me; other days, and today
// without it, show the day page
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { format } from 'fecha';
import forecastReducer, {
  mergeForecast,
} from '../../../features/forecast/forecastSlice';
import placeDetailReducer from '../../../features/placeDetail/placeDetailSlice';
import {
  loadSavedPlaces,
  savePlace,
} from '../../../features/placeDetail/savedPlaces';
import type { NearbyForecast } from '../../../features/nearby/nearbyForecast';
import type { ForecastResponse } from '../../../interfaces/ForecastResponseInterface';
import type { AlertInterface } from '../../../interfaces/AlertInterface';
import { fetchNearbyForecast } from '../../../api/nearbyForecast';
import { fetchNwsAlerts } from '../../../api/nwsAlerts';
import HourlyForecastPage from './HourlyForecastPage';

/** The day view: summary card and hour-by-hour chart */
const DAY_CHART = /^Hour by hour/;

vi.mock('../../../api/nearbyForecast');
vi.mock('../../../api/nwsAlerts');

const HOUR = 60 * 60 * 1000;
const dayAt = (i: number) =>
  format(new Date(Date.now() + i * 24 * HOUR), 'YYYY-MM-DD');

const PLACES = {
  seattle: { description: 'Seattle city', latitude: 47.6, longitude: -122.3 },
  paradise: { description: 'Paradise', latitude: 46.8, longitude: -121.7 },
  my_location: { description: 'My location', latitude: 47.1, longitude: -121 },
};

const alert = (id: string, event: string): AlertInterface => ({
  id,
  event,
  headline: event,
  description: event,
  ends: '',
  endsEpoch: Math.round(Date.now() / 1000) + 5 * 3600,
  link: '',
});

function makeForecast(regionKey = 'r'): ForecastResponse {
  const dates = [0, 1, 2].map(dayAt);
  const byId = Object.fromEntries(
    Object.entries(PLACES).map(([name, p]) => [
      name,
      { name, region: regionKey, alertIds: ['ours'], ...p },
    ]),
  );
  const hours = Array.from({ length: 24 }, (_, h) => ({
    datetime: `${String(h).padStart(2, '0')}:00:00`,
    temp: 40,
    feelslike: 40,
    precip: 0,
    precipprob: 0,
    windspeed: 3,
    windgust: 5,
    visibility: 10,
    cloudcover: 20,
    uvindex: 1,
  }));
  return {
    dates,
    locations: { byId, allIds: Object.keys(byId) },
    regions: {
      byId: {
        [regionKey]: {
          name: regionKey,
          description: 'R',
          locations: Object.values(byId),
        },
      },
      allIds: [regionKey],
    },
    forecasts: {
      byId: Object.fromEntries(
        Object.keys(byId).map((name) => [
          name,
          dates.map((datetime) => ({
            datetime,
            hours,
            tempmax: 45,
            tempmin: 35,
            sunrise: '07:50:00',
            sunset: '16:20:00',
          })),
        ]),
      ),
    },
    alertsById: { ours: alert('ours', 'Winter Storm Warning') },
    allAlertIds: ['ours'],
  } as unknown as ForecastResponse;
}

function makeDetail(
  { latitude, longitude }: { latitude: number; longitude: number },
  elevationFt: number,
): NearbyForecast {
  const base = Math.floor(Date.now() / HOUR) * HOUR;
  const step = {
    temp: 30,
    feelsLike: 30,
    precip: 0.03,
    snow: 0.2,
    wind: 5,
    gust: 9,
  };
  return {
    latitude,
    longitude,
    elevationFt,
    steps: Array.from({ length: 104 }, (_, i) => ({
      ...step,
      start: base + (i * HOUR) / 4,
    })),
    hours: Array.from({ length: 51 }, (_, i) => ({
      ...step,
      start: base + i * HOUR,
      precipProb: 80,
      cloudCover: 90,
      freezingLevel: 2000,
      fog: false,
      thunder: false,
    })),
    sunrises: [],
    sunsets: [],
    fetchedAt: Date.now(),
    alerts: null,
  };
}

const refreshForecast = vi.fn(async () => {});

function open(path: string, regionKey = 'r') {
  const store = configureStore({
    reducer: { forecast: forecastReducer, placeDetail: placeDetailReducer },
    middleware: (d) => d({ serializableCheck: false }),
  });
  store.dispatch(
    mergeForecast({
      isLoaded: true,
      forecast: makeForecast(regionKey),
      error: null,
      cacheTimestamp: Date.now(),
    }),
  );
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <Outlet context={{ refreshForecast }} />,
        children: [
          { path: 'near-me', element: <p>Near me page</p> },
          {
            path: 'location/:locationSlug/:date',
            element: <HourlyForecastPage />,
          },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>,
  );
  return router;
}

const getCurrentPosition = vi.fn();
const setOnline = (value: boolean) =>
  Object.defineProperty(navigator, 'onLine', { configurable: true, value });

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  setOnline(true);
  // jsdom has none (the day strip centres the current day)
  Element.prototype.scrollTo = vi.fn();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition },
  });
  vi.mocked(fetchNearbyForecast).mockImplementation(async (c) =>
    makeDetail(c, c.latitude === 46.8 ? 5436 : 194),
  );
  vi.mocked(fetchNwsAlerts).mockResolvedValue([]);
});
afterEach(() => setOnline(true));

it('shows the detail today, without asking for a position', async () => {
  open(`/location/seattle-city/${dayAt(0)}`);
  expect(
    await screen.findByRole('heading', { name: 'Snow for the next 24 hours' }),
  ).toBeInTheDocument();
  expect(screen.getByText('Elevation 194 ft')).toBeInTheDocument();
  expect(screen.queryByRole('group', { name: DAY_CHART })).toBeNull();
  expect(getCurrentPosition).not.toHaveBeenCalled();
});

it('shows other days as before and fetches nothing for them', async () => {
  open(`/location/seattle-city/${dayAt(1)}`);
  expect(
    await screen.findByRole('group', { name: DAY_CHART }),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Elevation/)).toBeNull();
  expect(fetchNearbyForecast).not.toHaveBeenCalled();
});

it('falls back to the day page when the detail fails, and tries again', async () => {
  vi.mocked(fetchNearbyForecast).mockRejectedValueOnce(new Error('down'));
  open(`/location/seattle-city/${dayAt(0)}`);
  expect(
    await screen.findByText(/Couldn’t load the hour-by-hour detail/),
  ).toBeInTheDocument();
  expect(screen.getByRole('group', { name: DAY_CHART })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Elevation 194 ft')).toBeInTheDocument();
  expect(screen.queryByRole('group', { name: DAY_CHART })).toBeNull();
});

it('works offline: the saved detail, or the day page', async () => {
  setOnline(false);
  savePlace('paradise', makeDetail(PLACES.paradise, 5436));
  open(`/location/paradise/${dayAt(0)}`);
  expect(await screen.findByText('Elevation 5,436 ft')).toBeInTheDocument();
  expect(screen.getByText(/No connection. Showing/)).toBeInTheDocument();
  cleanup();
  open(`/location/seattle-city/${dayAt(0)}`);
  expect(await screen.findByText(/No connection, so/)).toBeInTheDocument();
  expect(screen.getByRole('group', { name: DAY_CHART })).toBeInTheDocument();
  expect(fetchNearbyForecast).not.toHaveBeenCalled();
});

it('ignores a saved forecast from before the place was moved', async () => {
  savePlace('seattle', makeDetail({ latitude: 1, longitude: 1 }, 9999));
  open(`/location/seattle-city/${dayAt(0)}`);
  expect(screen.queryByText(/9,999/)).toBeNull();
  expect(await screen.findByText('Elevation 194 ft')).toBeInTheDocument();
});

it('never shows a late answer under another place', async () => {
  let answer = (_: NearbyForecast) => {};
  vi.mocked(fetchNearbyForecast).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        answer = resolve;
      }),
  );
  const router = open(`/location/seattle-city/${dayAt(0)}`);
  await act(() => router.navigate(`/location/paradise/${dayAt(0)}`));
  expect(await screen.findByText('Elevation 5,436 ft')).toBeInTheDocument();
  await act(async () => answer(makeDetail(PLACES.seattle, 194)));
  expect(screen.getByText('Elevation 5,436 ft')).toBeInTheDocument();
  expect(
    loadSavedPlaces()
      .map((p) => p.name)
      .sort(),
  ).toEqual(['paradise', 'seattle']);
});

it('adds new warnings and shows ones we already had once', async () => {
  vi.mocked(fetchNwsAlerts).mockResolvedValue([
    alert('urn:1', 'Winter Storm Warning'),
    alert('urn:2', 'Severe Thunderstorm Warning'),
  ]);
  open(`/location/seattle-city/${dayAt(0)}`);
  // The detail: one line at the top, the full alerts at the bottom
  const list = await screen.findByRole('region', { name: 'Alerts' });
  expect(
    await within(list).findByText('Severe Thunderstorm Warning'),
  ).toBeInTheDocument();
  expect(within(list).getAllByText('Winter Storm Warning')).toHaveLength(1);
  expect(screen.getByRole('link', { name: /^2 alerts until/ })).toHaveAttribute(
    'href',
    '#forecast-alerts',
  );
});

it('opens Near me for today at My location', async () => {
  open(`/location/my-location/${dayAt(0)}`);
  expect(await screen.findByText('Near me page')).toBeInTheDocument();
  expect(fetchNearbyForecast).not.toHaveBeenCalled();
});

describe('Cams tab', () => {
  it('has Forecast · Cams where the region has cameras, kept from day to day', async () => {
    const router = open(
      `/location/paradise/${dayAt(1)}?tab=cams`,
      'snowqualmie_region',
    );
    expect(
      (await screen.findByRole('button', { name: 'Cams' })).className,
    ).toContain('active');
    expect(screen.queryByRole('button', { name: 'Trip Reports' })).toBeNull();
    expect(document.querySelectorAll('.webcams img').length).toBeGreaterThan(0);
    expect(document.querySelector('.hour-chart')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Next day/ }));
    expect(router.state.location.search).toBe('?tab=cams');
    fireEvent.click(screen.getByRole('button', { name: 'Forecast' }));
    expect(router.state.location.search).toBe('');
    expect(document.querySelector('.hour-chart')).toBeTruthy();
  });

  it('has no tabs where the region has no cameras', async () => {
    open(`/location/paradise/${dayAt(1)}?tab=cams`);
    expect(await screen.findByRole('group', { name: DAY_CHART })).toBeTruthy();
    expect(document.querySelector('.hour-chart')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cams' })).toBeNull();
  });
});
