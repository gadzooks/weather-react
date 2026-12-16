// LocationDetails.test.tsx

import { fireEvent, render } from '@testing-library/react';
import { parse } from 'fecha';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from '../../../app/store';
import mockWeatherForecastNormalized from '../../../api/mockData';
import type {
  ForecastDates,
  ForecastResponse,
} from '../../../interfaces/ForecastResponseInterface';
import { calculateWeekends } from '../../../utils/date';
import { hikeScore } from '../../../utils/hikeScore';
import LocationDetail, { type LocationDetailProps } from './LocationDetail';

// Recharts needs ResizeObserver, which jsdom lacks
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}

    unobserve() {}

    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

function renderDetail(startIndex = 0) {
  const response = mockWeatherForecastNormalized()
    .data as unknown as ForecastResponse;
  const dates = response.dates.slice(startIndex);
  const parsedDates = dates.map((d: string) => parse(d, 'YYYY-MM-DD'));
  const forecastDates: ForecastDates = {
    dates,
    parsedDates,
    weekends: calculateWeekends(parsedDates),
  };
  const forecast = response.forecasts.byId.seattle.slice(startIndex);

  const props: LocationDetailProps = {
    forecast,
    forecastDetailsForLocation:
      '{"name":"seattle","description":"Cle Elum Area1","latitude":47.196943,"longitude":-120.939134,"sub_region":"767d751df8b6495999e96486d4d32d49","region":"snowqualmie_region","wtaRegionKey":"04d37e830680c65b61df474e7e655d64"}',
    forecastDates,
    alertsById: undefined,
    allAlertIds: undefined,
    locationSlug: 'cle-elum-area1',
    showAqi: true,
  };

  return {
    forecast,
    ...render(
      <Provider store={store}>
        <MemoryRouter>
          <LocationDetail {...props} />
        </MemoryRouter>
      </Provider>,
    ),
  };
}

it('renders one row per day with the shared hiking score', () => {
  const { container, forecast } = renderDetail();
  const scoreDots = container.querySelectorAll('.score-dot');
  expect(scoreDots).toHaveLength(forecast.length);

  const first = hikeScore(forecast[0]);
  expect(scoreDots[0].textContent).toBe(String(first.score));
  expect(scoreDots[0].className).toContain(`score-${first.rating}`);
});

it('shows only the days it is given (past days are sliced off upstream)', () => {
  const { container, forecast } = renderDetail(2);
  expect(container.querySelectorAll('.score-dot')).toHaveLength(
    forecast.length,
  );
  expect(container.querySelector('.date-cell')?.textContent).toMatch(
    /^Mon\s*19$/,
  );
});

it('has a Cams tab with the region webcams', () => {
  const { getByRole, container } = renderDetail();
  fireEvent.click(getByRole('button', { name: 'Cams' }));
  const images = container.querySelectorAll('.webcams img');
  expect(images.length).toBeGreaterThan(0);
  expect(images[0].getAttribute('src')).toMatch(
    /^https:\/\/images\.wsdot\.wa\.gov\/.+\.jpg\?t=\d+$/,
  );
});
