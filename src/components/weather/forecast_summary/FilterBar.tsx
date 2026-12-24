// FilterBar.tsx
// Slim line above the grid, shown only when it has something to say: the
// active filter (tap to edit, ✕ to clear), or a one-time action such as
// "My location". The filter itself opens from the bottom bar.

import type { ReactNode } from 'react';
import {
  summarizeCriteria,
  type WeatherCriteria,
} from '../../../utils/weatherFilter';
import './FilterSheet.scss';

interface FilterBarProps {
  criteria: WeatherCriteria;
  isActive: boolean;
  /** How much matches, e.g. "12 days · 5 places" */
  countText: string;
  onOpen: () => void;
  onClear: () => void;
  /** More compact actions beside "Filter by weather" (e.g. My location) */
  extra?: ReactNode;
}

function FilterBar({
  criteria,
  isActive,
  countText,
  onOpen,
  onClear,
  extra,
}: FilterBarProps) {
  if (!isActive) {
    return extra ? <div className='filter-bar'>{extra}</div> : null;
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
        <span className='filter-bar__count'>{countText}</span>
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
