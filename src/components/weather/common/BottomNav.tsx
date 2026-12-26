// BottomNav.tsx
// The app's bottom bar, always on screen: Near me, Places, Filter, Settings.
// - Near me opens the forecast where the user is; on it already, scrolls to top.
// - Places (home) opens the full grid (see useGoHome); on it already, scrolls to top.
// - Filter opens the weather filter sheet: in place on the grid and the date
//   page, on the grid from any other page.
// - Settings opens the settings drawer.
// The page keeps clear of it with padding (--bottom-nav-height, index.css).

import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { NEAR_ME_PATH } from '../../../utils/launch';
import { pageHasFilter } from '../../../utils/weatherFilter';
import { scrollToTop, useGoHome } from '../../../utils/useDayNavigation';
import './BottomNav.scss';

interface BottomNavProps {
  isFilterActive: boolean;
  isFilterOpen: boolean;
  onOpenFilter: () => void;
  isSettingsOpen: boolean;
  onToggleSettings: () => void;
}

function NearMeIcon() {
  return (
    <svg viewBox='0 0 24 24' aria-hidden='true'>
      <path d='M12 21s7-6.3 7-11.5a7 7 0 0 0-14 0C5 14.7 12 21 12 21z' />
      <circle cx='12' cy='9.5' r='2.5' />
    </svg>
  );
}

function PlacesIcon() {
  return (
    <svg viewBox='0 0 24 24' aria-hidden='true'>
      <path d='M4 5h16v14H4zM4 10h16M4 14.5h16M10 5v14' />
    </svg>
  );
}

function FilterIcon() {
  return (
    <svg viewBox='0 0 24 24' aria-hidden='true'>
      <path d='M4 6h16M7 12h10M10 18h4' />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg viewBox='0 0 24 24' aria-hidden='true'>
      <circle cx='12' cy='12' r='3' />
      <path d='M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1' />
    </svg>
  );
}

function BottomNav({
  isFilterActive,
  isFilterOpen,
  onOpenFilter,
  isSettingsOpen,
  onToggleSettings,
}: BottomNavProps) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const goHome = useGoHome();
  const onGrid = pathname === '/';
  const isHome = onGrid && !search;
  const isNearMe = pathname === NEAR_ME_PATH;

  const openFilter = () => {
    // The filter works on the grid and the date page: go to the grid first
    // from any other page
    if (!pageHasFilter(pathname)) navigate('/');
    onOpenFilter();
  };

  // A portal keeps position: fixed clear of any transformed parent. It stays
  // usable over the sheets: Filter or Settings again closes them.
  return createPortal(
    <nav className='bottom-nav' aria-label='Main' data-modal-keep=''>
      <button
        type='button'
        className='bottom-nav__item'
        onClick={() => (isNearMe ? scrollToTop() : navigate(NEAR_ME_PATH))}
        aria-current={isNearMe ? 'page' : undefined}
      >
        <NearMeIcon />
        <span className='bottom-nav__label'>Near me</span>
      </button>
      <button
        type='button'
        className='bottom-nav__item'
        onClick={goHome}
        aria-current={isHome ? 'page' : undefined}
      >
        <PlacesIcon />
        <span className='bottom-nav__label'>Places</span>
      </button>
      <button
        type='button'
        className={`bottom-nav__item${isFilterActive ? ' bottom-nav__item--on' : ''}`}
        onClick={openFilter}
        aria-haspopup='dialog'
        aria-expanded={isFilterOpen}
        aria-label={isFilterActive ? 'Filter (on)' : 'Filter'}
      >
        <span className='bottom-nav__icon'>
          <FilterIcon />
          {isFilterActive && (
            <span className='bottom-nav__dot' aria-hidden='true' />
          )}
        </span>
        <span className='bottom-nav__label'>
          {isFilterActive ? 'Filter on' : 'Filter'}
        </span>
      </button>
      <button
        type='button'
        className='bottom-nav__item'
        onClick={onToggleSettings}
        aria-haspopup='dialog'
        aria-expanded={isSettingsOpen}
      >
        <SettingsIcon />
        <span className='bottom-nav__label'>Settings</span>
      </button>
    </nav>,
    document.body,
  );
}

export default BottomNav;
