// SummaryTable.tsx

import './SummaryTable.scss';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { format, parse } from 'fecha';
import { useNavigate, useNavigationType } from 'react-router-dom';
import type { ForecastResponse } from '../../../interfaces/ForecastResponseInterface';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import Region from './Region';
import type { MatchedAreas } from '../../../interfaces/MatchedAreas';
import alertsFound from '../../../utils/count';
import AlertDetail from '../alerts/AlertDetail';
import GridAlerts from '../alerts/GridAlerts';
import type { AlertProps } from '../../../interfaces/AlertProps';
import { calculateWeekends, firstUpcomingIndex } from '../../../utils/date';
import {
  computeMatches,
  EMPTY_CRITERIA,
  isCriteriaActive,
  type WeatherCriteria,
} from '../../../utils/weatherFilter';
import FilterBar from './FilterBar';
import { useFromHomeState } from '../../../utils/useDayNavigation';
import { useAlertClock } from '../../../utils/alertDays';
import { useAppSelector } from '../../../app/hooks';
import FilterSheet from './FilterSheet';
import { MyLocationButton, MyLocationStatus } from '../my_location/MyLocation';
import { documentTop } from '../../../utils/useFillScreen';

// The grid scrolls inside its own box, so the router's window scroll
// restoration doesn't cover it: remember it here for history back.
const GRID_SCROLL_KEY = 'homeGridScroll';

function useGridScrollRestoration() {
  const ref = useRef<HTMLDivElement>(null);
  const navigationType = useNavigationType();

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (navigationType === 'POP') {
      try {
        const saved = JSON.parse(
          sessionStorage.getItem(GRID_SCROLL_KEY) || 'null',
        );
        if (saved) el.scrollTo(saved.left, saved.top);
      } catch {
        // ignore a bad saved value
      }
    }
    const save = () =>
      sessionStorage.setItem(
        GRID_SCROLL_KEY,
        JSON.stringify({ left: el.scrollLeft, top: el.scrollTop }),
      );
    el.addEventListener('scroll', save, { passive: true });
    return () => el.removeEventListener('scroll', save);
  }, [navigationType]);

  return ref;
}

/**
 * The grid scrolls in its own box, which fills the screen from where it
 * starts down to the bottom bar, so its last rows are never hidden behind
 * the bar. Its top moves with whatever sits above it (banners, the filter
 * line, region tabs): measure it and hand it to the CSS as --grid-top.
 * --grid-width is its visible width, for the alerts inside it. offsetTop, not
 * getBoundingClientRect: a pull to refresh moves the grid for a moment.
 */
function useGridFitsScreen(ref: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => {
      el.style.setProperty('--grid-top', `${documentTop(el)}px`);
      el.style.setProperty('--grid-width', `${el.clientWidth}px`);
    };
    measure();
    window.addEventListener('resize', measure);
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(measure);
    observer?.observe(document.body);
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  });
}

export interface SummaryTableProps {
  forecastResponse: ForecastResponse | null;
  matchedAreas: MatchedAreas;
  criteria: WeatherCriteria;
  onCriteriaChange: (criteria: WeatherCriteria) => void;
  showAqi: boolean;
  /** Filter sheet open; the bottom bar's Filter button opens it */
  isFilterOpen?: boolean;
  onFilterOpenChange?: (open: boolean) => void;
  /** Only one region on the page: list only its locations' alerts */
  isOneRegion?: boolean;
}

