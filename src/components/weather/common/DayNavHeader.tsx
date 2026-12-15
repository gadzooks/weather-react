// DayNavHeader.tsx
// Header for one-day pages: Home · ‹ · title / subtitle · ›.
// Navigation itself comes from useDayNavigation.

import type { ReactNode } from 'react';
import './DayNavHeader.scss';

interface DayNavHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  prevDate: string | null;
  nextDate: string | null;
  onPrev: () => void;
  onNext: () => void;
  onHome: () => void;
}

function DayNavHeader({
  title,
  subtitle,
  prevDate,
  nextDate,
  onPrev,
  onNext,
  onHome,
}: DayNavHeaderProps) {
  return (
    <header className='day-nav-header'>
      <button
        type='button'
        className='day-nav-header__btn day-nav-header__home'
        onClick={onHome}
        aria-label='Home: all locations'
      >
        <span aria-hidden='true'>⌂</span>
      </button>
      <button
        type='button'
        className='day-nav-header__btn'
        onClick={onPrev}
        disabled={!prevDate}
        aria-label={prevDate ? `Previous day: ${prevDate}` : 'No previous day'}
      >
        ‹
      </button>
      <div className='day-nav-header__title'>
        <div className='day-nav-header__main'>{title}</div>
        {subtitle && <div className='day-nav-header__sub'>{subtitle}</div>}
      </div>
      <button
        type='button'
        className='day-nav-header__btn'
        onClick={onNext}
        disabled={!nextDate}
        aria-label={nextDate ? `Next day: ${nextDate}` : 'No next day'}
      >
        ›
      </button>
    </header>
  );
}

export default DayNavHeader;
