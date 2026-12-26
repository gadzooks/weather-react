// The one-region page (/?region=…): its tabs and alerts
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import forecastReducer, {
  mergeForecast,
} from '../../../features/forecast/forecastSlice';
import type { ForecastResponse } from '../../../interfaces/ForecastResponseInterface';
import { WEBCAMS_BY_REGION } from '../../../model/webcams';
import SummaryTableLoader from './SummaryTableLoader';

function renderPage(url: string, data: object) {
  const forecast = data as unknown as ForecastResponse;
  const store = configureStore({ reducer: { forecast: forecastReducer } });
  store.dispatch(
    mergeForecast({ isLoaded: true, forecast, error: null } as Parameters<
      typeof mergeForecast
    >[0]),
  );
  const context = { showAqi: false, criteria: {}, setFilterOpen: () => {} };
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route element={<Outlet context={context} />}>
            <Route path='/' element={<SummaryTableLoader />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

function renderRegion(name: string, query = '') {
  const location = { name: 'place', description: 'Place', region: name };
  return renderPage(`/?region=${name}${query}`, {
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
  });
}

it.each(Object.keys(WEBCAMS_BY_REGION))(
  'has a Cams tab in %s',
  async (name) => {
    const { container } = renderRegion(name);
    fireEvent.click(screen.getByRole('button', { name: 'Cams' }));
    // The tab's code loads when first opened
    await waitFor(() =>
      expect(container.querySelectorAll('.webcams img').length).toBeGreaterThan(
        0,
      ),
    );
    expect(container.querySelector('.summary-grid')).toBeNull();
  },
);

it('has no Cams tab where the region has no cameras', () => {
  renderRegion('cities');
  expect(screen.queryByRole('button', { name: 'Cams' })).toBeNull();
});

it('opens on the tab in ?tab=, and names the region and tab in the title', () => {
  const [name] = Object.keys(WEBCAMS_BY_REGION);
  const { container } = renderRegion(name, '&tab=cams');
  expect(screen.getByRole('button', { name: 'Cams' }).className).toContain(
    'active',
  );
  expect(container.querySelector('.summary-grid')).toBeNull();
  expect(document.title).toBe(`${name} · Cams · Weather`);
});

it('shows the forecast for ?tab=cams where the region has no cameras', () => {
  const { container } = renderRegion('cities', '&tab=cams');
  // No cameras and no trip reports: no tabs at all, just the grid
  expect(screen.queryByRole('button', { name: 'Forecast' })).toBeNull();
  expect(container.querySelector('.summary-grid')).not.toBeNull();
  expect(document.title).toBe('cities · Weather');
});

it('has no Trip Reports tab where the region has no WTA region', () => {
  const [name] = Object.keys(WEBCAMS_BY_REGION);
  renderRegion(name, '&tab=trip-reports');
  expect(screen.queryByRole('button', { name: 'Trip Reports' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Forecast' }).className).toContain(
    'active',
  );
});

describe('alerts', () => {
  const region = (name: string, alertIds: string[]) => ({
    name,
    description: name,
    search_key: '',
    locations: [{ name: `${name} place`, description: name, alertIds }],
  });
  const alert = (id: string, event: string) => ({
    id,
    event,
    description: '',
    endsEpoch: Math.round(Date.now() / 1000) + 7200,
  });
  const forecast = {
    dates: [],
    regions: {
      byId: {
        north: region('north', ['a1']),
        south: region('south', ['a2']),
        east: region('east', []),
      },
      allIds: ['north', 'south', 'east'],
    },
    locations: { byId: {}, allIds: [] },
    forecasts: { byId: {} },
    alertsById: {
      a1: alert('a1', 'Flood Watch'),
      a2: alert('a2', 'High Wind'),
    },
    allAlertIds: ['a1', 'a2'],
  };
  const listed = (container: HTMLElement) =>
    [...container.querySelectorAll('.all-alerts .alert-summary')].map((el) => [
      el.querySelector('.alert-icon')?.textContent,
      el.querySelector('.alert-event')?.textContent,
    ]);

  it('lists only the alerts of the region, and marks its places with one bolt', () => {
    const { container } = renderPage('/?region=south', forecast);
    // One alert: the line names it; its place has one mark, no letters
    expect(listed(container)).toEqual([['', 'High Wind']]);
    const marks = container.querySelectorAll('td.alerts-cell .alert-mark');
    expect(marks).toHaveLength(1);
    expect(marks[0].getAttribute('aria-label')).toBe('1 alert: High Wind');
  });

  it('has no alerts or alerts column where the region has none', () => {
    const { container } = renderPage('/?region=east', forecast);
    expect(listed(container)).toEqual([]);
    expect(container.querySelector('.alerts-header')).toBeNull();
  });

  it('says only how many alerts and until when on the full grid, the rest a tap away', () => {
    const { container } = renderPage('/', forecast);
    const line = screen.getByRole('button', { name: /2 weather alerts/ });
    expect(line.textContent).toMatch(/until/);
    expect(listed(container)).toHaveLength(1);
    fireEvent.click(line);
    // One row per place with alerts, in the grid's order, by its name
    const rows = [...container.querySelectorAll('.grid-alerts__place')];
    expect(
      rows.map((r) => r.querySelector('.alert-event')?.textContent),
    ).toEqual(['north', 'south']);
    expect(rows[0].textContent).toMatch(/Flood Watch.*until/);
    // A place shows only its own alerts, in full
    fireEvent.click(rows[1].querySelector('button') as HTMLElement);
    expect(container.querySelectorAll('.grid-alerts__place')).toHaveLength(0);
    const shown = [...container.querySelectorAll('.alert-group__list .alert')];
    expect(
      shown.map((a) => a.querySelector('.alert-event')?.textContent),
    ).toEqual(['High Wind']);
    expect(
      shown[0].querySelector('.alert-summary')?.getAttribute('aria-expanded'),
    ).toBe('true');
    // And back to all of them
    fireEvent.click(
      screen.getByRole('button', { name: 'All 2 weather alerts' }),
    );
    expect(container.querySelectorAll('.grid-alerts__place')).toHaveLength(2);
  });

  it('hides alerts that have ended: no bolt, no list line', () => {
    const ended = {
      ...forecast,
      alertsById: {
        ...forecast.alertsById,
        a1: { ...forecast.alertsById.a1, endsEpoch: Date.now() / 1000 - 60 },
      },
    };
    const { container } = renderPage('/', ended);
    expect(container.querySelectorAll('.alert-mark')).toHaveLength(1);
    expect(listed(container)).toEqual([['', 'High Wind']]);
  });

  it("shows only a place's alerts from its bolt", () => {
    const { container } = renderPage('/', forecast);
    const bolts = container.querySelectorAll('.alert-mark');
    expect(bolts).toHaveLength(2);
    fireEvent.click(bolts[1]);
    expect(listed(container)[0][1]).toBe('south');
    expect(
      [...container.querySelectorAll('.alert-group__list .alert-event')].map(
        (e) => e.textContent,
      ),
    ).toEqual(['High Wind']);
    // Its line closes it, back to the one line
    fireEvent.click(
      container.querySelector('.all-alerts .alert-summary') as HTMLElement,
    );
    expect(
      screen.getByRole('button', { name: /2 weather alerts/ }),
    ).toBeTruthy();
  });
});
