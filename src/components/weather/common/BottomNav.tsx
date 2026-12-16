// BottomNav.tsx
// The app's bottom bar, always on screen: Home, Filter, Settings.
// - Home opens the full grid (see useGoHome); on it already, scrolls to top.
// - Filter opens the weather filter sheet on the grid, from any page.
// - Settings opens the settings drawer.
// The page keeps clear of it with padding (--bottom-nav-height, index.css).

import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useGoHome } from '../../../utils/useDayNavigation';
import './BottomNav.scss';

interface BottomNavProps {
  isFilterActive: boolean;
  isFilterOpen: boolean;
  onOpenFilter: () => void;
  isSettingsOpen: boolean;
  onToggleSettings: () => void;
}

function HomeIcon() {
  return (
    <svg viewBox='0 0 24 24' aria-hidden='true'>
      <path d='M3 10.5 12 3l9 7.5' />
      <path d='M5.5 9v11h5v-6h3v6h5V9' />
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

  const openFilter = () => {
    // The filter works on the grid: go there first from any other page
    if (!onGrid) navigate('/');
    onOpenFilter();
  };

  // A portal keeps position: fixed clear of any transformed parent
  return createPortal(
    <nav className='bottom-nav' aria-label='Main'>
      <button
        type='button'
        className='bottom-nav__item'
        onClick={goHome}
        aria-current={isHome ? 'page' : undefined}
      >
        <HomeIcon />
        <span className='bottom-nav__label'>Home</span>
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
