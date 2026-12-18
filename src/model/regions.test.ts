import { WEBCAMS_BY_REGION } from './webcams';
import {
  PASS_BY_LOCATION,
  PASS_FORECAST_LOCATION,
  PASSES_BY_REGION,
} from './passes';

// The API's region keys (weather-expressjs src/config/regions.yml). A typo
// in a key here would quietly hide a region's Cams tab and 📷 link.
const API_REGIONS = [
  'cities',
  'issaquah',
  'snowqualmie_region',
  'central_cascades',
  'sound_islands',
  'north_cascades',
  'mt_rainier',
  'olympic_np',
  'central_wa',
];

it('webcams and passes are keyed by real region keys', () => {
  [...Object.keys(WEBCAMS_BY_REGION), ...Object.keys(PASSES_BY_REGION)].forEach(
    (key) => expect(API_REGIONS).toContain(key),
  );
});

it('every region with passes also has webcams', () => {
  Object.keys(PASSES_BY_REGION).forEach((key) =>
    expect(WEBCAMS_BY_REGION[key]?.length).toBeGreaterThan(0),
  );
});

it('a pass forecast location sits on that pass', () => {
  Object.entries(PASS_FORECAST_LOCATION).forEach(([passId, location]) =>
    expect(PASS_BY_LOCATION[location]).toBe(Number(passId)),
  );
});
