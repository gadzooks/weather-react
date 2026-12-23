import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { tabFromParam, tabSearch, usePageTab } from './usePageTab';

function renderTab(url: string) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
  );
  return renderHook(
    () => {
      const [tab, setTab] = usePageTab();
      return { tab, setTab, search: useLocation().search };
    },
    { wrapper },
  );
}

it('reads the tab from ?tab=, the forecast by default or when unknown', () => {
  expect(renderTab('/').result.current.tab).toBe('forecast');
  expect(renderTab('/?tab=cams').result.current.tab).toBe('cams');
  expect(renderTab('/?tab=trip-reports').result.current.tab).toBe(
    'tripreports',
  );
  expect(renderTab('/?tab=nonsense').result.current.tab).toBe('forecast');
});

it('writes the tab and keeps the other params, nothing for the forecast', () => {
  const { result } = renderTab('/?region=north-cascades');
  act(() => result.current.setTab('tripreports'));
  expect(result.current.tab).toBe('tripreports');
  expect(result.current.search).toBe('?region=north-cascades&tab=trip-reports');
  act(() => result.current.setTab('forecast'));
  expect(result.current.search).toBe('?region=north-cascades');
});

it('turns a tab back into its query string', () => {
  expect(tabSearch(tabFromParam('cams'))).toBe('?tab=cams');
  expect(tabSearch(tabFromParam('trip-reports'))).toBe('?tab=trip-reports');
  expect(tabSearch('forecast')).toBe('');
});
