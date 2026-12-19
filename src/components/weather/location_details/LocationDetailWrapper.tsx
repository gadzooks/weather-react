// LocationDetailWrapper.tsx
// Route-aware wrapper that reads URL params and renders LocationDetail

import { useMemo } from 'react';
import { useParams, useNavigate, useOutletContext } from 'react-router-dom';
import { parse } from 'fecha';
import { useAppSelector } from '../../../app/hooks';
import type { OutletContextType } from '../../../App';
import { fromSlugById, toSlug } from '../../../utils/slug';
import { locationAlertIds } from '../../../utils/alertDays';
import { serializeLocationData } from '../../../interfaces/LocationInterface';
import type { ForecastDates } from '../../../interfaces/ForecastResponseInterface';
import { calculateWeekends, firstUpcomingIndex } from '../../../utils/date';
import { usePageNavigation } from '../../../utils/useDayNavigation';
import { PullToRefresh } from '../../ui/PullToRefresh';
import { reloadWebcams } from '../webcams/Webcams';
import LocationDetail from './LocationDetail';
import { POINT_LOCATION } from '../../../features/forecast/pointForecast';
import { ageText } from '../my_location/MyLocation';
import OutdatedDateBanner from './OutdatedDateBanner';

function LocationDetailWrapper() {
  const { locationSlug } = useParams<{ locationSlug: string }>();
  const navigate = useNavigate();
  const { showAqi, refreshForecast } = useOutletContext<OutletContextType>();

  const appState = useAppSelector((state) => state.forecast);

  // Locations in home-grid order (region by region), for previous/next
  const regionsState = appState.forecast?.regions;
  const { slugs, names } = useMemo(() => {
    const bySlug = new Map<string, string>();
    (regionsState?.allIds || []).forEach((id) =>
      regionsState?.byId[id]?.locations?.forEach((loc) => {
        const slug = toSlug(loc.description);
        if (!bySlug.has(slug)) bySlug.set(slug, loc.description);
      }),
    );
    return { slugs: [...bySlug.keys()], names: bySlug };
  }, [regionsState]);
  const nav = usePageNavigation(
    slugs,
    locationSlug,
    (slug) => `/location/${slug}`,
  );

  // App loads the forecast before rendering any route
  if (!appState.forecast) return null;

  const { locations, regions } = appState.forecast;

  // Find location by slug
  const location = locationSlug
    ? fromSlugById(locationSlug, locations.byId)
    : undefined;

  if (!location) {
    return (
      <div className='error'>
        <h2>Location not found</h2>
        <p>Could not find location: {locationSlug}</p>
        <button type='button' onClick={() => navigate('/')}>
          Back to Summary
        </button>
      </div>
    );
  }

  // Find the region for this location to get wtaRegionKey
  const regionEntry = Object.entries(regions.byId).find(([, region]) =>
    region.locations?.some((loc) => loc.name === location.name),
  );
  const wtaRegionKey = regionEntry
    ? regions.byId[regionEntry[0]]?.search_key
    : undefined;

  // Serialize location data for LocationDetail (maintains compatibility)
  const forecastDetailsForLocation = serializeLocationData(
    { ...location, alertIds: locationAlertIds(regions, location.name) },
    wtaRegionKey,
  );

  // Hide days that have already passed
  const allParsedDates = (appState.forecast.dates || []).map((d: string) =>
    parse(d, 'YYYY-MM-DD'),
  );
  const startIndex = firstUpcomingIndex(allParsedDates);
  const parsedDates = allParsedDates.slice(startIndex);
  const forecastDates: ForecastDates = {
    dates: (appState.forecast.dates || []).slice(startIndex),
    parsedDates,
    weekends: calculateWeekends(parsedDates),
  };
  const upcomingForecast = (
    appState.forecast.forecasts.byId[location.name] || []
  ).slice(startIndex);

  // Handler for navigating to hourly forecast page
  const handleDayClick = (clickedDate: string) => {
    navigate(`/location/${toSlug(location.description)}/${clickedDate}`);
  };

  // My location says how fresh it is: it follows you, the others don't
  const { point } = appState;
  const regionDescription = regionEntry
    ? regions.byId[regionEntry[0]]?.description
    : undefined;
  const regionName =
    location.name === POINT_LOCATION && point
      ? `${regionDescription} · updated ${ageText(Date.now() - point.fetchedAt)}`
      : regionDescription;

  // The cameras listen only while they are on screen
  const refresh = () => {
    reloadWebcams();
    return refreshForecast();
  };

  return (
    <>
      <OutdatedDateBanner />
      <PullToRefresh onRefresh={refresh}>
        <LocationDetail
          forecast={upcomingForecast}
          forecastDetailsForLocation={forecastDetailsForLocation}
          forecastDates={forecastDates}
          alertsById={appState.forecast.alertsById}
          allAlertIds={appState.forecast.allAlertIds}
          onDayClick={handleDayClick}
          locationSlug={locationSlug}
          showAqi={showAqi}
          regionName={regionName}
          regionKey={regionEntry?.[0] ?? location.region}
          nav={{
            prevLabel: nav.prev && `Previous location: ${names.get(nav.prev)}`,
            nextLabel: nav.next && `Next location: ${names.get(nav.next)}`,
            onPrev: () => nav.goTo(nav.prev),
            onNext: () => nav.goTo(nav.next),
            dir: nav.dir,
          }}
        />
      </PullToRefresh>
    </>
  );
}

export default LocationDetailWrapper;
