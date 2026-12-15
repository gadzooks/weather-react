// HourlyForecastPage.tsx
// Standalone hourly forecast page with detailed metrics and charts
import React, { useEffect, useState, useMemo } from 'react';
import {
  useParams,
  useNavigate,
  useOutletContext,
  useLocation,
  Link,
} from 'react-router-dom';
import { format, parse } from 'fecha';
import './HourlyForecastPage.scss';
import type {
  HourlyForecastInterface,
  ActivityWindow,
  RainWindow,
} from '../../../interfaces/HourlyForecastInterface';
import {
  findBestWindow,
  findRainWindows,
} from '../../../interfaces/HourlyForecastInterface';
import classify from '../../../utils/dayCondition';
import DaySummaryCard from './DaySummaryCard';
import AlertDetail from '../alerts/AlertDetail';
import DayStrip from './DayStrip';
import {
  alertDayFlags,
  alertsForDate,
  locationAlertIds,
} from '../../../utils/alertDays';
import HourlyMetricCharts from './HourlyMetricCharts';
import { useAppSelector } from '../../../app/hooks';
import type { OutletContextType } from '../../../App';
import { fromSlugById } from '../../../utils/slug';
import { firstUpcomingIndex } from '../../../utils/date';
import { useSwipeNavigation } from '../../../utils/useSwipeNavigation';
import { extractHourlyFromRedux } from '../../../utils/extractHourlyFromRedux';

/** Navigation state carried by links into and between day pages */
interface DayPageState {
  /** 'home' when opened from the home grid: Home then goes back in history */
  from?: string;
  /** Which way the last day change went, for the slide-in */
  dir?: 'next' | 'prev';
}

// Hour cards only show a metric when it is worth reading
const HOUR_PRECIP_SHOWN = 20;
const HOUR_GUST_SHOWN = 20;
const FEELS_LIKE_SHOWN = 5;

interface DayStats {
  tempMax: number;
  tempMin: number;
  avgTemp: number;
  precipTotal: number;
  maxPrecipProb: number;
  avgWindSpeed: number;
  maxWindGust: number;
  avgVisibility: number;
  minVisibility: number;
  avgCloudCover: number;
  maxUvIndex: number;
}

interface SunTimes {
  sunrise: string | null;
  sunset: string | null;
  sunriseIndex: number;
  sunsetIndex: number;
}

function calculateDayStats(hours: HourlyForecastInterface[]): DayStats {
  if (hours.length === 0) {
    return {
      tempMax: 0,
      tempMin: 0,
      avgTemp: 0,
      precipTotal: 0,
      maxPrecipProb: 0,
      avgWindSpeed: 0,
      maxWindGust: 0,
      avgVisibility: 0,
      minVisibility: 0,
      avgCloudCover: 0,
      maxUvIndex: 0,
    };
  }

  const temps = hours.map((h) => h.temp);
  const tempMax = Math.max(...temps);
  const tempMin = Math.min(...temps);
  const avgTemp = temps.reduce((a, b) => a + b, 0) / temps.length;

  const precipTotal = hours.reduce((sum, h) => sum + h.precip, 0);
  const maxPrecipProb = Math.max(...hours.map((h) => h.precipprob));

  const avgWindSpeed =
    hours.reduce((sum, h) => sum + h.windspeed, 0) / hours.length;
  const maxWindGust = Math.max(...hours.map((h) => h.windgust));

  const visibilities = hours.map((h) => h.visibility);
  const avgVisibility = visibilities.reduce((a, b) => a + b, 0) / hours.length;
  const minVisibility = Math.min(...visibilities);

  const avgCloudCover =
    hours.reduce((sum, h) => sum + h.cloudcover, 0) / hours.length;

  const maxUvIndex = Math.max(...hours.map((h) => h.uvindex));

  return {
    tempMax,
    tempMin,
    avgTemp,
    precipTotal,
    maxPrecipProb,
    avgWindSpeed,
    maxWindGust,
    avgVisibility,
    minVisibility,
    avgCloudCover,
    maxUvIndex,
  };
}

function extractSunTimes(
  hours: HourlyForecastInterface[],
  sunriseTime: string | null,
  sunsetTime: string | null,
): SunTimes {
  // Find sunrise and sunset times from the day-level data
  let sunriseIndex = -1;
  let sunsetIndex = -1;

  // Find the hour index closest to sunrise and sunset
  if (sunriseTime) {
    const sunriseHour = parseInt(sunriseTime.split(':')[0], 10);
    sunriseIndex = hours.findIndex((h) => {
      const hourNum = parseInt(h.datetime.split(':')[0], 10);
      return hourNum === sunriseHour;
    });
  }

  if (sunsetTime) {
    const sunsetHour = parseInt(sunsetTime.split(':')[0], 10);
    sunsetIndex = hours.findIndex((h) => {
      const hourNum = parseInt(h.datetime.split(':')[0], 10);
      return hourNum === sunsetHour;
    });
  }

  return {
    sunrise: sunriseTime,
    sunset: sunsetTime,
    sunriseIndex,
    sunsetIndex,
  };
}

