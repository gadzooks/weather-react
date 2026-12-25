import type { AlertInterface } from '../../interfaces/AlertInterface';
import type { ForecastResponse } from '../../interfaces/ForecastResponseInterface';
import { locationAlertIds } from '../../utils/alertDays';
import { dedupeAlerts } from './dedupeAlerts';
import forecastReducer, {
  mergeForecast,
  setPasses,
  setPointForecast,
} from './forecastSlice';

const WIND =
  '* WHAT...East winds 20 to 35 mph with gusts of 50 to 60 mph possible.\n* WHERE...Foothills and valleys of central King County.';

const alert = (id: string, extra: Partial<AlertInterface> = {}) => ({
  id,
  event: 'High Wind Watch',
  headline: `High Wind Watch issued December 25 (${id})`,
  description: WIND,
  ends: '2026-12-27T11:00:00',
  endsEpoch: 1798398000,
  link: `https://alerts.weather.gov/${id}`,
  ...extra,
});

function forecast(alerts: AlertInterface[], ids: Record<string, string[]>) {
  const loc = (name: string) => ({
    name,
    region: 'cascades',
    description: name,
    latitude: 0,
    longitude: 0,
    alertIds: ids[name],
  });
  const names = Object.keys(ids);
  return {
    dates: ['2026-12-25'],
    regions: {
      byId: {
        cascades: {
          name: 'cascades',
          description: 'Cascades',
          locations: names.map(loc),
        },
      },
      allIds: ['cascades'],
    },
    locations: {
      byId: Object.fromEntries(names.map((n) => [n, loc(n)])),
      allIds: names,
    },
    forecasts: { byId: {} },
    alertsById: Object.fromEntries(alerts.map((a) => [a.id, a])),
    allAlertIds: alerts.map((a) => a.id),
  } as unknown as ForecastResponse;
}

describe('dedupeAlerts', () => {
  it('keeps one copy of the same alert under the first id, for every location that had one', () => {
    const f = dedupeAlerts(
      forecast(
        [
          alert('flood', {
            event: 'Coastal Flood Watch',
            description: 'Tides',
          }),
          alert('wind-zone-1'),
          // Another forecast zone's copy, its text wrapped differently
          alert('wind-zone-2', { description: WIND.replace(/ /g, '\n') }),
          alert('my_location:wind'),
        ],
        {
          north_bend: ['wind-zone-1'],
          snoqualmie: ['flood', 'wind-zone-2'],
          my_location: ['my_location:wind'],
        },
      ),
    );
    expect(f.allAlertIds).toEqual(['flood', 'wind-zone-1']);
    expect(Object.keys(f.alertsById)).toEqual(['flood', 'wind-zone-1']);
    expect(locationAlertIds(f.regions, 'snoqualmie')).toEqual([
      'flood',
      'wind-zone-1',
    ]);
    expect(f.locations.byId.snoqualmie.alertIds).toEqual([
      'flood',
      'wind-zone-1',
    ]);
    expect(locationAlertIds(f.regions, 'my_location')).toEqual(['wind-zone-1']);
  });

  it('lists a location once even when it had two copies', () => {
    const f = dedupeAlerts(
      forecast([alert('a'), alert('b')], { north_bend: ['a', 'b'] }),
    );
    expect(locationAlertIds(f.regions, 'north_bend')).toEqual(['a']);
  });

  it('keeps alerts that differ in kind, end or text', () => {
    const before = forecast(
      [
        alert('watch'),
        alert('warning', { event: 'High Wind Warning' }),
        alert('extended', { endsEpoch: 1798484400 }),
        alert('updated', { description: `${WIND} Gusts to 70 mph.` }),
      ],
      { north_bend: ['watch', 'warning', 'extended', 'updated'] },
    );
    expect(dedupeAlerts(before)).toBe(before);
  });

  it('copes with no alerts', () => {
    const before = forecast([], { north_bend: [] });
    expect(dedupeAlerts(before)).toBe(before);
  });
});

describe('the forecast in the store', () => {
  it('shows "My location"\'s copy of an alert once, under the grid\'s id, through later updates', () => {
    let state = forecastReducer(
      undefined,
      mergeForecast({
        isLoaded: true,
        error: null,
        forecast: forecast([alert('wind-zone-1')], {
          north_bend: ['wind-zone-1'],
        }),
      }),
    );
    state = forecastReducer(
      state,
      setPointForecast({
        latitude: 47.5,
        longitude: -121.8,
        days: [],
        alerts: [alert('nws-point-wind')],
        fetchedAt: Date.now(),
      }),
    );
    state = forecastReducer(state, setPasses([]));
    expect(state.forecast?.allAlertIds).toEqual(['wind-zone-1']);
    expect(locationAlertIds(state.forecast?.regions, 'my_location')).toEqual([
      'wind-zone-1',
    ]);
  });
});
