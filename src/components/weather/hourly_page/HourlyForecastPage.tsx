// HourlyForecastPage.tsx
// One day at one place (/location/:slug/:date). Today: the same detail as
// Near me (app/usePlaceDetail), or DayHours if that can't load. Other days:
// DayHours. Charts on request.
import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  useParams,
  useNavigate,
  useOutletContext,
  Navigate,
} from 'react-router-dom';
import { format, parse } from 'fecha';
import { usePageTitle } from '../../../utils/usePageTitle';
import { TAB_LABEL, tabSearch, usePageTab } from '../../../utils/usePageTab';
import PageTabs, { shownTab } from '../common/PageTabs';
import CamsWithPasses from '../webcams/CamsWithPasses';
import { regionWebcams } from '../../../model/webcams';
import { PASSES_BY_REGION } from '../../../model/passes';
import './HourlyForecastPage.scss';
import type { HourlyForecastInterface } from '../../../interfaces/HourlyForecastInterface';
import type { AlertsById } from '../../../interfaces/ForecastResponseInterface';
import DayHours, { calculateDayStats } from './DayHours';
import ForecastDetail from '../nearby/ForecastDetail';
import { PullToRefresh } from '../../ui/PullToRefresh';
import RefreshButton from '../../ui/RefreshButton';
import AlertDetail from '../alerts/AlertDetail';
import DayStrip from '../common/DayStrip';
import DayNavHeader from '../common/DayNavHeader';
import { regionOfLocation, regionPath } from '../../../utils/region';
import {
  dayLabel,
  useDayNavigation,
  useDaySwipe,
} from '../../../utils/useDayNavigation';
import {
  alertDayFlags,
  alertsForDate,
  isAlertExpired,
  useAlertClock,
  locationAlertIds,
} from '../../../utils/alertDays';
import HourlyMetricCharts from './HourlyMetricCharts';
import { useAppSelector } from '../../../app/hooks';
import { usePlaceDetail } from '../../../app/usePlaceDetail';
import { AUTO_REFRESH_MS } from '../../../app/useForecastLoader';
import { POINT_LOCATION } from '../../../features/forecast/pointForecast';
import type { OutletContextType } from '../../../App';
import { fromSlugById } from '../../../utils/slug';
import { firstUpcomingIndex } from '../../../utils/date';
import { extractHourlyFromRedux } from '../../../utils/extractHourlyFromRedux';
import { NEAR_ME_PATH } from '../../../utils/launch';
import mergeAlerts from '../../../utils/mergeAlerts';
import { elevationText, headline } from '../../../utils/nowcast';
import { useNow } from '../../../utils/useNow';
import { useOfflineStatus } from '../../../utils/useOfflineStatus';

const DETAIL_NOTE =
  'Today’s detail comes from a different forecast than the grid, so numbers can differ.';

