// LocationDetail.tsx

import '../../../css/weather-icons.css';
import './LocationDetail.scss';
import DayNavHeader from '../common/DayNavHeader';
import {
  deserializeLocationData,
  type LocationDetailData,
} from '../../../interfaces/LocationInterface';
import type {
  AlertsById,
  ForecastDates,
} from '../../../interfaces/ForecastResponseInterface';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import LocationDetailChart, {
  type LocationDetailChartProps,
} from './LocationDetailChart';
import TripReports from './TripReports';
import AvalancheForecast from '../avalanche/AvalancheForecast';
import SignInPrompt from '../account/SignInPrompt';
import { useAccount } from '../../../utils/useAccount';
import CamsWithPasses from '../webcams/CamsWithPasses';
import { regionWebcams } from '../../../model/webcams';
import PassConditions from '../passes/PassConditions';
import { PASS_BY_LOCATION, PASSES_BY_REGION } from '../../../model/passes';
import AlertDetail from '../alerts/AlertDetail';
import {
  activeAlerts,
  alertDayFlags,
  useAlertClock,
} from '../../../utils/alertDays';
import LocationDayTable from './LocationDayTable';
import { hikeScore } from '../../../utils/hikeScore';
import { usePageSwipe } from '../../../utils/useDayNavigation';
import { regionPath } from '../../../utils/region';
import { TAB_LABEL, usePageTab } from '../../../utils/usePageTab';
import PageTabs, { shownTab } from '../common/PageTabs';
import { PageTitle } from '../../../utils/usePageTitle';

/** Previous/next location (home-grid order) */
export interface LocationNav {
  /** Screen-reader label for ‹; null when this is the first location */
  prevLabel: string | null;
  nextLabel: string | null;
  onPrev: () => void;
  onNext: () => void;
  /** Which way the last step went, for the slide-in */
  dir?: 'next' | 'prev';
}

const NO_NAV: LocationNav = {
  prevLabel: null,
  nextLabel: null,
  onPrev: () => {},
  onNext: () => {},
};

export interface LocationDetailProps {
  /** This location's days, starting today (past days already removed) */
  forecast: DailyForecastInterface[];
  forecastDetailsForLocation: string | undefined;
  forecastDates: ForecastDates;
  alertsById: AlertsById | undefined;
  onDayClick?: (date: string) => void;
  locationSlug?: string;
  showAqi: boolean;
  /** Under the title, e.g. how fresh My location is */
  regionName?: string;
  /** The region listing this location, for the breadcrumb trail */
  region?: { name: string; description: string };
  /** Key of the region that lists this location (regions.byId), as the grid
   * uses it; webcams and passes go by it. Defaults to location.region. */
  regionKey?: string;
  nav?: LocationNav;
}

