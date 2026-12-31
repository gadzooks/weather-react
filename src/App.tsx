// App.tsx

import { useEffect, useState } from 'react';
import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom';
import './reset.css';
import './App.scss';
import { useTheme } from './utils/useTheme';
import { useFontSize } from './utils/useFontSize';
import { useShowAqi } from './utils/useShowAqi';
import { useOfflineStatus } from './utils/useOfflineStatus';
import { useAppSelector } from './app/hooks';
import { useForecastLoader } from './app/useForecastLoader';
import { useNearbyUpdates } from './app/useNearby';
import { NEAR_ME_PATH } from './utils/launch';
import { AVALANCHE_HELP_PATH } from './components/weather/avalanche/AvalancheHelp';
import { MEMBERS_PATH } from './components/weather/account/membersPath';
import { PRIVACY_PATH } from './components/weather/privacy/privacyPath';
import { WELCOME_PATH } from './components/weather/welcome/welcomePath';
import { ErrorState } from './components/ui/ErrorState';
import { RefreshErrorBanner } from './components/weather/forecast_summary/RefreshErrorBanner';
import LoadingSkeleton from './components/ui/LoadingSkeleton';
import BottomNav from './components/weather/common/BottomNav';
import { SettingsDrawer } from './components/weather/settings/SettingsDrawer';
import { OfflineStatusBanner } from './components/weather/forecast_summary/OfflineStatusBanner';
import { RefreshSpinner } from './components/weather/forecast_summary/RefreshSpinner';
import { UpdateToast } from './components/weather/forecast_summary/UpdateToast';
import useLocalStorage from './utils/localstorage';
import { LS_WEATHER_CRITERIA_KEY } from './components/weather/Constants';
import {
  EMPTY_CRITERIA,
  isCriteriaActive,
  type WeatherCriteria,
} from './utils/weatherFilter';
import './components/weather/forecast_summary/SummaryTableLoader.scss';
import { warmUpApiSession } from './api/apiFetch';

export interface OutletContextType {
  showAqi: boolean;
  /** Fetch fresh forecast data (pull-to-refresh, retry buttons) */
  refreshForecast: () => Promise<void>;
  /** Home-grid weather filter (saved in localStorage) */
  criteria: WeatherCriteria;
  setCriteria: (criteria: WeatherCriteria) => void;
  /** The filter sheet; the bottom bar opens it from any page */
  isFilterOpen: boolean;
  setFilterOpen: (open: boolean) => void;
}

export function App() {
  const { theme, setTheme } = useTheme();
  const { fontSize, setFontSize } = useFontSize();
  const { showAqi, setShowAqi } = useShowAqi();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isFilterOpen, setFilterOpen] = useState(false);
  const [criteria, setCriteria] = useLocalStorage(
    LS_WEATHER_CRITERIA_KEY,
    EMPTY_CRITERIA,
  ) as [WeatherCriteria, (c: WeatherCriteria) => void];

  // Global online/offline status
  const isOnline = useOfflineStatus();

  // Only the fields shown here, so a new forecast doesn't re-render the app
  const hasForecast = useAppSelector((s) => !!s.forecast.apiForecast);
  const error = useAppSelector((s) => s.forecast.error);
  const isRefreshing = useAppSelector((s) => !!s.forecast.isRefreshing);
  const isFromCache = useAppSelector((s) => !!s.forecast.isFromCache);
  const cacheTimestamp = useAppSelector((s) => s.forecast.cacheTimestamp);

  // One loader for every route, so deep links have data too
  const { refresh } = useForecastLoader();
  useNearbyUpdates();

  // Near me has its own small forecast, and its own words for being offline
  // or failing: it shows without the big one, and without its banners
  const { pathname } = useLocation();
  const isNearMe = pathname === NEAR_ME_PATH;
  // Pages that need no forecast: Near me, the avalanche explanation, the
  // members list, the privacy page and the landing page (the forecast
  // still loads behind it)
  const standsAlone =
    isNearMe ||
    pathname === AVALANCHE_HELP_PATH ||
    pathname === MEMBERS_PATH ||
    pathname === PRIVACY_PATH ||
    pathname === WELCOME_PATH;

  // Have an API session ready before the first request needs one
  useEffect(() => warmUpApiSession(), []);

  // An old forecast refreshes by itself (useForecastLoader); this banner
  // only says when that failed. A new refresh brings it back if it fails again
  const [isRefreshErrorDismissed, setIsRefreshErrorDismissed] = useState(false);
  useEffect(() => {
    if (isRefreshing) setIsRefreshErrorDismissed(false);
  }, [isRefreshing]);

  const outletContext: OutletContextType = {
    showAqi,
    refreshForecast: refresh,
    criteria,
    setCriteria,
    isFilterOpen,
    setFilterOpen,
  };

  let page;
  if (standsAlone) {
    page = <Outlet context={outletContext} />;
  } else if (hasForecast) {
    page = (
      <>
        {!isRefreshErrorDismissed && (
          <RefreshErrorBanner
            onRetry={refresh}
            onDismiss={() => setIsRefreshErrorDismissed(true)}
          />
        )}
        <Outlet context={outletContext} />
      </>
    );
  } else if (error) {
    page = (
      <ErrorState
        title='Could not load the forecast'
        message={error.message}
        onRetry={refresh}
      />
    );
  } else {
    page = <LoadingSkeleton />;
  }

  return (
    <div className='theme'>
      {/* New pages open at the top; history back returns to where you were */}
      <ScrollRestoration />
      {/* The loading screen says so itself before the first forecast */}
      {!standsAlone && hasForecast && <RefreshSpinner />}
      <UpdateToast />
      <div className='container'>
        {/* Global offline/cached data banner - shows on all pages but Near me */}
        {!standsAlone && (!isOnline || isFromCache) && hasForecast && (
          <OfflineStatusBanner
            isFromCache={isFromCache}
            cacheTimestamp={cacheTimestamp}
            isOnline={isOnline}
          />
        )}

        {page}
      </div>
      <BottomNav
        isFilterActive={isCriteriaActive(criteria)}
        isFilterOpen={isFilterOpen}
        onOpenFilter={() => {
          setIsSettingsOpen(false);
          setFilterOpen(true);
        }}
        isSettingsOpen={isSettingsOpen}
        onToggleSettings={() => {
          setFilterOpen(false);
          setIsSettingsOpen(!isSettingsOpen);
        }}
      />
      <SettingsDrawer
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        theme={theme}
        onThemeChange={setTheme}
        fontSize={fontSize}
        onFontSizeChange={setFontSize}
        showAqi={showAqi}
        onShowAqiChange={setShowAqi}
        cacheTimestamp={cacheTimestamp}
        onRefresh={refresh}
        isRefreshing={isRefreshing}
      />
    </div>
  );
}
