// App.tsx

import { useEffect, useState } from 'react';
import { Outlet, ScrollRestoration } from 'react-router-dom';
import './reset.css';
import './App.scss';
import { useTheme } from './utils/useTheme';
import { useFontSize } from './utils/useFontSize';
import { useShowAqi } from './utils/useShowAqi';
import { useOfflineStatus } from './utils/useOfflineStatus';
import { useAppSelector } from './app/hooks';
import { useForecastLoader } from './app/useForecastLoader';
import { ErrorState } from './components/ui/ErrorState';
import { StaleDataBanner } from './components/weather/forecast_summary/StaleDataBanner';
import { RefreshErrorBanner } from './components/weather/forecast_summary/RefreshErrorBanner';
import weatherLoading from './images/weather-loading.gif';
import { FloatingActionButton } from './components/weather/fab/FloatingActionButton';
import { SettingsDrawer } from './components/weather/settings/SettingsDrawer';
import { OfflineStatusBanner } from './components/weather/forecast_summary/OfflineStatusBanner';
import { RefreshSpinner } from './components/weather/forecast_summary/RefreshSpinner';
import { UpdateToast } from './components/weather/forecast_summary/UpdateToast';
import { syncAlertBlink } from './utils/syncAlertBlink';
import './components/weather/forecast_summary/SummaryTableLoader.scss';

// Forecast older than this gets the "may be outdated" banner
const STALE_THRESHOLD_MS = 3 * 60 * 60 * 1000;

export interface OutletContextType {
  showAqi: boolean;
  /** Fetch fresh forecast data (pull-to-refresh, retry buttons) */
  refreshForecast: () => Promise<void>;
}

export function App() {
  const { theme, setTheme } = useTheme();
  const { fontSize, setFontSize } = useFontSize();
  const { showAqi, setShowAqi } = useShowAqi();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Global online/offline status
  const isOnline = useOfflineStatus();

  // Access Redux forecast state for cache status
  const appState = useAppSelector((state) => state.forecast);

  // One loader for every route, so deep links have data too
  const { refresh } = useForecastLoader();

  // Alert days flash in step on every page
  useEffect(() => syncAlertBlink(), []);

  const [isStaleDismissed, setIsStaleDismissed] = useState(false);
  const [isRefreshErrorDismissed, setIsRefreshErrorDismissed] = useState(false);
  // A new refresh brings the banners back if it is still stale or fails again
  useEffect(() => {
    if (appState.isRefreshing) {
      setIsStaleDismissed(false);
      setIsRefreshErrorDismissed(false);
    }
  }, [appState.isRefreshing]);

  const isDataStale =
    !!appState.cacheTimestamp &&
    Date.now() - appState.cacheTimestamp > STALE_THRESHOLD_MS;

  const outletContext: OutletContextType = {
    showAqi,
    refreshForecast: refresh,
  };

  let page;
  if (appState.forecast) {
    page = (
      <>
        {!isRefreshErrorDismissed && (
          <RefreshErrorBanner
            onRetry={refresh}
            onDismiss={() => setIsRefreshErrorDismissed(true)}
          />
        )}
        {isDataStale && !isStaleDismissed && (
          <StaleDataBanner
            onRefresh={refresh}
            onDismiss={() => setIsStaleDismissed(true)}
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
      <RefreshSpinner />
      <UpdateToast />
      <div className='container'>
        {/* Global offline/cached data banner - shows on all pages */}
        {(!isOnline || appState.isFromCache) && appState.forecast && (
          <OfflineStatusBanner
            isFromCache={appState.isFromCache || false}
            cacheTimestamp={appState.cacheTimestamp}
            isOnline={isOnline}
          />
        )}

        {page}
      </div>
      <FloatingActionButton
        isOpen={isSettingsOpen}
        onClick={() => setIsSettingsOpen(!isSettingsOpen)}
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