function LocationDetail(props: LocationDetailProps) {
  // Trip reports and avalanche danger are for members (utils/useAccount.ts)
  const { isMember } = useAccount();
  const {
    forecastDetailsForLocation,
    onDayClick,
    showAqi,
    regionName,
    regionKey,
    region: crumbRegion,
    locationSlug,
    nav = NO_NAV,
  } = props;
  const [activeTab, setActiveTab] = usePageTab();
  const now = useAlertClock(props.alertsById);

  // Swipe left/right for the next/previous location
  const { swipe, dragStyle, pageRef } = usePageSwipe({
    hasPrev: !!nav.prevLabel,
    hasNext: !!nav.nextLabel,
    onPrev: nav.onPrev,
    onNext: nav.onNext,
  });

  if (!forecastDetailsForLocation) return null;

  const location: LocationDetailData = deserializeLocationData(
    forecastDetailsForLocation,
  );
  const { forecast, forecastDates, alertsById } = props;

  const { description, alertIds } = location;
  const { weekends } = forecastDates;
  const { parsedDates } = forecastDates;

  const alertDays = alertDayFlags(
    alertIds,
    alertsById,
    forecast.map((day) => day.datetime),
    now,
  );
  const scores = forecast.map((day) => hikeScore(day));
  // Same region as the grid row (and its 📷 link), so the Cams tab shows
  // wherever the grid offers cameras
  const region = regionKey || location.region;
  const cams = regionWebcams(region);
  // The location's own pass sits above the tabs; Cams lists the region's others
  const ownPass = PASS_BY_LOCATION[location.name];
  const regionPasses = (PASSES_BY_REGION[region] || []).filter(
    (id) => id !== ownPass,
  );
  // Stepped to a location with no cameras (or trip reports) while on that
  // tab: show its forecast
  const tab = shownTab(activeTab, {
    hasCams: cams.length > 0,
    hasTripReports: !!location.wtaRegionKey,
  });
  const locProps: LocationDetailChartProps = {
    forecast,
    forecastDates,
  };

  return (
    <div
      ref={pageRef}
      className='location-details-page swipe-page'
      onTouchStart={swipe.onTouchStart}
      onTouchMove={swipe.onTouchMove}
      onTouchEnd={swipe.onTouchEnd}
    >
      <PageTitle parts={[description, tab !== 'forecast' && TAB_LABEL[tab]]} />
      <DayNavHeader
        title={description}
        subtitle={regionName}
        prevLabel={nav.prevLabel}
        nextLabel={nav.nextLabel}
        onPrev={nav.onPrev}
        onNext={nav.onNext}
        trail={
          crumbRegion && [
            {
              label: crumbRegion.description,
              to: regionPath(crumbRegion.name),
            },
          ]
        }
      />

      {/* The location's content: follows a swipe, then the next one slides in */}
      <div
        key={locationSlug}
        className={`day-content${nav.dir ? ` day-content--from-${nav.dir}` : ''}`}
        style={dragStyle}
      >
        {/* Alerts first, in one line; tap for each, and for its full text */}
        <AlertDetail
          alerts={activeAlerts(alertIds, alertsById, now)}
          now={now}
          place={location.name}
          // All in one box: what and until when, a tap for the rest
          groupAbove={1}
        />

        {ownPass !== undefined && <PassConditions passIds={[ownPass]} />}

        <PageTabs
          active={tab}
          onChange={setActiveTab}
          hasCams={cams.length > 0}
          hasTripReports={!!location.wtaRegionKey}
        />

        {tab === 'forecast' && (
          <>
            <LocationDetailChart {...locProps} />
            <LocationDayTable
              forecast={forecast}
              parsedDates={parsedDates}
              weekends={weekends}
              alertDays={alertDays}
              alertIds={alertIds}
              alertsById={alertsById}
              now={now}
              scores={scores}
              showAqi={showAqi}
              onDayClick={onDayClick}
            />
          </>
        )}

        {tab === 'cams' && (
          <>
            <CamsWithPasses cams={cams} passIds={regionPasses} />
          </>
        )}

        {tab === 'tripreports' && !isMember && (
          <SignInPrompt what='Trip reports' />
        )}
        {tab === 'tripreports' && isMember && (
          <>
            <AvalancheForecast points={[location]} />
            <TripReports
              wtaRegion={location.wtaRegionKey}
              wtaSubRegion={location.sub_region}
              isActive={tab === 'tripreports'}
            />
          </>
        )}
      </div>
    </div>
  );
}

export default LocationDetail;

// forecasts: {
//     byId: {
//       renton: [
//         {
//           time: '2021-04-17T07:00:00.000+00:00',
//           summary: 'Clear conditions throughout the day.',
//           icon: 'day-hail',
//           precipProbability: 0.0,
//           temperature: 60.9,
//           apparentTemperature: 60.9,
//           dewPoint: 40.1,
//           visibility: 120,
//           cloudCover: 1,
//           temperatureHigh: 74.9,
//           temperatureLow: 47.3,
//           sunsetTime: 1618714951,
//           sunriseTime: 1618665359,
//           precipAmount: 0.0,
//         },