function HourlyForecastPage() {
  const { locationSlug, date } = useParams<{
    locationSlug: string;
    date: string;
  }>();
  const navigate = useNavigate();
  const { refreshForecast } = useOutletContext<OutletContextType>();
  const appState = useAppSelector((state) => state.forecast);

  const [hours, setHours] = useState<HourlyForecastInterface[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const wasToday = useRef<string | null>(null);
  const [showAllHours, setShowAllHours] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [locationName, setLocationName] = useState<string>('');
  const [locationDescription, setLocationDescription] = useState<string>('');
  const [sunrise, setSunrise] = useState<string | null>(null);
  const [sunset, setSunset] = useState<string | null>(null);

  // Look up the location from Redux store using the slug
  const location =
    locationSlug && appState.forecast?.locations.byId
      ? fromSlugById(locationSlug, appState.forecast.locations.byId)
      : undefined;

  // The region that lists it on the grid, for the breadcrumb trail
  const regionEntry = regionOfLocation(
    appState.forecast?.regions,
    location?.name,
  );
  const region = regionEntry?.[1];

  // Forecast · Cams, where the region has cameras (as the grid's 📷 and the
  // location page go by the grid's region). No trip reports: they are about
  // the place, not the day, and sit on the location page.
  const camRegion = regionEntry?.[0] ?? location?.region;
  const cams = regionWebcams(camRegion);
  const [pageTab, setPageTab] = usePageTab();
  const tab = shownTab(pageTab, {
    hasCams: cams.length > 0,
    hasTripReports: false,
  });

  // Day-level forecast, so the summary matches the grid cell exactly
  const dayForecast =
    location && date
      ? appState.forecast?.forecasts.byId[location.name]?.find(
          (d) => d.datetime === date,
        )
      : undefined;

  const clock = useNow();
  const isOnline = useOfflineStatus();
  const today = format(new Date(clock), 'YYYY-MM-DD');

  // Date navigation covers today onward; past days are hidden everywhere
  const forecastDates = useMemo(() => {
    const dates = appState.forecast?.dates || [];
    return dates.slice(
      firstUpcomingIndex(dates.map((d) => parse(d, 'YYYY-MM-DD'))),
    );
    // `today`: past midnight the first day drops off
  }, [appState.forecast?.dates, today]);
  const { prevDate, nextDate, goToDay, goHome, dir } = useDayNavigation(
    forecastDates,
    date,
    // Another day keeps the tab: Cams stays on Cams
    (day) => `/location/${locationSlug}/${day}${tabSearch(tab)}`,
  );

  const alertsById = appState.forecast?.alertsById;
  const alertIds = useMemo(
    () => locationAlertIds(appState.forecast?.regions, location?.name),
    [appState.forecast?.regions, location?.name],
  );
  const now = useAlertClock(alertsById);

  // Today: the same detail as Near me, for this place
  const isToday = date === today;
  const isMyLocation = location?.name === POINT_LOCATION;
  const detail = usePlaceDetail(
    isToday && !isMyLocation ? location : undefined,
  );
  // A saved forecast that has run out has nothing to say
  const showDetail =
    isToday && !!detail.forecast && !!headline(detail.forecast, clock);
  const detailFailed = isToday && !showDetail && (!isOnline || !!detail.error);
  let detailStatus = 'Getting the next hours…';
  if (!isOnline) detailStatus = 'No connection, so no hour-by-hour detail.';
  else if (detailFailed) {
    detailStatus = 'Couldn’t load the hour-by-hour detail.';
  }

  const dayAlerts = useMemo(() => {
    const ours = date ? alertsForDate(alertIds, alertsById, date) : [];
    // Short-lived warnings may be newer than our forecast
    const live = detail.forecast?.alerts?.filter(
      (a) => !isAlertExpired(a, now),
    );
    return isToday ? mergeAlerts(ours, live) : ours;
  }, [date, alertIds, alertsById, isToday, detail.forecast, now]);
  const dayAlertsById = Object.fromEntries(
    dayAlerts.map((a) => [a.id, a]),
  ) as AlertsById;
  const letterIds = [
    ...new Set([
      ...(appState.forecast?.allAlertIds ?? []),
      ...dayAlerts.map((a) => a.id),
    ]),
  ];
  const alertDays = useMemo(
    () => alertDayFlags(alertIds, alertsById, forecastDates, now),
    [alertIds, alertsById, forecastDates, now],
  );

  const { swipe, dragStyle, pageRef } = useDaySwipe(
    prevDate,
    nextDate,
    goToDay,
    loading,
  );

  const dayStats = useMemo(() => calculateDayStats(hours), [hours]);

  // Parse date for display
  const parsedDate = date ? new Date(`${date}T12:00:00`) : null;

  const formattedDate =
    parsedDate && !isNaN(parsedDate.getTime())
      ? format(parsedDate, 'ddd, MMM D')
      : date || '';
  usePageTitle([
    locationDescription || locationName || location?.description,
    formattedDate,
    tab !== 'forecast' && TAB_LABEL[tab],
  ]);

  // Hourly data comes from the forecast already in Redux, so this re-runs
  // after a refresh too
  useEffect(() => {
    if (!location || !date) return;

    // A past or unknown day: go to the location page, which explains why
    if (!forecastDates.includes(date)) {
      // It was today until midnight passed: go on to the new today
      const path =
        wasToday.current === date && forecastDates[0]
          ? `/location/${locationSlug}/${forecastDates[0]}`
          : `/location/${locationSlug}?outdated_date=${date}`;
      navigate(path, { replace: true });
      return;
    }
    if (isToday) wasToday.current = date;

    const response = extractHourlyFromRedux(
      appState.forecast,
      location.name,
      date,
    );
    if (response) {
      setHours(response.hours || []);
      setLocationName(response.location);
      setLocationDescription(response.locationDescription);
      setSunrise(response.sunrise || null);
      setSunset(response.sunset || null);
      setError(null);
    } else {
      setError('No hourly data for this day. Pull down to refresh.');
    }
    setLoading(false);
  }, [
    location,
    date,
    appState.forecast,
    forecastDates,
    locationSlug,
    navigate,
    isToday,
  ]);

  // Pull-to-refresh fetches a fresh forecast for the whole app. Today's
  // detail is a small request of its own; the big one only if it is due
  const handleRefresh = async () => {
    const isMainOld =
      Date.now() - (appState.cacheTimestamp ?? 0) > AUTO_REFRESH_MS;
    await Promise.all([
      isToday && detail.refresh(),
      (!isToday || isMainOld) && refreshForecast(),
    ]);
  };

  // One page for where you are
  if (isToday && isMyLocation) return <Navigate to={NEAR_ME_PATH} replace />;

  // If location not found, show error
  if (!location && appState.isLoaded) {
    return (
      <div className='hourly-forecast-page error'>
        <button type='button' className='back-button' onClick={goHome}>
          <span className='back-arrow'>&larr;</span>
          <span className='back-text'>Back</span>
        </button>
        <div className='error-message'>Location not found: {locationSlug}</div>
      </div>
    );
  }

  if (loading && hours.length === 0) {
    return (
      <div className='hourly-forecast-page loading'>
        <div className='loading-spinner'>Loading hourly forecast...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className='hourly-forecast-page error'>
        <button type='button' className='back-button' onClick={goHome}>
          <span className='back-arrow'>&larr;</span>
          <span className='back-text'>Back</span>
        </button>
        <div className='error-message'>{error}</div>
      </div>
    );
  }

  if (hours.length === 0) {
    return (
      <div className='hourly-forecast-page empty'>
        <button type='button' className='back-button' onClick={goHome}>
          <span className='back-arrow'>&larr;</span>
          <span className='back-text'>Back</span>
        </button>
        <div className='empty-message'>No hourly data available for {date}</div>
      </div>
    );
  }

  return (
    <div
      ref={pageRef}
      className='hourly-forecast-page swipe-page'
      onTouchStart={swipe.onTouchStart}
      onTouchMove={swipe.onTouchMove}
      onTouchEnd={swipe.onTouchEnd}
    >
      <PullToRefresh onRefresh={handleRefresh}>
        <DayNavHeader
          trailAsTitle
          subtitle={formattedDate}
          prevLabel={prevDate && `Previous day: ${dayLabel(prevDate)}`}
          nextLabel={nextDate && `Next day: ${dayLabel(nextDate)}`}
          onPrev={() => goToDay(prevDate)}
          onNext={() => goToDay(nextDate)}
          trail={[
            ...(region
              ? [{ label: region.description, to: regionPath(region.name) }]
              : []),
            {
              label: locationDescription || locationName || locationSlug || '',
              to: `/location/${locationSlug}`,
            },
          ]}
        />

        <DayStrip
          dates={forecastDates}
          current={date || ''}
          alertDays={alertDays}
          onSelect={goToDay}
        />

        {/* The day's content: follows a swipe, then the new day slides in */}
        <div
          key={date}
          className={`day-content${dir ? ` day-content--from-${dir}` : ''}`}
          style={dragStyle}
        >
          <AlertDetail
            alertsById={dayAlertsById}
            allAlertIds={dayAlerts.map((a) => a.id)}
            letterIds={letterIds}
            now={now}
          />

          <PageTabs
            active={tab}
            onChange={setPageTab}
            hasCams={cams.length > 0}
            hasTripReports={false}
          />

          {tab === 'cams' && (
            <>
              <CamsWithPasses
                cams={cams}
                passIds={PASSES_BY_REGION[camRegion ?? ''] || []}
              />
            </>
          )}

          {tab === 'forecast' && (
            <>
              {showDetail && (
                <div className='nearby nearby--place'>
                  <ForecastDetail
                    forecast={detail.forecast!}
                    now={clock}
                    where={`Elevation ${elevationText(detail.forecast!)}`}
                    titleAs='h2'
                    error={detail.error}
                    isUpdating={detail.isUpdating}
                    onRefresh={detail.refresh}
                    note={DETAIL_NOTE}
                  />
                </div>
              )}
              {isToday && !showDetail && (
                <div className='detail-status' role='status'>
                  {detailStatus}
                  {detailFailed && isOnline && (
                    <RefreshButton
                      label='Try again'
                      isBusy={detail.isUpdating}
                      onClick={detail.refresh}
                    />
                  )}
                </div>
              )}
              {(!isToday || detailFailed) && (
                <DayHours
                  day={dayForecast}
                  hours={hours}
                  stats={dayStats}
                  sunrise={sunrise}
                  sunset={sunset}
                  showAll={showAllHours}
                  onShowAll={setShowAllHours}
                />
              )}

              {/* Charts are useful, but not first: shown on request (and only
              rendered then, so the page stays light) */}
              <section className='more-details'>
                <button
                  type='button'
                  className='more-details__toggle'
                  aria-expanded={showDetails}
                  onClick={() => setShowDetails((v) => !v)}
                >
                  {showDetails ? 'Hide details' : 'More details'}: temperature,
                  wind, rain, visibility
                </button>
                {showDetails && (
                  <HourlyMetricCharts
                    hours={hours}
                    dayStats={dayStats}
                    sunrise={sunrise}
                    sunset={sunset}
                  />
                )}
              </section>
            </>
          )}
        </div>
      </PullToRefresh>
    </div>
  );
}

export default HourlyForecastPage;
