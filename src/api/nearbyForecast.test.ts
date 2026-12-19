import {
  mapNearbyForecast,
  nearbyForecastUrl,
  type OpenMeteoResponse,
} from './nearbyForecast';
import { mapNwsAlert } from './nwsAlerts';

const COORDS = { latitude: 47.424, longitude: -121.413 };
const T = 1797465600;

const response = {
  latitude: 47.43,
  longitude: -121.4,
  elevation: 923,
  minutely_15: {
    time: [T + 900, T + 1800],
    temperature_2m: [32, null],
    apparent_temperature: [27, 27],
    precipitation: [0.02, 0.02],
    snowfall: [0.14, 0.1],
    wind_speed_10m: [2, 2],
    wind_gusts_10m: [14, 14],
  },
  hourly: {
    time: [T, T + 3600, T + 7200],
    temperature_2m: [70, 71, 72],
    apparent_temperature: [70, 71, 72],
    precipitation: [9, 0.1, 0],
    snowfall: [9, 0, 0],
    wind_speed_10m: [1, 2, 3],
    wind_gusts_10m: [99, 20, 30],
    precipitation_probability: [99, 60, 10],
    cloud_cover: [10, 20, 30],
    freezing_level_height: [12000, null, 12000],
    cape: [0, 1500, 1500],
    weather_code: [0, 61, 45],
  },
  daily: { sunrise: [T], sunset: [T + 30000] },
} as OpenMeteoResponse;

describe('mapNearbyForecast', () => {
  const f = mapNearbyForecast(response, COORDS, 123);

  it('moves 15-minute amounts to the step they fall in, skipping gaps', () => {
    expect(f.steps).toHaveLength(1);
    expect(f.steps[0]).toMatchObject({
      start: T * 1000,
      precip: 0.02,
      snow: 0.14,
    });
  });

  it('pairs an hour with the amounts reported at its end', () => {
    expect(f.hours).toHaveLength(2);
    expect(f.hours[0]).toMatchObject({
      start: T * 1000,
      temp: 70,
      precip: 0.1,
      gust: 20,
      precipProb: 60,
      cloudCover: 10,
    });
    expect(f.hours[1].freezingLevel).toBeNull();
  });

  it('sees a possible storm only where unstable air brings rain', () => {
    expect(f.hours.map((h) => h.thunder)).toEqual([true, false]);
  });

  it('reads elevation in meters', () => {
    expect(f.elevationFt).toBe(3028);
    expect(f).toMatchObject({ ...COORDS, fetchedAt: 123, alerts: null });
  });
});

it('asks for the position it was given', () => {
  const url = new URL(nearbyForecastUrl(COORDS));
  expect(url.searchParams.get('latitude')).toBe('47.424');
  expect(url.searchParams.get('precipitation_unit')).toBe('inch');
});

it('maps an NWS alert, ending with the weather or else the text', () => {
  const properties = {
    id: 'urn:oid:1',
    event: 'Winter Weather Advisory',
    description: '* WHAT...Snow.',
    instruction: 'Slow down.',
    expires: '2026-12-18T20:00:00-08:00',
    ends: '2026-12-19T10:00:00-08:00',
  };
  const alert = mapNwsAlert({ properties }, COORDS);
  expect(alert).toMatchObject({
    id: 'urn:oid:1',
    endsEpoch: Date.parse(properties.ends) / 1000,
  });
  expect(alert.description).toContain('Slow down.');
  expect(
    mapNwsAlert({ properties: { ...properties, ends: null } }, COORDS)
      .endsEpoch,
  ).toBe(Date.parse(properties.expires) / 1000);
});