function getFilteredHours(
  hours: HourlyForecastInterface[],
  sunriseIndex: number,
  sunsetIndex: number,
  showAll: boolean,
): HourlyForecastInterface[] {
  if (showAll) {
    return hours;
  }

  // If we don't have both sunrise and sunset, show all hours
  if (sunriseIndex === -1 || sunsetIndex === -1) {
    return hours;
  }

  // Show 2 hours before sunrise to 2 hours after sunset
  const startIndex = Math.max(0, sunriseIndex - 2);
  const endIndex = Math.min(hours.length, sunsetIndex + 3); // +3 because slice is exclusive

  return hours.slice(startIndex, endIndex);
}

function formatHourShort(datetime: string): string {
  const hour = parseInt(datetime.split(':')[0], 10);
  if (hour === 0) return '12a';
  if (hour === 12) return '12p';
  return hour < 12 ? `${hour}a` : `${hour - 12}p`;
}

/**
 * Get the index of current date in the dates array
 */
function getCurrentDateIndex(dates: string[], currentDate: string): number {
  return dates.findIndex((d) => d === currentDate);
}

/**
 * Get previous/next date from dates array
 */
function getAdjacentDate(
  dates: string[],
  currentDate: string,
  direction: 'prev' | 'next',
): string | null {
  const currentIndex = getCurrentDateIndex(dates, currentDate);
  if (currentIndex === -1) return null;

  const targetIndex =
    direction === 'prev' ? currentIndex - 1 : currentIndex + 1;
  if (targetIndex < 0 || targetIndex >= dates.length) return null;

  return dates[targetIndex];
}

