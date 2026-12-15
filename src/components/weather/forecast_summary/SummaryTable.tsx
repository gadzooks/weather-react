// SummaryTable.tsx

import './SummaryTable.scss';
import { useMemo, useState } from 'react';
import { format, parse } from 'fecha';
import { useNavigate } from 'react-router-dom';
import type { ForecastResponse } from '../../../interfaces/ForecastResponseInterface';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import Region from './Region';
import type { MatchedAreas } from '../../../interfaces/MatchedAreas';
import alertsFound from '../../../utils/count';
import AlertDetail from '../alerts/AlertDetail';
import type { AlertProps } from '../../../interfaces/AlertProps';
import { calculateWeekends } from '../../../utils/date';
import {
  computeMatches,
  EMPTY_CRITERIA,
  isCriteriaActive,
  type WeatherCriteria,
} from '../../../utils/weatherFilter';
import FilterBar from './FilterBar';
import FilterSheet from './FilterSheet';

export interface SummaryTableProps {
  forecastResponse: ForecastResponse | null;
  matchedAreas: MatchedAreas;
  criteria: WeatherCriteria;
  onCriteriaChange: (criteria: WeatherCriteria) => void;
  showAqi: boolean;
}

/** Index of the first date that is today or later (past days are hidden) */
function firstUpcomingIndex(dates: (Date | null)[]): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const i = dates.findIndex((date) => date !== null && date >= today);
  return i === -1 ? dates.length : i;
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
      />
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
        <div className='table-wrapper'>
          <table className='table styled-table summary-grid'>
            <thead className='table-heading'>
              <tr>
                <td className='location-header'>Location</td>
                {parsedDates.map((date, index) => {
                  if (date === null) return null;
                  const isWeekendDate = weekends[index];
                  const dimmed = filterActive && !matches.byDay[index];
                  const dateKey = format(date, 'YYYY-MM-DD');
                  const classes = [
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
                        onClick={() => navigate(`/${dateKey}`)}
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
