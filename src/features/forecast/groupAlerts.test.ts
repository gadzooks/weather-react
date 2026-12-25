import type { AlertInterface } from '../../interfaces/AlertInterface';
import type { ForecastResponse } from '../../interfaces/ForecastResponseInterface';
import { locationAlertIds } from '../../utils/alertDays';
import { alertAreas, groupAlerts, ungroupAlerts } from './groupAlerts';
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

describe('groupAlerts', () => {
  it('keeps one copy of the same alert under the first id, for every location that had one', () => {
    const f = groupAlerts(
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
    const f = groupAlerts(
      forecast([alert('a'), alert('b')], { north_bend: ['a', 'b'] }),
    );
    expect(locationAlertIds(f.regions, 'north_bend')).toEqual(['a']);
  });

  it('keeps alerts that differ in kind or end apart', () => {
    const before = forecast(
      [
        alert('watch'),
        alert('warning', { event: 'High Wind Warning' }),
        alert('extended', { endsEpoch: 1798484400 }),
      ],
      { north_bend: ['watch', 'warning', 'extended'] },
    );
    expect(groupAlerts(before)).toBe(before);
  });

  it("makes one alert of the same event and end for two areas, keeping each area's text", () => {
    const pierce = WIND.replace('central King County', 'Pierce County');
    const f = groupAlerts(
      forecast(
        [
          alert('wind-pierce', { description: pierce, onsetEpoch: 200 }),
          alert('wind-king', { onsetEpoch: 100 }),
          alert('wind-king-copy'),
        ],
        {
          enumclaw: ['wind-pierce'],
          north_bend: ['wind-king'],
          snoqualmie: ['wind-king-copy'],
        },
      ),
    );
    expect(f.allAlertIds).toEqual(['wind-pierce']);
    const grouped = f.alertsById['wind-pierce'];
    expect(grouped.onsetEpoch).toBe(100);
    expect(grouped.areas?.map((a) => [a.id, a.locations])).toEqual([
      ['wind-pierce', ['enumclaw']],
      ['wind-king', ['north_bend', 'snoqualmie']],
    ]);
    expect(grouped.areas?.[1].description).toBe(WIND);
    ['enumclaw', 'north_bend', 'snoqualmie'].forEach((name) =>
      expect(locationAlertIds(f.regions, name)).toEqual(['wind-pierce']),
    );
    // A place's own area first
    expect(alertAreas(grouped, 'north_bend')?.map((a) => a.id)).toEqual([
      'wind-king',
      'wind-pierce',
    ]);
    expect(alertAreas(grouped)?.map((a) => a.id)).toEqual([
      'wind-pierce',
      'wind-king',
    ]);
    expect(alertAreas(alert('one'))).toBeNull();
  });

  it('lists advisories and statements after watches and warnings', () => {
    const f = groupAlerts(
      forecast(
        [
          alert('fog', { event: 'Freezing Fog Advisory' }),
          alert('sws', { event: 'Special Weather Statement' }),
          alert('watch'),
          alert('warning', { event: 'Winter Storm Warning' }),
        ],
        { north_bend: ['fog', 'sws', 'watch', 'warning'] },
      ),
    );
    expect(f.allAlertIds).toEqual(['watch', 'warning', 'fog', 'sws']);
  });

  it('never groups pass reports', () => {
    const before = forecast(
      [
        alert('wsdot:1', { event: 'Stevens closed', description: 'a' }),
        alert('wsdot:2', { event: 'Stevens closed', description: 'b' }),
      ],
      { stevens: ['wsdot:1', 'wsdot:2'] },
    );
    expect(groupAlerts(before)).toBe(before);
  });

  it('undoes itself: ungrouped, each place points at its own area again', () => {
    const before = forecast(
      [
        alert('wind-pierce', { description: 'Pierce' }),
        alert('wind-king'),
        alert('fog', { event: 'Freezing Fog Advisory' }),
      ],
      { enumclaw: ['wind-pierce', 'fog'], north_bend: ['wind-king'] },
    );
    const grouped = groupAlerts(before);
    const back = ungroupAlerts(grouped);
    expect(back.allAlertIds).toEqual(['wind-pierce', 'wind-king', 'fog']);
    expect(back.alertsById['wind-king']).toMatchObject({
      description: WIND,
      headline: before.alertsById['wind-king'].headline,
    });
    expect(back.alertsById['wind-pierce'].areas).toBeUndefined();
    expect(locationAlertIds(back.regions, 'north_bend')).toEqual(['wind-king']);
    expect(groupAlerts(back)).toEqual(grouped);
    expect(ungroupAlerts(before)).toBe(before);
  });

  it('copes with no alerts', () => {
    const before = forecast([], { north_bend: [] });
    expect(groupAlerts(before)).toBe(before);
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

  it('keeps "My location" in the area it is in through later updates', () => {
    let state = forecastReducer(
      undefined,
      mergeForecast({
        isLoaded: true,
        error: null,
        forecast: forecast(
          [alert('wind-pierce', { description: 'Pierce' }), alert('wind-king')],
          { enumclaw: ['wind-pierce'], north_bend: ['wind-king'] },
        ),
      }),
    );
    const point = (description: string) =>
      setPointForecast({
        latitude: 47.5,
        longitude: -121.8,
        days: [],
        alerts: [alert('nws-point-wind', { description })],
        fetchedAt: Date.now(),
      });
    state = forecastReducer(state, point(WIND));
    state = forecastReducer(state, setPasses([]));
    const areas = () =>
      state.forecast?.alertsById['wind-pierce'].areas?.map((a) => a.locations);
    expect(state.forecast?.allAlertIds).toEqual(['wind-pierce']);
    expect(areas()).toEqual([['enumclaw'], ['my_location', 'north_bend']]);
    // Moved into the other area
    state = forecastReducer(state, point('Pierce'));
    expect(areas()).toEqual([['my_location', 'enumclaw'], ['north_bend']]);
    expect(locationAlertIds(state.forecast?.regions, 'my_location')).toEqual([
      'wind-pierce',
    ]);
  });
});
