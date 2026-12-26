// Auto-refresh: an old forecast refreshes by itself, on open and on return
import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import forecastReducer from '../features/forecast/forecastSlice';
import { AUTO_REFRESH_MS, useForecastLoader } from './useForecastLoader';
import apiFetch from '../api/apiFetch';
import { loadForecastFromCache } from '../utils/forecastCache';

vi.mock('../api/apiFetch', () => ({ default: vi.fn() }));
vi.mock('../utils/forecastCache', () => ({
  loadForecastFromCache: vi.fn(),
  saveForecastToCache: vi.fn(),
}));
vi.mock('./usePointForecast', () => ({
  restorePointForecast: vi.fn(),
  updatePointForecast: vi.fn(),
}));
vi.mock('./passConditions', () => ({ updatePassConditions: vi.fn() }));

const today = new Date().toISOString().slice(0, 10);
const forecast = {
  dates: [today],
  regions: { byId: {}, allIds: [] },
  locations: { byId: {}, allIds: [] },
  forecasts: { byId: {} },
  alertsById: {},
  allAlertIds: [],
};
const fetchMock = vi.mocked(apiFetch);

function setup(cacheAgeMs: number) {
  vi.mocked(loadForecastFromCache).mockReturnValue({
    forecast,
    timestamp: Date.now() - cacheAgeMs,
    dataSource: 'real',
  } as unknown as ReturnType<typeof loadForecastFromCache>);
  const store = configureStore({ reducer: { forecast: forecastReducer } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  );
  const { result } = renderHook(() => useForecastLoader(), { wrapper });
  return Object.assign(store, { refresh: () => result.current.refresh() });
}

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify({ data: forecast }), {
      headers: { 'content-type': 'application/json' },
    }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

it('shows a fresh cache without fetching', () => {
  setup(10 * 60 * 1000);
  expect(fetchMock).not.toHaveBeenCalled();
});

it('refreshes a cache older than an hour on open, keeping it on screen', async () => {
  const store = setup(AUTO_REFRESH_MS + 60 * 1000);
  expect(store.getState().forecast.apiForecast).toBeTruthy();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await waitFor(() =>
    expect(
      Date.now() - (store.getState().forecast.cacheTimestamp ?? 0),
    ).toBeLessThan(5000),
  );
});

it('does not fetch an old cache while offline, then does once online', () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  setup(2 * AUTO_REFRESH_MS);
  expect(fetchMock).not.toHaveBeenCalled();

  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  act(() => {
    window.dispatchEvent(new Event('online'));
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('refreshes an old forecast when the app comes back to the screen', () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  setup(2 * AUTO_REFRESH_MS);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

describe('"Forecast updated" message', () => {
  const updated = vi.fn();
  beforeEach(() => {
    updated.mockReset();
    window.addEventListener('forecast-updated', updated);
  });
  afterEach(() => window.removeEventListener('forecast-updated', updated));

  const idle = (store: ReturnType<typeof setup>) =>
    waitFor(() => expect(store.getState().forecast.isRefreshing).toBeFalsy());

  it('stays quiet after an automatic refresh', async () => {
    const store = setup(2 * AUTO_REFRESH_MS);
    await idle(store);
    expect(store.getState().forecast.lastUpdateTime).toBeTruthy();
    expect(updated).not.toHaveBeenCalled();
  });

  it('shows after a refresh the user asked for', async () => {
    const store = setup(1000);
    await act(() => store.refresh());
    expect(updated).toHaveBeenCalledTimes(1);
  });

  it('shows when the user asks during an automatic refresh', async () => {
    const store = setup(2 * AUTO_REFRESH_MS);
    await act(() => store.refresh());
    await idle(store);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(updated).toHaveBeenCalledTimes(1);
  });

  it('a failed automatic refresh still reports the error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchMock.mockRejectedValue(new Error('Timeout'));
    const store = setup(2 * AUTO_REFRESH_MS);
    await waitFor(() =>
      expect(store.getState().forecast.refreshError).toBeTruthy(),
    );
    expect(store.getState().forecast.apiForecast).toBeTruthy();
    expect(updated).not.toHaveBeenCalled();
  });
});
