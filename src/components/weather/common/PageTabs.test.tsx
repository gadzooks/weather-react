import { shownTab } from './PageTabs';

it('falls back to the forecast for a tab the page does not offer', () => {
  const all = { hasCams: true, hasTripReports: true };
  expect(shownTab('cams', all)).toBe('cams');
  expect(shownTab('tripreports', all)).toBe('tripreports');
  expect(shownTab('cams', { ...all, hasCams: false })).toBe('forecast');
  expect(shownTab('tripreports', { ...all, hasTripReports: false })).toBe(
    'forecast',
  );
});
