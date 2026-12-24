// The date page: one day at every place, with the home grid's filter
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { format } from 'fecha';
import forecastReducer, {
  mergeForecast,
} from '../../../features/forecast/forecastSlice';
import type { ForecastResponse } from '../../../interfaces/ForecastResponseInterface';
import type { WeatherCriteria } from '../../../utils/weatherFilter';
import DateDetail from './DateDetail';

const DAY = 24 * 60 * 60 * 1000;
const dayAt = (i: number) =>
  format(new Date(Date.now() + i * DAY), 'YYYY-MM-DD');

// High temperature per place on each of three days
const PLACES: Record<string, { region: string; highs: number[] }> = {
  seattle: { region: 'cities', highs: [50, 72, 50] },
  tacoma: { region: 'cities', highs: [52, 52, 52] },
  paradise: { region: 'mountains', highs: [30, 30, 75] },
};

function makeForecast(): ForecastResponse {
  const dates = [0, 1, 2].map(dayAt);
  const byId = Object.fromEntries(
    Object.entries(PLACES).map(([name, p]) => [
      name,
      {
        name,
        region: p.region,
        description: `${name} place`,
        latitude: 47,
        longitude: -122,
      },
    ]),
  );
  const regionIds = ['cities', 'mountains'];
  return {
    dates,
    locations: { byId, allIds: Object.keys(byId) },
    regions: {
      byId: Object.fromEntries(
        regionIds.map((id) => [
          id,
          {
            name: id,
            description: `${id} region`,
            locations: Object.values(byId).filter((l) => l.region === id),
          },
        ]),
      ),
      allIds: regionIds,
    },
    forecasts: {
      byId: Object.fromEntries(
        Object.entries(PLACES).map(([name, p]) => [
          name,
          dates.map((datetime, i) => ({
            datetime,
            tempmax: p.highs[i],
            tempmin: 35,
            precip: 0,
            precipprob: 0,
            cloudcover: 20,
            windspeed: 3,
            winddir: 180,
            hours: [],
          })),
        ]),
      ),
    },
    alertsById: {},
    allAlertIds: [],
  } as unknown as ForecastResponse;
}

function Shell({ initial }: { initial: WeatherCriteria }) {
  const [criteria, setCriteria] = useState(initial);
  const [isFilterOpen, setFilterOpen] = useState(false);
  return (
    <Outlet
      context={{
        showAqi: false,
        refreshForecast: async () => {},
        criteria,
        setCriteria,
        isFilterOpen,
        setFilterOpen,
      }}
    />
  );
}

function open(day: number, criteria: WeatherCriteria = {}) {
  const store = configureStore({
    reducer: { forecast: forecastReducer },
    middleware: (d) => d({ serializableCheck: false }),
  });
  store.dispatch(
    mergeForecast({
      isLoaded: true,
      forecast: makeForecast(),
      error: null,
      cacheTimestamp: Date.now(),
    }),
  );
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <Shell initial={criteria} />,
        children: [{ path: ':date', element: <DateDetail /> }],
      },
    ],
    { initialEntries: [`/${dayAt(day)}`] },
  );
  render(
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>,
  );
}

const placeNames = () =>
  screen.queryAllByRole('rowheader').map((th) => th.textContent);

beforeEach(() => {
  Element.prototype.scrollTo = vi.fn();
});

it('shows every place with no filter, and no filter line', () => {
  open(0);
  expect(placeNames()).toEqual([
    'seattle place',
    'tacoma place',
    'paradise place',
  ]);
  expect(screen.queryByRole('button', { name: /Edit filter/ })).toBeNull();
});

it("leaves out places that don't match the filter on this day", () => {
  open(1, { highMin: 70 });
  expect(placeNames()).toEqual(['seattle place']);
  // A region with no match left goes too
  expect(screen.queryByText('mountains region')).toBeNull();
  expect(screen.getByRole('button', { name: /Edit filter/ })).toHaveTextContent(
    '1 of 3 places',
  );
});

it('says when nothing matches, and clears the filter', () => {
  open(0, { highMin: 70 });
  expect(
    screen.getByText(/No places match these conditions on/),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByText('Clear filter'));
  expect(placeNames()).toHaveLength(3);
});

it('opens the filter sheet in place from the filter line', () => {
  open(2, { highMin: 70 });
  expect(placeNames()).toEqual(['paradise place']);
  fireEvent.click(screen.getByRole('button', { name: /Edit filter/ }));
  const sheet = screen.getByRole('dialog', { name: 'Filter by weather' });
  expect(
    within(sheet).getByRole('button', { name: 'Show 1 place' }),
  ).toBeInTheDocument();
});
