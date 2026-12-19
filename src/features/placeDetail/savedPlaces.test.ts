import {
  LS_PLACES_KEY,
  MAX_SAVED,
  loadSavedPlaces,
  savePlace,
  setItemBeforePlaces,
} from './savedPlaces';
import type { NearbyForecast } from '../nearby/nearbyForecast';

const forecast = { steps: [], hours: [] } as unknown as NearbyForecast;
const names = () => loadSavedPlaces().map((p) => p.name);

// setup may replace localStorage; use a simple one with a size limit
let limit = Infinity;
beforeEach(() => {
  limit = Infinity;
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    removeItem: (k: string) => data.delete(k),
    setItem: (k: string, v: string) => {
      const others = [...data].filter(([key]) => key !== k);
      const used = others.reduce((sum, [, value]) => sum + value.length, 0);
      if (used + v.length > limit) throw new Error('full');
      data.set(k, v);
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

it('keeps the places opened last', () => {
  for (let i = 0; i <= MAX_SAVED; i += 1) savePlace(`p${i}`, forecast);
  savePlace('p1', forecast);
  expect(names()).toHaveLength(MAX_SAVED);
  expect(names()[0]).toBe('p1');
  expect(names()).not.toContain('p0');
});

it('drops the oldest places when storage is full', () => {
  savePlace('a', forecast);
  savePlace('b', forecast);
  limit = localStorage.getItem(LS_PLACES_KEY)!.length;
  savePlace('c', forecast);
  expect(names()).toEqual(['c', 'b']);
});

it('makes room for the main forecast', () => {
  savePlace('a', forecast);
  limit = 60;
  setItemBeforePlaces('main', 'x'.repeat(50));
  expect(localStorage.getItem('main')).toHaveLength(50);
  expect(names()).toEqual([]);
  expect(() => setItemBeforePlaces('main', 'x'.repeat(70))).toThrow();
});
