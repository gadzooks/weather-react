// The one-region page (/?region=…): its tabs
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import forecastReducer, {
  mergeForecast,
} from '../../../features/forecast/forecastSlice';
import type { ForecastResponse } from '../../../interfaces/ForecastResponseInterface';
import { WEBCAMS_BY_REGION } from '../../../model/webcams';
import SummaryTableLoader from './SummaryTableLoader';

function renderRegion(name: string) {
  const location = { name: 'place', description: 'Place', region: name };
  const forecast = {
    dates: [],
    regions: {
      byId: {
        [name]: {
          name,
          description: name,
          search_key: '',
          locations: [location],
        },
      },
      allIds: [name],
    },
    locations: { byId: { place: location }, allIds: ['place'] },
    forecasts: { byId: {} },
    alertsById: {},
    allAlertIds: [],
  } as unknown as ForecastResponse;
  const store = configureStore({ reducer: { forecast: forecastReducer } });
  store.dispatch(
    mergeForecast({ isLoaded: true, forecast, error: null } as Parameters<
      typeof mergeForecast
    >[0]),
  );
  const context = { showAqi: false, criteria: {}, setFilterOpen: () => {} };
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[`/?region=${name}`]}>
        <Routes>
          <Route element={<Outlet context={context} />}>
            <Route path='/' element={<SummaryTableLoader />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

it.each(Object.keys(WEBCAMS_BY_REGION))('has a Cams tab in %s', (name) => {
  const { container } = renderRegion(name);
  fireEvent.click(screen.getByRole('button', { name: 'Cams' }));
  expect(container.querySelectorAll('.webcams img').length).toBeGreaterThan(0);
  expect(container.querySelector('.summary-grid')).toBeNull();
});

it('has no Cams tab where the region has no cameras', () => {
  renderRegion('cities');
  expect(screen.queryByRole('button', { name: 'Cams' })).toBeNull();
});
