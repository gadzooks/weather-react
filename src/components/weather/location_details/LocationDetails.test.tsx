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
import { accountOf, type Account } from '../../../utils/useAccount';
import type { AccountUser } from '../../../api/session';

// No network: the Trip Reports tab fetches reports and avalanche zones. A
// request that never settles can't log after the file ends; a real one
// fails later, and under load that log outlives the test worker and fails
// the run ("Closing rpc while onUserConsoleLog was pending").
vi.mock('../../../api/retry', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../api/retry')>()),
  default: vi.fn(() => new Promise<Response>(() => {})),
}));

// Signed out unless a test signs in
const signedIn = vi.hoisted(() => ({ user: null as AccountUser | null }));
vi.mock('../../../utils/useAccount', async (importOriginal) => {
  const real =
    await importOriginal<typeof import('../../../utils/useAccount')>();
  return {
    ...real,
    useAccount: (): Account => real.accountOf(signedIn.user),
  };
});

interface RenderOptions {
  /** The location's own region field */
  region?: string;
  /** The grid's region key, as LocationDetailWrapper passes it */
  regionKey?: string;
  /** The page's URL, for ?tab= */
  url?: string;
}

function renderDetail(
  startIndex = 0,
  { region = 'snowqualmie_region', regionKey, url = '/' }: RenderOptions = {},
) {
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
    forecastDetailsForLocation: JSON.stringify({
      name: 'seattle',
      description: 'Cle Elum Area1',
      latitude: 47.196943,
      longitude: -120.939134,
      sub_region: '767d751df8b6495999e96486d4d32d49',
      region,
      wtaRegionKey: '04d37e830680c65b61df474e7e655d64',
    }),
    forecastDates,
    alertsById: undefined,
    locationSlug: 'cle-elum-area1',
    showAqi: true,
    regionKey,
  };

  return {
    forecast,
    ...render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[url]}>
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

it.each([
  'snowqualmie_region',
  'central_cascades',
  'mt_rainier',
  'olympic_np',
  'north_cascades',
])('has a Cams tab in %s', (region) => {
  const { queryByRole } = renderDetail(0, { region });
  expect(queryByRole('button', { name: 'Cams' })).not.toBeNull();
});

it('has no Cams tab where the region has no cameras', () => {
  const { queryByRole } = renderDetail(0, { region: 'cities' });
  expect(queryByRole('button', { name: 'Cams' })).toBeNull();
});

it("goes by the grid's region key over the location's own field", () => {
  const { queryByRole } = renderDetail(0, {
    region: 'unknown',
    regionKey: 'mt_rainier',
  });
  expect(queryByRole('button', { name: 'Cams' })).not.toBeNull();
});

describe('tab in the URL', () => {
  afterEach(() => {
    document.title = 'Weather';
  });

  it('opens on the tab in ?tab=, and names it in the page title', () => {
    const { getByRole, container } = renderDetail(0, { url: '/?tab=cams' });
    expect(getByRole('button', { name: 'Cams' }).className).toContain('active');
    expect(container.querySelectorAll('.webcams img').length).toBeGreaterThan(
      0,
    );
    expect(document.title).toBe('Cle Elum Area1 · Cams · Weather');
  });

  it('shows the forecast for ?tab=cams where there are no cameras', () => {
    // A member, so Trip Reports keeps the tab bar
    signedIn.user = { email: 'x@example.com', role: 'user' };
    const { getByRole } = renderDetail(0, {
      region: 'cities',
      url: '/?tab=cams',
    });
    expect(getByRole('button', { name: 'Forecast' }).className).toContain(
      'active',
    );
    expect(document.title).toBe('Cle Elum Area1 · Weather');
    signedIn.user = null;
  });

  it('names a tab picked on the page in the title', () => {
    signedIn.user = { email: 'x@example.com', role: 'user' };
    const { getByRole } = renderDetail();
    fireEvent.click(getByRole('button', { name: 'Trip Reports' }));
    expect(document.title).toBe('Cle Elum Area1 · Trip Reports · Weather');
    signedIn.user = null;
  });
});

describe('Trip Reports tab: members only', () => {
  afterEach(() => {
    signedIn.user = null;
  });

  it('has no tab for a signed-out visitor, even from a ?tab= link', () => {
    const { getByRole, queryByRole, container } = renderDetail(0, {
      url: '/?tab=trip-reports',
    });
    expect(queryByRole('button', { name: 'Trip Reports' })).toBeNull();
    expect(getByRole('button', { name: 'Forecast' }).className).toContain(
      'active',
    );
    expect(container.querySelector('.avy')).toBeNull();
    expect(container.querySelector('.trip-reports-container')).toBeNull();
  });

  it('has no tab for a signed-in non-member', () => {
    signedIn.user = { email: 'x@example.com', role: 'none' };
    const { queryByRole } = renderDetail(0, { url: '/?tab=trip-reports' });
    expect(queryByRole('button', { name: 'Trip Reports' })).toBeNull();
  });

  it('shows the tab to members and admins', () => {
    for (const role of ['user', 'admin'] as const) {
      signedIn.user = { email: 'x@example.com', role };
      const { getByRole, unmount } = renderDetail(0, {
        url: '/?tab=trip-reports',
      });
      expect(getByRole('button', { name: 'Trip Reports' }).className).toContain(
        'active',
      );
      unmount();
    }
  });
});

it('accountOf: trip reports only for user and admin', () => {
  expect(accountOf(null).can('tripReports')).toBe(false);
  expect(accountOf(null).isAdmin).toBe(false);
  expect(accountOf({ email: 'a', role: 'none' }).can('tripReports')).toBe(
    false,
  );
  const user = accountOf({ email: 'a', role: 'user' });
  expect([user.can('tripReports'), user.isAdmin]).toEqual([true, false]);
  const admin = accountOf({ email: 'a', role: 'admin' });
  expect([admin.can('tripReports'), admin.isAdmin]).toEqual([true, true]);
});