function SummaryTable({
  matchedAreas,
  forecastResponse,
  criteria,
  onCriteriaChange,
  showAqi,
  isFilterOpen: isFilterOpenProp,
  onFilterOpenChange,
  isOneRegion = false,
}: SummaryTableProps) {
  const navigate = useNavigate();
  const fromHome = useFromHomeState();
  const [isFilterOpenLocal, setIsFilterOpenLocal] = useState(false);
  const isFilterOpen = isFilterOpenProp ?? isFilterOpenLocal;
  const setIsFilterOpen = onFilterOpenChange ?? setIsFilterOpenLocal;
  const pointEnabled = useAppSelector((s) => !!s.forecast.pointEnabled);
  const gridRef = useGridScrollRestoration();
  useGridFitsScreen(gridRef);
  const now = useAlertClock(forecastResponse?.alertsById);

  const allParsedDates = useMemo(
    () => (forecastResponse?.dates || []).map((d) => parse(d, 'YYYY-MM-DD')),
    [forecastResponse?.dates],
  );
  const startIndex = firstUpcomingIndex(allParsedDates);
  const parsedDates = allParsedDates.slice(startIndex);
  const weekends = calculateWeekends(parsedDates);

  const regions = matchedAreas.regions || [];
  const locationsByRegion = matchedAreas.locationsByRegion || {};

  // Forecasts per location, sliced so indexes line up with the date columns
  const forecastsByLocation = useMemo(() => {
    const result: Record<string, DailyForecastInterface[]> = {};
    const byId = forecastResponse?.forecasts?.byId || {};
    Object.values(locationsByRegion)
      .flat()
      .forEach((loc) => {
        result[loc.name] = (byId[loc.name] || []).slice(startIndex);
      });
    return result;
  }, [forecastResponse?.forecasts, locationsByRegion, startIndex]);

  const filterActive = isCriteriaActive(criteria);
  const matches = useMemo(
    () => computeMatches(forecastsByLocation, criteria, parsedDates.length),
    [forecastsByLocation, criteria, parsedDates.length],
  );

  // Letters still count over the whole forecast (alertProps.allAlerts), so an
  // alert keeps its letter from page to page
  const allAlertIds = forecastResponse?.allAlertIds;
  const regionAlertIds = new Set(
    Object.values(locationsByRegion)
      .flat()
      .flatMap((loc) => loc.alertIds || []),
  );
  // With a filter active, hide locations (and then regions) with no match
  const visibleRegions = regions
    .map((region) => {
      const locations = locationsByRegion[region.name] || [];
      return {
        region,
        locations: filterActive
          ? locations.filter((l) => matches.byLocation[l.name]?.some(Boolean))
          : locations,
      };
    })
    .filter((r) => r.locations.length > 0);

  // A filter hides places: their alerts go too, unless a shown place has
  // them. With no place left, the list stays whole (nothing to go by)
  const shownAlertIds = new Set(
    visibleRegions.flatMap((r) => r.locations.flatMap((l) => l.alertIds || [])),
  );
  const byFilter = filterActive && visibleRegions.length > 0;
  const listedAlertIds = allAlertIds?.filter(
    (id) =>
      (!isOneRegion || regionAlertIds.has(id)) &&
      (!byFilter || shownAlertIds.has(id)),
  );
  const foundAlerts = isOneRegion
    ? !!listedAlertIds?.length
    : alertsFound(forecastResponse?.alertsById);
  const alertProps: AlertProps = {
    alertsById: forecastResponse?.alertsById || null,
    allAlerts: allAlertIds || null,
    foundAlerts,
    now,
  };

  const alerts = (
    <div className='all-alerts'>
      {isOneRegion ? (
        <AlertDetail
          allAlertIds={listedAlertIds}
          letterIds={allAlertIds}
          alertsById={forecastResponse?.alertsById}
          now={now}
          backToTop
          byHazard
          groupAbove={1}
        />
      ) : (
        // The full grid: by region, in the grid's order
        <GridAlerts
          regions={visibleRegions}
          alertsById={forecastResponse?.alertsById}
          alertIds={listedAlertIds || []}
          now={now}
        />
      )}
    </div>
  );

  const clearFilter = () => onCriteriaChange({ ...EMPTY_CRITERIA });
  const countText = `${matches.matchingDays} days · ${matches.matchingLocations} places`;

  return (
    <>
      <FilterBar
        criteria={criteria}
        isActive={filterActive}
        countText={countText}
        onOpen={() => setIsFilterOpen(true)}
        onClear={clearFilter}
        extra={pointEnabled ? undefined : <MyLocationButton />}
      />
      <MyLocationStatus />
      <FilterSheet
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        criteria={criteria}
        onChange={onCriteriaChange}
        countText={countText}
        showText={`Show ${matches.matchingDays} days`}
      />

      {filterActive && matches.matchingDays === 0 ? (
        <>
          <div className='filter-empty'>
            <p>No days match these conditions.</p>
            <button
              type='button'
              className='filter-btn filter-btn--secondary'
              onClick={clearFilter}
            >
              Clear filter
            </button>
          </div>
          {alerts}
        </>
      ) : (
        <div
          ref={gridRef}
          className={`table-wrapper summary-grid-wrapper${foundAlerts ? ' has-alerts' : ''}`}
        >
          {/* The alerts scroll with the grid, after its last region: the grid
              fills the screen, so nothing below it would be reachable */}
          <div className='summary-grid-content'>
            <table
              className='table styled-table summary-grid'
              data-has-alerts={foundAlerts || undefined}
            >
              <thead className='table-heading'>
                <tr>
                  {foundAlerts && (
                    <td className='alerts-header'>
                      <i className='wi wi-lightning' title='Weather alerts' />
                    </td>
                  )}
                  <td className='location-header'>Location</td>
                  {parsedDates.map((date, index) => {
                    if (date === null) return null;
                    const isWeekendDate = weekends[index];
                    const dimmed = filterActive && !matches.byDay[index];
                    const dateKey = format(date, 'YYYY-MM-DD');
                    const classes = [
                      'date-head',
                      isWeekendDate ? 'weekend-header' : '',
                      dimmed ? 'no-match-day' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');

                    return (
                      <td key={dateKey} align='center' className={classes}>
                        <div className='day-of-week'>
                          {format(date, 'ddd').toUpperCase()}
                        </div>
                        <button
                          type='button'
                          className={`button-2${isWeekendDate ? ' weekend' : ''}`}
                          onClick={() => navigate(`/${dateKey}`, fromHome)}
                        >
                          {format(date, 'DD')}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              </thead>
              {forecastResponse?.forecasts &&
                visibleRegions.map(({ region, locations }) => (
                  <Region
                    key={region.name}
                    isWeekend={weekends}
                    region={region}
                    locations={locations}
                    forecastsByLocation={forecastsByLocation}
                    alertProps={alertProps}
                    showAqi={showAqi}
                    matchesByLocation={
                      filterActive ? matches.byLocation : undefined
                    }
                  />
                ))}
            </table>
            {alerts}
          </div>
        </div>
      )}
    </>
  );
}

export default SummaryTable;
