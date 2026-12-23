// DayNavHeader.tsx
// Header for pages you step through (one-day pages, location pages):
// a breadcrumb trail (⌂ › region › …, Places as a home icon), then ‹ · title / subtitle · ›.
// With `trailAsTitle` the trail is the title instead ("⌂ › Cities" over
// "Bonney Lake"), for a page whose place is already its last crumb (the
// location-day page).
// The top line ends with a share icon (common/ShareButton); with
// `trailAsTitle` it is the only thing on that line.
// Navigation comes from usePageNavigation; Places is also in the bottom bar
// (common/BottomNav), and the trail's Places works the same way (useGoHome).

import type { ReactNode } from 'react';
import Breadcrumbs, { type BreadcrumbItem, placesCrumb } from './Breadcrumbs';
import ShareButton from './ShareButton';
import { useGoHome } from '../../../utils/useDayNavigation';
import './DayNavHeader.scss';

interface DayNavHeaderProps {
  /** Not shown with trailAsTitle (the trail's last crumb is the title) */
  title?: ReactNode;
  subtitle?: ReactNode;
  /** Screen-reader label for ‹, e.g. "Previous day: Tue Dec 15"; null = none */
  prevLabel: string | null;
  /** Screen-reader label for ›; null = none */
  nextLabel: string | null;
  onPrev: () => void;
  onNext: () => void;
  /** Crumbs after Places, e.g. the region; not the page itself (the title) */
  trail?: BreadcrumbItem[];
  /** The trail, ending at the page's place, is the title */
  trailAsTitle?: boolean;
}

function DayNavHeader({
  title,
  subtitle,
  prevLabel,
  nextLabel,
  onPrev,
  onNext,
  trail = [],
  trailAsTitle = false,
}: DayNavHeaderProps) {
  const goHome = useGoHome();
  const places = placesCrumb(goHome);
  return (
    <>
      <div className='day-nav-header__top'>
        {!trailAsTitle && <Breadcrumbs compact items={[places, ...trail]} />}
        <ShareButton />
      </div>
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
          {trailAsTitle ? (
            <Breadcrumbs variant='title' items={[places, ...trail]} />
          ) : (
            <div className='day-nav-header__main'>{title}</div>
          )}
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