function HourlyForecastPage() {
  const { locationSlug, date } = useParams<{
    locationSlug: string;
    date: string;
  }>();
  const navigate = useNavigate();
  const routerLocation = useLocation();
  const navState = (routerLocation.state || {}) as DayPageState;
  const { refreshForecast } = useOutletContext<OutletContextType>();
  const appState = useAppSelector((state) => state.forecast);

  const [hours, setHours] = useState<HourlyForecastInterface[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showFullForecast, setShowFullForecast] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const [touchStart, setTouchStart] = useState(0);
  const [locationName, setLocationName] = useState<string>('');
  const [locationDescription, setLocationDescription] = useState<string>('');
  const [sunrise, setSunrise] = useState<string | null>(null);
  const [sunset, setSunset] = useState<string | null>(null);

  // Look up the location from Redux store using the slug
  const location =
    locationSlug && appState.forecast?.locations.byId
      ? fromSlugById(locationSlug, appState.forecast.locations.byId)
      : undefined;

  // Day-level forecast, so the summary matches the grid cell exactly
  const dayForecast =
    location && date
      ? appState.forecast?.forecasts.byId[location.name]?.find(
          (d) => d.datetime === date,
        )
      : undefined;

  // Date navigation covers today onward; past days are hidden everywhere
  const forecastDates = useMemo(() => {
    const dates = appState.forecast?.dates || [];
    return dates.slice(
      firstUpcomingIndex(dates.map((d) => parse(d, 'YYYY-MM-DD'))),
    );
  }, [appState.forecast?.dates]);
  const prevDate = getAdjacentDate(forecastDates, date || '', 'prev');
  const nextDate = getAdjacentDate(forecastDates, date || '', 'next');

  const alertsById = appState.forecast?.alertsById;
  const alertIds = useMemo(
    () => locationAlertIds(appState.forecast?.regions, location?.name),
    [appState.forecast?.regions, location?.name],
  );
  const dayAlerts = date ? alertsForDate(alertIds, alertsById, date) : [];
  const alertDays = useMemo(
    () => alertDayFlags(alertIds, alertsById, forecastDates),
    [alertIds, alertsById, forecastDates],
  );

  // Changing day replaces the history entry, so browser back leaves the day
  // page (to wherever you came from) instead of stepping back through days
  const goToDay = (target: string | null) => {
    if (!target || !locationSlug || !date) return;
    const dir: DayPageState['dir'] = target > date ? 'next' : 'prev';
    navigate(`/location/${locationSlug}/${target}`, {
      replace: true,
      state: { ...navState, dir },
    });
  };

  // Opened from the home grid: go back, so the grid keeps its scroll position
  const goHome = () => {
    if (navState.from === 'home') navigate(-1);
    else navigate('/');
  };

  const swipeHandlers = useSwipeNavigation({
    // Swipe left = next day (forward in time, like turning a page)
    onSwipeLeft: () => goToDay(nextDate),
    // Swipe right = previous day
    onSwipeRight: () => goToDay(prevDate),
    disabled: refreshing || loading,
    minSwipeDistance: 75,
  });

  // While swiping the day follows the finger; with no day that way it resists
  const { offsetX } = swipeHandlers;
  const hasTarget = offsetX < 0 ? !!nextDate : !!prevDate;
  const dragX = hasTarget ? offsetX * 0.6 : offsetX * 0.15;
  const dragStyle = offsetX
    ? {
        transform: `translateX(${dragX}px)`,
        opacity: 1 - Math.min(Math.abs(dragX) / 400, 0.4),
        transition: 'none',
      }
    : undefined;

  // Memoize computed values
  const dayStats = useMemo(() => calculateDayStats(hours), [hours]);
  const sunTimes = useMemo(() => {
    const times = extractSunTimes(hours, sunrise, sunset);
    return times;
  }, [hours, sunrise, sunset]);

  const bestWindow = useMemo<ActivityWindow | null>(
    () => findBestWindow(hours),
    [hours],
  );

  const rainWindows = useMemo<RainWindow[]>(
    () => findRainWindows(hours),
    [hours],
  );

  // Filter hours based on sunrise to sunset window
  const displayedHours = useMemo(
    () =>
      getFilteredHours(
        hours,
        sunTimes.sunriseIndex,
        sunTimes.sunsetIndex,
        showFullForecast,
      ),
    [hours, sunTimes.sunriseIndex, sunTimes.sunsetIndex, showFullForecast],
  );

  // Parse date for display
  const parsedDate = date ? new Date(`${date}T12:00:00`) : null;

  const formattedDate =
    parsedDate && !isNaN(parsedDate.getTime())
      ? format(parsedDate, 'ddd, MMM D')
      : date || '';

  // Hourly data comes from the forecast already in Redux, so this re-runs
  // after a refresh too
  useEffect(() => {
    if (!location || !date) return;

    // A past or unknown day: go to the location page, which explains why
    if (!forecastDates.includes(date)) {
      navigate(`/location/${locationSlug}?outdated_date=${date}`, {
        replace: true,
      });
      return;
    }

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
  ]);

  // Pull-to-refresh fetches a fresh forecast for the whole app
  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshForecast();
    setRefreshing(false);
  };

  // Pull-to-refresh handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    // Only enable pull-to-refresh when at the top of the page
    // and not interacting with buttons (which have their own touch handling)
    const target = e.target as HTMLElement;
    if (window.scrollY === 0 && !target.closest('button')) {
      setTouchStart(e.touches[0].clientY);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStart === 0) return;

    const currentTouch = e.touches[0].clientY;
    const distance = currentTouch - touchStart;

    if (distance > 0 && window.scrollY === 0) {
      setPullDistance(Math.min(distance, 100));
    }
  };

  const handleTouchEnd = async () => {
    if (pullDistance > 60) {
      await handleRefresh();
    }
    // Only update state if values are non-zero to avoid unnecessary re-renders
    if (touchStart !== 0) setTouchStart(0);
    if (pullDistance !== 0) setPullDistance(0);
  };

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
      className='hourly-forecast-page'
      onTouchStart={(e) => {
        handleTouchStart(e);
        swipeHandlers.onTouchStart(e);
      }}
      onTouchMove={(e) => {
        handleTouchMove(e);
        swipeHandlers.onTouchMove(e);
      }}
      onTouchEnd={(e) => {
        handleTouchEnd();
        swipeHandlers.onTouchEnd(e);
      }}
    >
      {/* Pull-to-refresh indicator */}
      {pullDistance > 0 && (
        <div
          className='pull-refresh-indicator'
          style={{
            opacity: Math.min(pullDistance / 60, 1),
            transform: `translateY(${pullDistance}px)`,
          }}
        >
          {pullDistance > 60 ? '↻ Release to refresh' : '↓ Pull to refresh'}
        </div>
      )}

      {/* Header: home · prev day · location / date · next day */}
      <header className='day-header'>
        <button
          type='button'
          className='day-header__home'
          onClick={goHome}
          aria-label='Home: all locations'
        >
          <span aria-hidden='true'>⌂</span>
        </button>
        <button
          type='button'
          className='day-header__nav'
          onClick={() => goToDay(prevDate)}
          disabled={!prevDate}
          aria-label={
            prevDate ? `Previous day: ${prevDate}` : 'No previous day'
          }
        >
          ‹
        </button>
        <div className='day-header__title'>
          <Link
            className='day-header__location'
            to={`/location/${locationSlug}`}
            title='Forecast, chart and trip reports for this location'
          >
            {locationDescription || locationName || locationSlug}
            <span className='day-header__chevron' aria-hidden='true'>
              ›
            </span>
          </Link>
          <span className='day-header__date'>{formattedDate}</span>
        </div>
        <button
          type='button'
          className='day-header__nav'
          onClick={() => goToDay(nextDate)}
          disabled={!nextDate}
          aria-label={nextDate ? `Next day: ${nextDate}` : 'No next day'}
        >
          ›
        </button>
      </header>

      <DayStrip
        dates={forecastDates}
        current={date || ''}
        alertDays={alertDays}
        onSelect={goToDay}
      />

      {/* The day's content: follows a swipe, then the new day slides in */}
      <div
        key={date}
        className={`day-content${navState.dir ? ` day-content--from-${navState.dir}` : ''}`}
        style={dragStyle}
      >
        <AlertDetail
          alertsById={alertsById}
          allAlertIds={dayAlerts.map((a) => a.id)}
        />

        <DaySummaryCard
          day={dayForecast}
          stats={dayStats}
          sunrise={sunTimes.sunrise}
          sunset={sunTimes.sunset}
          bestWindow={bestWindow}
          rainWindows={rainWindows}
        />

        {/* Hourly Timeline */}
        <section className='timeline-section'>
          <div className='section-header'>
            <h2 className='section-title'>
              {showFullForecast ? '24 hours' : 'Daylight hours'}
            </h2>
            <label className='forecast-toggle'>
              <input
                type='checkbox'
                checked={showFullForecast}
                onChange={(e) => setShowFullForecast(e.target.checked)}
              />
              <span className='toggle-label'>Show all 24h</span>
            </label>
          </div>

          <div className='hourly-timeline'>
            <div
              className='timeline-grid'
              style={{
                gridTemplateColumns: `repeat(${displayedHours.length}, 1fr)`,
              }}
            >
              {displayedHours.map((hour) => {
                const originalIndex = hours.indexOf(hour);
                const isSunrise = originalIndex === sunTimes.sunriseIndex;
                const isSunset = originalIndex === sunTimes.sunsetIndex;
                const condition = classify(hour);
                const showFeels =
                  Math.abs(
                    Math.round(hour.feelslike) - Math.round(hour.temp),
                  ) >= FEELS_LIKE_SHOWN;

                return (
                  <div
                    key={hour.datetime}
                    className={`hour-card ${hour.precipprob >= 40 ? 'rainy' : ''} ${isSunrise ? 'sunrise' : ''} ${isSunset ? 'sunset' : ''}`}
                  >
                    {(isSunrise || isSunset) && (
                      <div className='sun-marker'>
                        <i
                          className={`wi ${isSunrise ? 'wi-sunrise' : 'wi-sunset'}`}
                        />
                      </div>
                    )}

                    <div className='hour-time'>
                      {formatHourShort(hour.datetime)}
                    </div>
                    <div className='hour-icon'>
                      <i
                        className={condition.iconClass}
                        title={condition.label}
                      />
                    </div>
                    <div className='hour-temp'>
                      {Math.round(hour.temp)}&deg;
                    </div>
                    {showFeels && (
                      <div className='hour-feels'>
                        feels {Math.round(hour.feelslike)}&deg;
                      </div>
                    )}
                    <div className='hour-metrics'>
                      {hour.precipprob >= HOUR_PRECIP_SHOWN && (
                        <div className='metric precip'>
                          <i className='wi wi-raindrop' />
                          <span className='metric-value'>
                            {Math.round(hour.precipprob)}%
                          </span>
                        </div>
                      )}
                      {hour.windgust >= HOUR_GUST_SHOWN && (
                        <div className='metric wind'>
                          <i className='wi wi-strong-wind' />
                          <span className='metric-value'>
                            {Math.round(hour.windgust)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Charts are useful, but not first: shown on request (and only
          rendered then, so the page stays light) */}
        <section className='more-details'>
          <button
            type='button'
            className='more-details__toggle'
            aria-expanded={showDetails}
            onClick={() => setShowDetails((v) => !v)}
          >
            {showDetails ? 'Hide details' : 'More details'}: temperature, wind,
            rain, visibility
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
      </div>
    </div>
  );
}

export default HourlyForecastPage;
