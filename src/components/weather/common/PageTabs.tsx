// PageTabs.tsx
// Forecast · Cams · Trip Reports, under a page's header: on the location
// page, the one-region grid and the location-day page. A tab shows only
// where it has something: Cams where the region has cameras, Trip Reports
// where the place has a WTA region. The tab lives in the URL
// (utils/usePageTab).

import type { PageTab } from '../../../utils/usePageTab';
import './PageTabs.scss';

export interface PageTabsProps {
  active: PageTab;
  onChange: (tab: PageTab) => void;
  /** The region has webcams */
  hasCams: boolean;
  /** The place has a WTA region to read trip reports from */
  hasTripReports: boolean;
  className?: string;
}

/** The tab to show: one the page doesn't offer falls back to the forecast */
export function shownTab(
  tab: PageTab,
  {
    hasCams,
    hasTripReports,
  }: Pick<PageTabsProps, 'hasCams' | 'hasTripReports'>,
): PageTab {
  if (tab === 'cams' && !hasCams) return 'forecast';
  if (tab === 'tripreports' && !hasTripReports) return 'forecast';
  return tab;
}

function PageTabs({
  active,
  onChange,
  hasCams,
  hasTripReports,
  className = '',
}: PageTabsProps) {
  // Forecast alone needs no tab row
  if (!hasCams && !hasTripReports) return null;

  const tab = (id: PageTab, label: string) => (
    <button
      type='button'
      className={`tab ${active === id ? 'active' : ''}`}
      aria-pressed={active === id}
      onClick={() => onChange(id)}
    >
      {label}
    </button>
  );

  return (
    <div className={`page-tabs ${className}`.trim()}>
      <div className='tabs'>
        {tab('forecast', 'Forecast')}
        {hasCams && tab('cams', 'Cams')}
        {hasTripReports && tab('tripreports', 'Trip Reports')}
      </div>
    </div>
  );
}

export default PageTabs;
