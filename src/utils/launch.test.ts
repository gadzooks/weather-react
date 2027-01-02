import {
  LS_POINT_ENABLED_KEY,
  saveFlag,
} from '../features/forecast/pointForecast';
import { LS_FORECAST_CACHE_KEY } from './forecastCache';
import { WELCOME_PATH, WELCOME_SEEN_KEY } from '../welcome/welcomePath';
import { openLaunchPage } from './launch';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, '', '/');
});

const relaunch = () => {
  sessionStorage.clear();
  window.history.replaceState(null, '', '/');
  return openLaunchPage();
};

describe('a first visit', () => {
  it('leaves for the landing page, once', () => {
    expect(openLaunchPage()).toBe(WELCOME_PATH);
    expect(localStorage.getItem(WELCOME_SEEN_KEY)).toBe('1');
    expect(relaunch()).toBeNull();
    expect(window.location.pathname).toBe('/');
  });

  it('sends the old /welcome address to the static page', () => {
    window.history.replaceState(null, '', '/welcome');
    expect(openLaunchPage()).toBe(WELCOME_PATH);
  });

  it('is not someone who used the app before the landing page', () => {
    localStorage.setItem(LS_FORECAST_CACHE_KEY, '{}');
    expect(openLaunchPage()).toBeNull();
    expect(window.location.pathname).toBe('/');
  });

  it('leaves a shared link alone', () => {
    window.history.replaceState(null, '', '/location/seattle');
    openLaunchPage();
    expect(window.location.pathname).toBe('/location/seattle');
    expect(localStorage.getItem(WELCOME_SEEN_KEY)).toBeNull();
  });
});

describe('a returning visit', () => {
  beforeEach(() => localStorage.setItem(WELCOME_SEEN_KEY, '1'));

  it('opens on the grid until My location is on', () => {
    openLaunchPage();
    expect(window.location.pathname).toBe('/');
  });

  it('opens on Near me once it is, but only on launch', () => {
    saveFlag(LS_POINT_ENABLED_KEY, true);
    openLaunchPage();
    expect(window.location.pathname).toBe('/near-me');
    // A reload while on the grid
    window.history.replaceState(null, '', '/');
    openLaunchPage();
    expect(window.location.pathname).toBe('/');
  });

  it.each(['/?region=snoqualmie_pass', '/2026-12-18', '/location/seattle'])(
    'leaves a link to %s alone',
    (path) => {
      saveFlag(LS_POINT_ENABLED_KEY, true);
      window.history.replaceState(null, '', path);
      openLaunchPage();
      expect(window.location.pathname + window.location.search).toBe(path);
    },
  );
});
