// DayNavHeader.tsx
// Header for pages you step through (one-day pages, location pages):
// Home · ‹ · title / subtitle · ›. Navigation comes from usePageNavigation.

import type { ReactNode } from 'react';
import './DayNavHeader.scss';

interface DayNavHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Screen-reader label for ‹, e.g. "Previous day: Tue Dec 15"; null = none */
  prevLabel: string | null;
  /** Screen-reader label for ›; null = none */
  nextLabel: string | null;
  onPrev: () => void;
  onNext: () => void;
  onHome: () => void;
}

function DayNavHeader({
  title,
  subtitle,
  prevLabel,
  nextLabel,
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
        disabled={!prevLabel}
        aria-label={prevLabel || 'Nothing before this'}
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
        disabled={!nextLabel}
        aria-label={nextLabel || 'Nothing after this'}
      >
        ›
      </button>
    </header>
  );
}

export default DayNavHeader;
