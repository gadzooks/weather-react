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
import LoadingSkeleton from './components/ui/LoadingSkeleton';
import NearbyPage from './components/weather/nearby/NearbyPage';
import AvalancheHelp from './components/weather/avalanche/AvalancheHelp';
import { store } from './app/store';
import { openLaunchPage } from './utils/launch';
import { healViewportOnIos } from './utils/viewportHeal';
import * as serviceWorkerRegistration from './utils/serviceWorkerRegistration';

// A first visit goes to the static landing page: leave before drawing
const leaveFor = openLaunchPage();
if (leaveFor) window.location.replace(leaveFor);

// The app opens on the grid or Near me, so only those are in the main
// bundle. Other pages load their code when first opened (the service worker
// has precached it, so offline too); the router keeps the current page on
// screen until it is in.
const page =
  (load: () => Promise<{ default: React.ComponentType }>) => async () => ({
    Component: (await load()).default,
  });

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    // Shown only while a deep link's page code loads
    hydrateFallbackElement: <LoadingSkeleton />,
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
        // Before ':date', which would take any one-part path (so is members)
        path: 'avalanche-danger',
        element: <AvalancheHelp />,
      },
      {
        // Linked from Google's sign-in setup: keep the path (privacyPath.ts)
        path: 'privacy',
        lazy: page(() => import('./components/weather/privacy/PrivacyPage')),
      },
      {
        // Admins: the members list (lazy: few ever open it)
        path: 'members',
        lazy: page(() => import('./components/weather/account/MembersPage')),
      },
      {
        path: ':date',
        lazy: page(
          () => import('./components/weather/forecast_summary/DateDetail'),
        ),
      },
      {
        path: 'location/:locationSlug',
        lazy: page(
          () =>
            import('./components/weather/location_details/LocationDetailWrapper'),
        ),
      },
      {
        path: 'location/:locationSlug/:date',
        lazy: page(
          () => import('./components/weather/hourly_page/HourlyForecastPage'),
        ),
      },
      {
        path: 'cams/:regionSlug',
        lazy: page(
          () => import('./components/weather/webcams/RegionWebcamsPage'),
        ),
      },
    ],
  },
]);

const rootElement = document.getElementById('root');
// iOS home-screen app: keep the bottom bar on the bottom (see viewportHeal)
healViewportOnIos(rootElement);

// Nothing to draw (or fetch) on the way to the landing page
if (!leaveFor) {
  const root = ReactDOM.createRoot(rootElement as Element);
  root.render(
    <React.StrictMode>
      <Provider store={store}>
        <RouterProvider router={router} />
      </Provider>
    </React.StrictMode>,
  );
}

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
