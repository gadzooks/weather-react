import {
  compassPoint,
  mapNwsPlace,
  nearPlaceShort,
  nearPlaceText,
} from './nwsPlace';

// The NWS's answer for a point just north-east of North Bend, WA
const northBend = {
  properties: {
    relativeLocation: {
      properties: {
        city: 'North Bend',
        state: 'WA',
        distance: { unitCode: 'wmoUnit:m', value: 1759.69 },
        bearing: { unitCode: 'wmoUnit:degree_(angle)', value: 27 },
      },
    },
  },
};

it('reads the nearest town, in miles', () => {
  const place = mapNwsPlace(northBend);
  expect(place).toMatchObject({ city: 'North Bend', state: 'WA', bearing: 27 });
  expect(place?.miles).toBeCloseTo(1.09, 2);
});

it('has no town without a city', () => {
  expect(mapNwsPlace({})).toBeNull();
  expect(mapNwsPlace({ properties: { relativeLocation: {} } })).toBeNull();
});

it('names the compass point', () => {
  expect(compassPoint(0)).toBe('N');
  expect(compassPoint(27)).toBe('NE');
  expect(compassPoint(200)).toBe('S');
  expect(compassPoint(338)).toBe('N');
  expect(compassPoint(-90)).toBe('W');
});

it('says how far from the town, or just the town when in it', () => {
  const place = { city: 'North Bend', state: 'WA', bearing: 27 };
  expect(nearPlaceText({ ...place, miles: 0.4 })).toBe('North Bend');
  expect(nearPlaceText({ ...place, miles: 3.4 })).toBe('3 mi NE of North Bend');
  expect(nearPlaceShort({ ...place, miles: 0.4 })).toBe('North Bend');
  expect(nearPlaceShort({ ...place, miles: 3.4 })).toBe('Near North Bend');
});
