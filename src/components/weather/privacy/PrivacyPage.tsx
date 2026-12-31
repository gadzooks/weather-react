// PrivacyPage.tsx
// /privacy: what the app keeps and sends, in plain words. Google's sign-in
// setup (the OAuth consent screen) links here, so the path must not change.
// Static: works offline and needs no forecast (App renders it alone, like
// the avalanche help page). Keep it true: when the app starts keeping or
// sending something new (a field in the session, a new service called with
// the user's location), change this page in the same commit.

import Breadcrumbs, { placesCrumb } from '../common/Breadcrumbs';
import { useGoHome } from '../../../utils/useDayNavigation';
import { usePageTitle } from '../../../utils/usePageTitle';
import './PrivacyPage.scss';

const UPDATED = 'December 31, 2026';
const ISSUES_URL = 'https://github.com/gadzooks/weather-react/issues';

export function PrivacyPage() {
  usePageTitle(['Privacy']);
  const goHome = useGoHome();
  return (
    <article className='privacy'>
      <Breadcrumbs compact items={[placesCrumb(goHome)]} />
      <h1>Privacy</h1>
      <p className='privacy__lead'>
        This app shows weather forecasts. It has no ads, no analytics and no
        tracking, and nothing about you is sold or shared for marketing.
      </p>

      <h2>On your device</h2>
      <p>
        Your settings (theme, text size, filter), whether you have seen the
        welcome page, the last forecasts, so the app works offline, and, if you
        sign in, your sign-in session are kept in your browser’s storage.
        Clearing this site’s data in your browser removes them.
      </p>

      <h2>Your location</h2>
      <p>
        Only if you turn on My location. Your position is rounded, to about 1 km
        for the grid and about 100 m for Near me, and sent to get the forecast
        there: to our forecast service, which asks Visual Crossing for it; to
        Open-Meteo; and to the US National Weather Service, for alerts and the
        nearest town. Our service keeps the forecast for a rounded spot for a
        short while so others nearby get it faster, but does not record who
        asked. The last forecast is kept on your device; turning My location off
        deletes it.
      </p>

      <h2>Signing in with Google</h2>
      <p>
        Signing in is optional; the forecasts don’t need it. Google tells us
        your email address, name and profile picture. Name and picture stay on
        your device. We keep:
      </p>
      <ul>
        <li>
          Your email address with a sign-in record, so you stay signed in. It is
          deleted when you sign out, or 90 days after you last used the app.
        </li>
        <li>
          If an admin gives you access to more of the app, your email address,
          when it was added and by whom, until it is removed.
        </li>
      </ul>
      <p>
        We use your email address only to sign you in and decide what you can
        see. We never send you email and never share it.
      </p>

      <h2>Services that see your requests</h2>
      <ul>
        <li>
          Render hosts this site, and Cloudflare runs our forecast service and
          checks that requests come from a person, not a bot. Like any web host,
          they see your IP address and browser.
        </li>
        <li>Google, when you sign in.</li>
        <li>
          Open-Meteo and the National Weather Service, for forecasts and alerts.
        </li>
        <li>
          The Northwest Avalanche Center (avalanche.org), for avalanche
          forecasts. No location is sent: the app works out your zone itself.
        </li>
        <li>
          WSDOT and the National Park Service, whose webcam pictures load
          straight from their sites.
        </li>
      </ul>
      <p>Each has its own privacy policy.</p>

      <h2>Questions</h2>
      <p>
        The app’s code is public. Ask, or ask us to delete something, on{' '}
        <a href={ISSUES_URL} target='_blank' rel='noreferrer'>
          GitHub
        </a>
        .
      </p>
      <p className='privacy__muted'>Last updated {UPDATED}.</p>
    </article>
  );
}

export default PrivacyPage;
