// FilterBar.tsx
// Slim bar above the grid: opens the filter sheet and shows the active filter.

import type { ReactNode } from 'react';
import {
  summarizeCriteria,
  type WeatherCriteria,
} from '../../../utils/weatherFilter';
import './FilterSheet.scss';

interface FilterBarProps {
  criteria: WeatherCriteria;
  isActive: boolean;
  matchingDays: number;
  matchingLocations: number;
  onOpen: () => void;
  onClear: () => void;
  /** More compact actions beside "Filter by weather" (e.g. My location) */
  extra?: ReactNode;
}

function FilterBar({
  criteria,
  isActive,
  matchingDays,
  matchingLocations,
  onOpen,
  onClear,
  extra,
}: FilterBarProps) {
  if (!isActive) {
    return (
      <div className='filter-bar'>
        <button type='button' className='filter-bar__open' onClick={onOpen}>
          <i className='wi wi-thermometer' aria-hidden='true' /> Filter by
          weather
        </button>
        {extra}
      </div>
    );
  }

  return (
    <div className='filter-bar filter-bar--active'>
      <button
        type='button'
        className='filter-bar__summary'
        onClick={onOpen}
        aria-label={`Edit filter: ${summarizeCriteria(criteria)}`}
      >
        <span className='filter-bar__criteria'>
          {summarizeCriteria(criteria)}
        </span>
        <span className='filter-bar__count'>
          {matchingDays} days · {matchingLocations} places
        </span>
      </button>
      <button
        type='button'
        className='filter-bar__clear'
        onClick={onClear}
        aria-label='Clear filter'
      >
        ✕
      </button>
    </div>
  );
}

export default FilterBar;
