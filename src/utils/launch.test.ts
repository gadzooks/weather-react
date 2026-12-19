import {
  LS_POINT_ENABLED_KEY,
  saveFlag,
} from '../features/forecast/pointForecast';
import { openOnNearMe } from './launch';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, '', '/');
});

it('opens on the grid until My location is on', () => {
  openOnNearMe();
  expect(window.location.pathname).toBe('/');
});

it('opens on Near me once it is, but only on launch', () => {
  saveFlag(LS_POINT_ENABLED_KEY, true);
  openOnNearMe();
  expect(window.location.pathname).toBe('/near-me');
  // A reload while on the grid
  window.history.replaceState(null, '', '/');
  openOnNearMe();
  expect(window.location.pathname).toBe('/');
});

it.each(['/?region=snoqualmie_pass', '/2026-12-18', '/location/seattle'])(
  'leaves a link to %s alone',
  (path) => {
    saveFlag(LS_POINT_ENABLED_KEY, true);
    window.history.replaceState(null, '', path);
    openOnNearMe();
    expect(window.location.pathname + window.location.search).toBe(path);
  },
);
