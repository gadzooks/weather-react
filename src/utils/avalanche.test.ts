import {
  dangerName,
  forecastDayWord,
  htmlToText,
  parseApiTime,
  zonesForPoints,
  type AvalancheZone,
} from './avalanche';

// A square around Snoqualmie Pass, with a hole, and one far away
const square = (
  w: number,
  s: number,
  e: number,
  n: number,
): [number, number][] => [
  [w, s],
  [e, s],
  [e, n],
  [w, n],
  [w, s],
];
const zone = (
  id: number,
  name: string,
  polygons: AvalancheZone['polygons'],
  offSeason = false,
): AvalancheZone => ({
  id,
  name,
  dangerLevel: 3,
  travelAdvice: '',
  link: '',
  offSeason,
  start: '2026-12-24T02:00:00',
  end: '2026-12-25T02:00:00',
  polygons,
});
const snoqualmie = zone(1, 'Snoqualmie Pass', [
  [square(-121.6, 47.3, -121.2, 47.5), square(-121.45, 47.38, -121.4, 47.42)],
]);
const olympics = zone(2, 'Olympics', [[square(-124, 47.6, -123, 48.1)]]);
const hood = zone(3, 'Mt Hood', [[square(-122, 45.2, -121.5, 45.5)]], true);
const zones = [snoqualmie, olympics, hood];

it('finds the zone a place is in, once', () => {
  const pass = { latitude: 47.42, longitude: -121.41 + 0.1 };
  const nearby = { latitude: 47.45, longitude: -121.3 };
  expect(zonesForPoints(zones, [pass, nearby])).toEqual([snoqualmie]);
});

it('has no zone for a city or a hole in the zone', () => {
  expect(
    zonesForPoints(zones, [{ latitude: 47.6, longitude: -122.33 }]),
  ).toEqual([]);
  expect(
    zonesForPoints(zones, [{ latitude: 47.4, longitude: -121.425 }]),
  ).toEqual([]);
});

it('leaves out zones that are off season', () => {
  expect(
    zonesForPoints(zones, [{ latitude: 45.37, longitude: -121.7 }]),
  ).toEqual([]);
});

it('keeps the order of the places', () => {
  expect(
    zonesForPoints(zones, [
      { latitude: 47.8, longitude: -123.5 },
      { latitude: 47.45, longitude: -121.3 },
    ]).map((z) => z.name),
  ).toEqual(['Olympics', 'Snoqualmie Pass']);
});

it('reads the API times as UTC', () => {
  expect(parseApiTime('2026-12-25T02:00:00').toISOString()).toBe(
    '2026-12-25T02:00:00.000Z',
  );
  expect(parseApiTime('2026-12-25T02:00:00+00:00').toISOString()).toBe(
    '2026-12-25T02:00:00.000Z',
  );
});

it('names the day a forecast is for by the day it ends', () => {
  const end = new Date(2026, 11, 24, 18).toISOString();
  expect(forecastDayWord(end, new Date(2026, 11, 24, 9))).toBe('today');
  expect(forecastDayWord(end, new Date(2026, 11, 23, 21))).toBe('tomorrow');
  expect(forecastDayWord(end, new Date(2026, 11, 21, 21))).toBe('Thursday');
});

it('names the danger levels', () => {
  expect(dangerName(3)).toBe('Considerable');
  expect(dangerName(-1)).toBe('No rating');
});

it('turns the bottom line into plain text', () => {
  expect(htmlToText('<p>Heavy snow &amp; wind.</p>\n<p>Be careful.</p>')).toBe(
    'Heavy snow & wind. Be careful.',
  );
  expect(htmlToText(null)).toBe('');
});
