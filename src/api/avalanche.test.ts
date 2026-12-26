// avalanche.org's answers, saved from the live API on 2026-12-23 and trimmed
// (src/api/__fixtures__/avalanche): NWAC's map layer and center config, and
// the forecasts for Snoqualmie Pass, West Slopes Central and the Olympics.
import {
  clearAvalancheCache,
  fetchAvalancheDetail,
  fetchAvalancheZones,
  fetchZoneBands,
} from './avalanche';
import fetchWithRetries from './retry';
import center from './__fixtures__/avalanche/center-NWAC.json';
import mapLayer from './__fixtures__/avalanche/map-layer-NWAC.json';
import snoqualmie from './__fixtures__/avalanche/forecast-3028.json';
import westCentral from './__fixtures__/avalanche/forecast-3022.json';
import olympics from './__fixtures__/avalanche/forecast-3020.json';

vi.mock('./retry', () => ({ default: vi.fn() }));
const mockFetch = vi.mocked(fetchWithRetries);

const BODIES: Record<string, unknown> = {
  'products/map-layer/NWAC': mapLayer,
  'avalanche-center/NWAC': center,
  'zone_id=3028': snoqualmie,
  'zone_id=3022': westCentral,
  'zone_id=3020': olympics,
};

beforeEach(() => {
  clearAvalancheCache();
  mockFetch.mockReset();
  mockFetch.mockImplementation(async (url) => {
    const key = Object.keys(BODIES).find((k) => String(url).includes(k));
    return key
      ? new Response(JSON.stringify(BODIES[key]))
      : new Response('', { status: 404 });
  });
});

it('reads each zone’s bands in feet, low to high', async () => {
  const bands = await fetchZoneBands();
  expect(bands.get(3028)).toEqual({
    lower: { lowFt: 2500, highFt: 4000 },
    middle: { lowFt: 4000, highFt: 5500 },
    upper: { lowFt: 5500, highFt: 6500 },
  });
  expect(bands.get(3022)?.lower).toEqual({ lowFt: 2500, highFt: 4500 });
  expect(bands.get(3020)?.lower).toEqual({ lowFt: 3000, highFt: 4500 });
});

it('leaves out zones whose bands have no elevations', async () => {
  const bands = await fetchZoneBands();
  [3025, 3026, 3027].forEach((id) => expect(bands.has(id)).toBe(false));
  expect(bands.size).toBe(10);
});

it('asks for the center config once', async () => {
  await fetchZoneBands();
  await fetchZoneBands();
  expect(mockFetch).toHaveBeenCalledTimes(1);
});

it('reads a problem’s slopes, bands, size and likelihood', async () => {
  const detail = await fetchAvalancheDetail(3022);
  expect(detail.today).toEqual({ upper: 4, middle: 3, lower: 3 });
  expect(detail.tomorrow).toEqual({ upper: 3, middle: 3, lower: 2 });
  expect(detail.expires).toBe('2026-12-25T02:00:00+00:00');
  const [windSlab] = detail.problems;
  expect(windSlab).toMatchObject({
    name: 'Wind Slab',
    likelihood: 'very likely',
    size: ['1.5', '2.5'],
  });
  expect(windSlab.locations).toHaveLength(24);
  expect(windSlab.locations).toContainEqual({ direction: 'NW', band: 'lower' });
});

it('gives -1 for a band without a rating', async () => {
  const detail = await fetchAvalancheDetail(3020);
  expect(detail.today).toEqual({ upper: -1, middle: -1, lower: -1 });
  expect(detail.problems).toEqual([]);
});

it('still reads the map layer as before', async () => {
  const zones = await fetchAvalancheZones();
  expect(zones.map((z) => z.name)).toContain('West Slopes Central');
  expect(zones.find((z) => z.id === 3020)?.dangerLevel).toBe(-1);
});
