// index.tsx

import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/design-system.scss';
import './styles/conditions.scss';
import './styles/alerts.scss';
import './index.css';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { Provider } from 'react-redux';
import { App } from './App';
import SummaryTableLoader from './components/weather/forecast_summary/SummaryTableLoader';
import DateDetail from './components/weather/forecast_summary/DateDetail';
import LocationDetailWrapper from './components/weather/location_details/LocationDetailWrapper';
import HourlyForecastPage from './components/weather/hourly_page/HourlyForecastPage';
import RegionWebcamsPage from './components/weather/webcams/RegionWebcamsPage';
import NearbyPage from './components/weather/nearby/NearbyPage';
import AvalancheHelp from './components/weather/avalanche/AvalancheHelp';
import { store } from './app/store';
import { openOnNearMe } from './utils/launch';
import { healViewportOnIos } from './utils/viewportHeal';
import * as serviceWorkerRegistration from './utils/serviceWorkerRegistration';

openOnNearMe();

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      {
        index: true,
        element: <SummaryTableLoader />,
      },
      {
        path: 'near-me',
        element: <NearbyPage />,
      },
      {
        // Before ':date', which would take any one-part path
        path: 'avalanche-danger',
        element: <AvalancheHelp />,
      },
      {
        path: ':date',
        element: <DateDetail />,
      },
      {
        path: 'location/:locationSlug',
        element: <LocationDetailWrapper />,
      },
      {
        path: 'location/:locationSlug/:date',
        element: <HourlyForecastPage />,
      },
      {
        path: 'cams/:regionSlug',
        element: <RegionWebcamsPage />,
      },
    ],
  },
]);

const rootElement = document.getElementById('root');
// iOS home-screen app: keep the bottom bar on the bottom (see viewportHeal)
healViewportOnIos(rootElement);

const root = ReactDOM.createRoot(rootElement as Element);
root.render(
  <React.StrictMode>
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>
  </React.StrictMode>,
);

// Register service worker for offline support
serviceWorkerRegistration.register({
  onSuccess: () => {
    console.log(
      '[App] Service Worker registered successfully - app is ready for offline use',
    );
  },
  onUpdate: () => {
    console.log('[App] New version available - please refresh to update');
  },
});
