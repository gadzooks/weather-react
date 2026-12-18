import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { expect, it, vi } from 'vitest';
import forecastReducer, {
  mergeForecast,
} from '../../../features/forecast/forecastSlice';
import mockWeatherForecastNormalized from '../../../api/mockData';
import type { ForecastResponse } from '../../../interfaces/ForecastResponseInterface';
import AboutSection from './AboutSection';

vi.mock('../../../api/health', () => ({
  fetchServiceHealth: vi.fn().mockResolvedValue({
    build: {
      commit: 'abc1234',
      builtAt: '2026-12-16T20:00:00Z',
      changes: [
        { hash: 'abc1234', date: '2026-12-16T19:00:00Z', subject: 'Fix it' },
      ],
    },
  }),
}));

function renderAbout(fetchedAt?: number) {
  const store = configureStore({ reducer: { forecast: forecastReducer } });
  const forecast = mockWeatherForecastNormalized()
    .data as unknown as ForecastResponse;
  store.dispatch(
    mergeForecast({
      isLoaded: true,
      forecast: { ...forecast, fetchedAt },
      error: null,
    }),
  );
  return render(
    <Provider store={store}>
      <AboutSection isOpen />
    </Provider>,
  );
}

it("shows the service's build and how old its forecast data is", async () => {
  renderAbout(Date.now() - 2 * 3600_000);
  await waitFor(() =>
    expect(
      screen.getByText('abc1234', { selector: '.about-build__commit' }),
    ).toBeTruthy(),
  );
  expect(screen.getByText('Fix it')).toBeTruthy();
  expect(document.querySelector('.about-build__data-age')?.textContent).toMatch(
    /^Weather data fetched .+ · 2 hours ago$/,
  );
});

it('leaves the data age out when the service does not report it', async () => {
  renderAbout(undefined);
  await waitFor(() => expect(screen.getByText('Fix it')).toBeTruthy());
  expect(document.querySelector('.about-build__data-age')).toBeNull();
});
