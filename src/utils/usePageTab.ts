// usePageTab.ts
// The Forecast / Cams / Trip Reports tab lives in the URL (?tab=cams,
// ?tab=trip-reports), so a shared or reloaded link opens on the same tab.
// Forecast is the default and never shows in the URL.

import { useSearchParams } from 'react-router-dom';

export type PageTab = 'forecast' | 'cams' | 'tripreports';

const TAB_PARAM = 'tab';
const SLUG: Record<Exclude<PageTab, 'forecast'>, string> = {
  cams: 'cams',
  tripreports: 'trip-reports',
};

/** "?tab=…" value → tab; anything unknown is the forecast */
export function tabFromParam(value: string | null): PageTab {
  if (value === SLUG.cams) return 'cams';
  if (value === SLUG.tripreports) return 'tripreports';
  return 'forecast';
}

/** The query string for a tab: "" for the forecast, else "?tab=…" */
export function tabSearch(tab: PageTab): string {
  return tab === 'forecast' ? '' : `?${TAB_PARAM}=${SLUG[tab]}`;
}

/** Page tab name, for the page title */
export const TAB_LABEL: Record<PageTab, string> = {
  forecast: 'Forecast',
  cams: 'Cams',
  tripreports: 'Trip Reports',
};

/**
 * The page's tab from ?tab=, and a setter that rewrites the URL in place
 * (no history entry, like stepping between days) and keeps other params.
 */
export function usePageTab(): [PageTab, (tab: PageTab) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = tabFromParam(searchParams.get(TAB_PARAM));

  const setTab = (next: PageTab) => {
    setSearchParams(
      (params) => {
        const updated = new URLSearchParams(params);
        if (next === 'forecast') updated.delete(TAB_PARAM);
        else updated.set(TAB_PARAM, SLUG[next]);
        return updated;
      },
      { replace: true, preventScrollReset: true },
    );
  };

  return [tab, setTab];
}
