import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import { expect, it, vi } from 'vitest';
import forecastReducer, {
  mergeForecast,
} from '../../../features/forecast/forecastSlice';
import mockWeatherForecastNormalized from '../../../api/mockData';
import type { ForecastResponse } from '../../../interfaces/ForecastResponseInterface';
import AboutSection, { deployedAgo } from './AboutSection';

vi.mock('../../../api/health', () => ({
  fetchServiceHealth: vi.fn().mockResolvedValue({
    build: {
      commit: 'abc1234',
      builtAt: new Date(Date.now() - 3 * 86400_000).toISOString(),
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
      <MemoryRouter>
        <AboutSection isOpen />
      </MemoryRouter>
    </Provider>,
  );
}

it('shows when the service was deployed and how old its forecast data is', async () => {
  renderAbout(Date.now() - 2 * 3600_000);
  expect(await screen.findByText('Last deployed 3 days ago')).toBeTruthy();
  // Only the app lists its version and changes
  expect(screen.queryByText('abc1234')).toBeNull();
  expect(screen.queryByText('Fix it')).toBeNull();
  expect(document.querySelector('.about-build__data-age')?.textContent).toMatch(
    /^Weather data fetched .+ · 2 hours ago$/,
  );
});

it('leaves the data age out when the service does not report it', async () => {
  renderAbout(undefined);
  await screen.findByText('Last deployed 3 days ago');
  expect(document.querySelector('.about-build__data-age')).toBeNull();
});

it('says the app is for information only, without liability', async () => {
  renderAbout(undefined);
  await screen.findByText('Last deployed 3 days ago');
  expect(
    screen.getByText(/^For information and fun only\..*no liability/),
  ).toBeInTheDocument();
});

it('counts hours, then days, then months', () => {
  const ago = (days: number) =>
    deployedAgo(new Date(Date.now() - days * 86400_000).toISOString());
  expect(ago(0.2)).toBe('4 hours ago');
  expect(ago(1)).toBe('1 day ago');
  expect(ago(30)).toBe('30 days ago');
  expect(ago(31)).toBe('1 month ago');
  expect(ago(200)).toBe('6 months ago');
  expect(deployedAgo(null)).toBeNull();
});

it('links the landing page, which opens by itself only once', () => {
  renderAbout();
  expect(
    screen.getByRole('link', { name: 'What this app does ›' }),
  ).toHaveAttribute('href', '/welcome');
});
