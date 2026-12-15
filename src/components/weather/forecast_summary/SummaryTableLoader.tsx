// SummaryTableLoader.tsx

import { useEffect, useState, useMemo } from 'react';
import {
  useOutletContext,
  useSearchParams,
  useNavigate,
} from 'react-router-dom';
import type { MatchedAreas } from '../../../interfaces/MatchedAreas';
import findMatchedAreas from '../../../utils/filterMatchedAreas';
import useLocalStorage from '../../../utils/localstorage';
import { LS_WEATHER_CRITERIA_KEY } from '../Constants';
import {
  EMPTY_CRITERIA,
  type WeatherCriteria,
} from '../../../utils/weatherFilter';
import SummaryTable, { type SummaryTableProps } from './SummaryTable';
import { useAppSelector } from '../../../app/hooks';
import type { OutletContextType } from '../../../App';
import Breadcrumbs from '../common/Breadcrumbs';
import { ErrorState } from '../../ui/ErrorState';
import RegionNavigation from './RegionNavigation';
import RegionTabs, { type RegionTabType } from './RegionTabs';
import TripReports from '../location_details/TripReports';
import './SummaryTableLoader.scss';

export function SummaryTableLoader() {
  const navigate = useNavigate();
  const { showAqi } = useOutletContext<OutletContextType>();
  const [searchParams] = useSearchParams();
  const regionFilter = searchParams.get('region');
  const [activeRegionTab, setActiveRegionTab] =
    useState<RegionTabType>('forecast');
  const appState = useAppSelector((state) => state.forecast);

  const [criteria, setCriteria] = useLocalStorage(
    LS_WEATHER_CRITERIA_KEY,
    EMPTY_CRITERIA,
  ) as [WeatherCriteria, (c: WeatherCriteria) => void];

  const matchedAreas: MatchedAreas = useMemo(
    () =>
      appState.isLoaded && appState.forecast
        ? findMatchedAreas(null, appState.forecast.regions, { regionFilter })
        : { totalMatchedLocations: 0 },
    [appState.isLoaded, appState.forecast, regionFilter],
  );

  // Build list of all regions for navigation
  const allRegions =
    appState.forecast?.regions?.allIds.map((id) => {
      const region = appState.forecast!.regions.byId[id];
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
    regionFilter && appState.forecast
      ? appState.forecast.regions.allIds
          .map((id) => appState.forecast!.regions.byId[id])
          .find(
            (r) => r.name.toLowerCase().replace(/\s+/g, '-') === regionFilter,
          )
      : null;

  // Reset tab to forecast when region filter changes
  useEffect(() => {
    setActiveRegionTab('forecast');
  }, [regionFilter]);

  const handleRegionChange = (regionSlug: string) => {
    navigate(`/?region=${regionSlug}`);
  };

  const summaryTableArgs: SummaryTableProps = {
    matchedAreas,
    criteria,
    onCriteriaChange: setCriteria,
    forecastResponse: appState.forecast,
    showAqi,
  };

  if (regionFilter && matchedAreas.totalMatchedLocations === 0) {
    return (
      <>
        <Breadcrumbs
          items={[{ label: 'Home', to: '/' }, { label: regionFilter }]}
        />
        <ErrorState
          title='Region not found'
          message={`There is no region called "${regionFilter}".`}
        />
      </>
    );
  }

  return (
    <>
      {regionFilter && (
        <>
          <Breadcrumbs
            items={[
              { label: 'Home', to: '/' },
              { label: currentRegionDescription || regionFilter },
            ]}
          />
          <RegionNavigation
            currentRegion={regionFilter}
            allRegions={allRegions}
            onRegionChange={handleRegionChange}
          />
          <RegionTabs
            activeTab={activeRegionTab}
            onTabChange={setActiveRegionTab}
          />
        </>
      )}
      {/* Forecast tab or non-filtered view */}
      {(!regionFilter || activeRegionTab === 'forecast') &&
        matchedAreas.totalMatchedLocations > 0 && (
          <SummaryTable {...summaryTableArgs} />
        )}
      {/* Trip Reports tab (only when filtered) */}
      {regionFilter && activeRegionTab === 'tripreports' && (
        <TripReports
          wtaRegion={currentRegionData?.search_key}
          isActive={activeRegionTab === 'tripreports'}
        />
      )}
    </>
  );
}

export default SummaryTableLoader;
