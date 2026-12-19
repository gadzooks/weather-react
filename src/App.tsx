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
import { ErrorState } from './components/ui/ErrorState';
import { RefreshErrorBanner } from './components/weather/forecast_summary/RefreshErrorBanner';
import weatherLoading from './images/weather-loading.gif';
import BottomNav from './components/weather/common/BottomNav';
import { SettingsDrawer } from './components/weather/settings/SettingsDrawer';
import { OfflineStatusBanner } from './components/weather/forecast_summary/OfflineStatusBanner';
import { RefreshSpinner } from './components/weather/forecast_summary/RefreshSpinner';
import { UpdateToast } from './components/weather/forecast_summary/UpdateToast';
import { syncAlertBlink } from './utils/syncAlertBlink';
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

  // Access Redux forecast state for cache status
  const appState = useAppSelector((state) => state.forecast);

  // One loader for every route, so deep links have data too
  const { refresh } = useForecastLoader();
  useNearbyUpdates();

  // Near me has its own small forecast, and its own words for being offline
  // or failing: it shows without the big one, and without its banners
  const isNearMe = useLocation().pathname === NEAR_ME_PATH;

  // Alert days flash in step on every page
  useEffect(() => syncAlertBlink(), []);

  // Have an API session ready before the first request needs one
  useEffect(() => warmUpApiSession(), []);

  // An old forecast refreshes by itself (useForecastLoader); this banner
  // only says when that failed. A new refresh brings it back if it fails again
  const [isRefreshErrorDismissed, setIsRefreshErrorDismissed] = useState(false);
  useEffect(() => {
    if (appState.isRefreshing) setIsRefreshErrorDismissed(false);
  }, [appState.isRefreshing]);

  const outletContext: OutletContextType = {
    showAqi,
    refreshForecast: refresh,
    criteria,
    setCriteria,
    isFilterOpen,
    setFilterOpen,
  };

  let page;
  if (isNearMe) {
    page = <Outlet context={outletContext} />;
  } else if (appState.forecast) {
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
  } else if (appState.error) {
    page = (
      <ErrorState
        title='Could not load the forecast'
        message={appState.error.message}
        onRetry={refresh}
      />
    );
  } else {
    page = (
      <div className='loading'>
        <h2>Weather loading...</h2>
        <img src={weatherLoading} alt='' />
      </div>
    );
  }

  return (
    <div className='theme font-loader'>
      {/* New pages open at the top; history back returns to where you were */}
      <ScrollRestoration />
      {!isNearMe && <RefreshSpinner />}
      <UpdateToast />
      <div className='container'>
        {/* Global offline/cached data banner - shows on all pages but Near me */}
        {!isNearMe &&
          (!isOnline || appState.isFromCache) &&
          appState.forecast && (
            <OfflineStatusBanner
              isFromCache={appState.isFromCache || false}
              cacheTimestamp={appState.cacheTimestamp}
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
        cacheTimestamp={appState.cacheTimestamp}
        onRefresh={refresh}
        isRefreshing={appState.isRefreshing || false}
      />
    </div>
  );
}

export default {
  title: 'Controls/Nav/Sidebar',
};
