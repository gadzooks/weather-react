// DayNavHeader.tsx
// Header for pages you step through (one-day pages, location pages):
// a breadcrumb trail (Places › region › …), then ‹ · title / subtitle · ›.
// Navigation comes from usePageNavigation; Places is also in the bottom bar
// (common/BottomNav), and the trail's Places works the same way (useGoHome).

import type { ReactNode } from 'react';
import Breadcrumbs, { type BreadcrumbItem } from './Breadcrumbs';
import { useGoHome } from '../../../utils/useDayNavigation';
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
  /** Crumbs after Places, e.g. the region; not the page itself (the title) */
  trail?: BreadcrumbItem[];
}

function DayNavHeader({
  title,
  subtitle,
  prevLabel,
  nextLabel,
  onPrev,
  onNext,
  trail = [],
}: DayNavHeaderProps) {
  const goHome = useGoHome();
  return (
    <>
      <Breadcrumbs
        compact
        items={[{ label: 'Places', to: '/', onClick: goHome }, ...trail]}
      />
      <header className='day-nav-header'>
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
    </>
  );
}

export default DayNavHeader;
