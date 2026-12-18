import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import forecastReducer from '../../../features/forecast/forecastSlice';
import mockWeatherForecastNormalized from '../../../api/mockData';
import type { ForecastResponse } from '../../../interfaces/ForecastResponseInterface';
import type { MatchedAreas } from '../../../interfaces/MatchedAreas';
import findMatchedAreas from '../../../utils/filterMatchedAreas';
import type { WeatherCriteria } from '../../../utils/weatherFilter';
import SummaryTable, { type SummaryTableProps } from './SummaryTable';

// Mock forecast dates start on 2021-04-17; pin "today" so they are upcoming
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2021-04-17T08:00:00'));
});

afterEach(() => {
  vi.useRealTimers();
});

function props(criteria: WeatherCriteria = {}): SummaryTableProps {
  const forecast = mockWeatherForecastNormalized()
    .data as unknown as ForecastResponse;
  const matchedAreas: MatchedAreas = findMatchedAreas(null, forecast.regions);
  return {
    matchedAreas,
    forecastResponse: forecast,
    criteria,
    onCriteriaChange: () => {},
    showAqi: true,
  };
}

function renderTable(criteria: WeatherCriteria = {}) {
  const store = configureStore({ reducer: { forecast: forecastReducer } });
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <SummaryTable {...props(criteria)} />
      </MemoryRouter>
    </Provider>,
  );
}

it('renders a snapshot', () => {
  const { asFragment } = renderTable();
  expect(asFragment()).toMatchSnapshot();
});

it('shows the high and the precip chance in each day cell', () => {
  const { container } = renderTable();
  const cells = container.querySelectorAll('td.day-cell');
  // 2 locations x 15 days
  expect(cells).toHaveLength(30);
  // Seattle 04-17: 75/47, 0% precip
  expect(cells[0].querySelector('.day-cell__high')?.textContent).toBe('75°');
  // The low is in the tooltip, not the cell
  expect(cells[0].querySelector('.day-cell__low')).toBeNull();
  expect(cells[0].querySelector('.day-cell__high')?.getAttribute('title')).toBe(
    'High 75° / low 47°',
  );
  // Seattle 04-23: 85.6% chance
  expect(cells[6].querySelector('.day-cell__precip')?.textContent).toBe('86%');
});

it('without a filter, marks no cells as match / no-match', () => {
  const { container } = renderTable();
  expect(container.querySelectorAll('td.no-match')).toHaveLength(0);
  expect(container.querySelectorAll('td.match')).toHaveLength(0);
  // The filter opens from the bottom bar; above the grid only "My location"
  expect(
    screen.queryByRole('button', { name: /Filter by weather/ }),
  ).toBeNull();
  expect(screen.getByRole('button', { name: /My location/ })).toBeTruthy();
});

it('hides locations with no matching day and dims non-matching cells', () => {
  const { container } = renderTable({ highMin: 76 });
  // Only Bonney Lake has a high >= 76 (77 and 76 on the first two days)
  expect(screen.queryByText('Seattle city')).toBeNull();
  expect(screen.getByText('Bonney Lake')).toBeTruthy();
  expect(container.querySelectorAll('td.match')).toHaveLength(2);
  expect(container.querySelectorAll('td.no-match')).toHaveLength(13);
  // Date headers with no match anywhere are dimmed
  expect(container.querySelectorAll('thead td.no-match-day')).toHaveLength(13);
  // Filter chip summarizes the criteria and counts
  expect(screen.getByText('High ≥76°')).toBeTruthy();
  expect(screen.getAllByText('2 days · 1 places').length).toBeGreaterThan(0);
});

it('shows an empty state when nothing matches', () => {
  const { container } = renderTable({ highMin: 100 });
  expect(screen.getByText('No days match these conditions.')).toBeTruthy();
  expect(container.querySelector('table')).toBeNull();
});

it('lists the alerts inside the grid scroll box, so they can be reached', () => {
  const { container } = renderTable();
  expect(
    container.querySelector('.summary-grid-wrapper .all-alerts'),
  ).toBeTruthy();
});

it('still lists the alerts when the filter matches nothing', () => {
  const { container } = renderTable({ highMin: 200 });
  expect(container.querySelector('.filter-empty')).toBeTruthy();
  expect(container.querySelectorAll('.all-alerts')).toHaveLength(1);
});
