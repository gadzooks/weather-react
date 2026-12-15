// SummaryTable.tsx

import './SummaryTable.scss';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { format, parse } from 'fecha';
import { useNavigate, useNavigationType } from 'react-router-dom';
import type { ForecastResponse } from '../../../interfaces/ForecastResponseInterface';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import Region from './Region';
import type { MatchedAreas } from '../../../interfaces/MatchedAreas';
import alertsFound from '../../../utils/count';
import AlertDetail from '../alerts/AlertDetail';
import type { AlertProps } from '../../../interfaces/AlertProps';
import { calculateWeekends, firstUpcomingIndex } from '../../../utils/date';
import {
  computeMatches,
  EMPTY_CRITERIA,
  isCriteriaActive,
  type WeatherCriteria,
} from '../../../utils/weatherFilter';
import FilterBar from './FilterBar';
import { FROM_HOME } from '../../../utils/useDayNavigation';
import FilterSheet from './FilterSheet';
import { MyLocationButton, MyLocationStatus } from '../my_location/MyLocation';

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

export interface SummaryTableProps {
  forecastResponse: ForecastResponse | null;
  matchedAreas: MatchedAreas;
  criteria: WeatherCriteria;
  onCriteriaChange: (criteria: WeatherCriteria) => void;
  showAqi: boolean;
}

function SummaryTable({
  matchedAreas,
  forecastResponse,
  criteria,
  onCriteriaChange,
  showAqi,
}: SummaryTableProps) {
  const navigate = useNavigate();
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const gridRef = useGridScrollRestoration();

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

  const foundAlerts = alertsFound(forecastResponse?.alertsById);
  const alertProps: AlertProps = {
    alertsById: forecastResponse?.alertsById || null,
    allAlerts: forecastResponse?.allAlertIds || null,
    foundAlerts,
  };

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

  const clearFilter = () => onCriteriaChange({ ...EMPTY_CRITERIA });

  return (
    <>
      <FilterBar
        criteria={criteria}
        isActive={filterActive}
        matchingDays={matches.matchingDays}
        matchingLocations={matches.matchingLocations}
        onOpen={() => setIsFilterOpen(true)}
        onClear={clearFilter}
        extra={<MyLocationButton />}
      />
      <MyLocationStatus />
      <FilterSheet
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        criteria={criteria}
        onChange={onCriteriaChange}
        matchingDays={matches.matchingDays}
        matchingLocations={matches.matchingLocations}
      />

      {filterActive && matches.matchingDays === 0 ? (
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
      ) : (
        <div
          ref={gridRef}
          className={`table-wrapper summary-grid-wrapper${foundAlerts ? ' has-alerts' : ''}`}
        >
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
                        onClick={() => navigate(`/${dateKey}`, FROM_HOME)}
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
        </div>
      )}
      <div className='all-alerts'>
        <AlertDetail
          allAlertIds={forecastResponse?.allAlertIds}
          alertsById={forecastResponse?.alertsById}
        />
      </div>
    </>
  );
}

export default SummaryTable;
