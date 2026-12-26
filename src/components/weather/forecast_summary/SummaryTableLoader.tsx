// SummaryTableLoader.tsx

import { useMemo } from 'react';
import {
  useOutletContext,
  useSearchParams,
  useNavigate,
} from 'react-router-dom';
import type { MatchedAreas } from '../../../interfaces/MatchedAreas';
import findMatchedAreas from '../../../utils/filterMatchedAreas';
import SummaryTable, { type SummaryTableProps } from './SummaryTable';
import { useAppSelector } from '../../../app/hooks';
import { selectForecast } from '../../../features/forecast/selectors';
import type { OutletContextType } from '../../../App';
import Breadcrumbs, { placesCrumb } from '../common/Breadcrumbs';
import { ErrorState } from '../../ui/ErrorState';
import RegionNavigation from './RegionNavigation';
import PageTabs, { shownTab } from '../common/PageTabs';
import TripReports from '../location_details/TripReports';
import AvalancheForecast from '../avalanche/AvalancheForecast';
import { PullToRefresh } from '../../ui/PullToRefresh';
import { reloadWebcams } from '../webcams/Webcams';
import CamsWithPasses from '../webcams/CamsWithPasses';
import { regionWebcams } from '../../../model/webcams';
import { PASSES_BY_REGION } from '../../../model/passes';
import { TAB_LABEL, usePageTab } from '../../../utils/usePageTab';
import { usePageTitle } from '../../../utils/usePageTitle';
import './SummaryTableLoader.scss';

export function SummaryTableLoader() {
  const navigate = useNavigate();
  const {
    showAqi,
    criteria,
    setCriteria,
    isFilterOpen,
    setFilterOpen,
    refreshForecast,
  } = useOutletContext<OutletContextType>();
  const [searchParams] = useSearchParams();
  const regionFilter = searchParams.get('region');
  const [pageTab, setActiveRegionTab] = usePageTab();
  const forecast = useAppSelector(selectForecast);
  const isLoaded = useAppSelector((state) => !!state.forecast.isLoaded);

  const matchedAreas: MatchedAreas = useMemo(
    () =>
      isLoaded && forecast
        ? findMatchedAreas(null, forecast.regions, { regionFilter })
        : { totalMatchedLocations: 0 },
    [isLoaded, forecast, regionFilter],
  );

  // Build list of all regions for navigation
  const allRegions =
    forecast?.regions?.allIds.map((id) => {
      const region = forecast!.regions.byId[id];
      return {
        name: region.name,
        slug: region.name.toLowerCase().replace(/\s+/g, '-'),
        description: region.description,
      };
    }) || [];

  // Get current region description for breadcrumbs
  const currentRegionDescription = regionFilter
    ? allRegions.find((r) => r.slug === regionFilter)?.description ||
      regionFilter
    : null;

  // Get current region's search_key for trip reports
  const currentRegionData =
    regionFilter && forecast
      ? forecast.regions.allIds
          .map((id) => forecast!.regions.byId[id])
          .find(
            (r) => r.name.toLowerCase().replace(/\s+/g, '-') === regionFilter,
          )
      : null;

  const regionKey = currentRegionData?.name;
  const cams = regionWebcams(regionKey);

  // Tabs belong to a one-region grid, Cams only where it has cameras;
  // a new region opens on its forecast (the link drops ?tab=)
  const hasTripReports = !!currentRegionData?.search_key;
  const activeRegionTab = regionFilter
    ? shownTab(pageTab, { hasCams: cams.length > 0, hasTripReports })
    : 'forecast';
  usePageTitle([
    regionFilter && (currentRegionDescription || regionFilter),
    activeRegionTab !== 'forecast' && TAB_LABEL[activeRegionTab],
  ]);

  const handleRegionChange = (regionSlug: string) => {
    navigate(`/?region=${regionSlug}`);
  };

  const summaryTableArgs: SummaryTableProps = {
    matchedAreas,
    criteria,
    onCriteriaChange: setCriteria,
    forecastResponse: forecast,
    showAqi,
    isFilterOpen,
    onFilterOpenChange: setFilterOpen,
    isOneRegion: !!regionFilter,
  };

  if (regionFilter && matchedAreas.totalMatchedLocations === 0) {
    return (
      <>
        <Breadcrumbs items={[placesCrumb(), { label: regionFilter }]} />
        <ErrorState
          title='Region not found'
          message={`There is no region called "${regionFilter}".`}
        />
      </>
    );
  }

  // The cameras listen only while they are on screen
  const refresh = () => {
    reloadWebcams();
    return refreshForecast();
  };

  return (
    <PullToRefresh onRefresh={refresh}>
      {regionFilter && (
        <>
          <Breadcrumbs
            items={[
              placesCrumb(),
              { label: currentRegionDescription || regionFilter },
            ]}
          />
          <RegionNavigation
            currentRegion={regionFilter}
            allRegions={allRegions}
            onRegionChange={handleRegionChange}
          />
          <PageTabs
            className='region-tabs'
            active={activeRegionTab}
            onChange={setActiveRegionTab}
            hasCams={cams.length > 0}
            hasTripReports={hasTripReports}
          />
        </>
      )}
      {/* Forecast tab or non-filtered view */}
      {(!regionFilter || activeRegionTab === 'forecast') &&
        matchedAreas.totalMatchedLocations > 0 && (
          <SummaryTable {...summaryTableArgs} />
        )}
      {/* Cams tab (only when filtered, for regions with cameras) */}
      {regionKey && activeRegionTab === 'cams' && cams.length > 0 && (
        <div className='region-cams'>
          <CamsWithPasses
            cams={cams}
            passIds={PASSES_BY_REGION[regionKey] || []}
          />
        </div>
      )}
      {/* Trip Reports tab (only when filtered) */}
      {regionFilter && activeRegionTab === 'tripreports' && (
        <>
          <AvalancheForecast points={currentRegionData?.locations || []} />
          <TripReports
            wtaRegion={currentRegionData?.search_key}
            isActive={activeRegionTab === 'tripreports'}
          />
        </>
      )}
    </PullToRefresh>
  );
}

export default SummaryTableLoader;
