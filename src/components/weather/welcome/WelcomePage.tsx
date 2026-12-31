// WelcomePage.tsx
// /welcome: the landing page. Opens by itself once, for someone who has
// never been here (utils/launch.ts); Settings → About links it after that.
// Needs no forecast (App renders it alone, like /privacy), so it shows at
// once while the forecast loads behind it.
//
// Shows only what everyone gets: nothing members-only (trip reports,
// avalanche danger). Keep it in step with the app: after a major UI change,
// update the words here and run `yarn landing:shots` for new screenshots
// (docs/LANDING-PAGE.md).

import { Link } from 'react-router-dom';
import { usePageTitle } from '../../../utils/usePageTitle';
import { NEAR_ME_PATH } from '../../../utils/launch';
import { PRIVACY_PATH } from '../privacy/privacyPath';
import gridShot from './shots/grid.webp';
import todayShot from './shots/today.webp';
import camsShot from './shots/cams.webp';
import alertsShot from './shots/alerts.webp';
import './WelcomePage.scss';

// Screenshot size in CSS pixels (taken at 2×; scripts/landingScreenshots.mjs)
const SHOT_WIDTH = 440;
const SHOT_HEIGHT = 956;

interface Feature {
  id: string;
  title: string;
  text: string;
  points: string[];
  shot: string;
  alt: string;
}

const FEATURES: Feature[] = [
  {
    id: 'grid',
    title: 'The whole week at a glance',
    text: 'Every place and every day in one grid. Each square gives one answer: the sky, the high, and rain or snow when it matters.',
    points: [
      'Weekends stand out, so Saturday is easy to plan on Monday',
      'Filter for the days you want: dry, warm, or both',
      'Tap any square for that day, hour by hour',
    ],
    shot: gridShot,
    alt: 'The forecast grid: places grouped by region down the side, days across the top, each square with a weather icon, the high and the chance of rain.',
  },
  {
    id: 'today',
    title: 'The next 24 hours, in detail',
    text: 'For where you are, or any place on the list: when rain starts and stops, in plain words.',
    points: [
      'Rain and snow in 15-minute steps for the next 24 hours',
      'Hour by hour for two days, with sunrise and sunset',
      'Tonight’s low, strongest gust and freezing level',
    ],
    shot: todayShot,
    alt: 'Today at North Bend: a headline saying when rain starts, a 24-hour rain chart in 15-minute steps, the weather now and tonight’s low, gusts and freezing level.',
  },
  {
    id: 'cams',
    title: 'Live webcams and pass reports',
    text: 'See the road before you leave. Cameras from WSDOT and the National Park Service refresh every five minutes.',
    points: [
      'Snoqualmie and Stevens passes, west to east, in one swipe',
      'Chain and closure reports for every mountain pass',
      'When passes closed for winter usually reopen',
    ],
    shot: camsShot,
    alt: 'Webcams for the Central Cascades: live WSDOT cameras at Stevens Pass on US 2, with arrows to step west and east, and at the Snoqualmie Pass summit on I-90.',
  },
  {
    id: 'alerts',
    title: 'Weather alerts you won’t miss',
    text: 'National Weather Service warnings, watches and advisories, marked on the days and places they cover.',
    points: [
      'What, where and when, in plain sentences',
      'Pass closures and chain requirements too',
      'Gone the moment they end',
    ],
    shot: alertsShot,
    alt: 'A Winter Storm Warning at Stevens West, open, with what to expect, where and until when, above the 10-day chart.',
  },
];

const MORE = [
  {
    title: 'A hiking score for every day',
    text: 'Each day rated 0 to 100 for being outside, with the reasons one tap away.',
  },
  {
    title: 'Works offline',
    text: 'The last forecast stays on your phone for when the signal drops at the trailhead.',
  },
  {
    title: 'On your Home Screen',
    text: 'Install it like an app: in Safari, tap Share, then Add to Home Screen.',
  },
  {
    title: 'Your location, only if you ask',
    text: 'Turn on My location for a row where you are. It is rounded, and never required.',
  },
  {
    title: 'Easy to read outdoors',
    text: 'Large text and strong contrast for bright sun, in dark or light.',
  },
  {
    title: 'Free, no ads, no tracking',
    text: 'Nothing to sign up for. Your settings stay on your device.',
  },
];

function Shot({
  src,
  alt,
  eager,
}: {
  src: string;
  alt: string;
  eager?: boolean;
}) {
  return (
    <img
      className='welcome-shot'
      src={src}
      alt={alt}
      width={SHOT_WIDTH}
      height={SHOT_HEIGHT}
      loading={eager ? 'eager' : 'lazy'}
      decoding='async'
    />
  );
}

/** Both start buttons. replace: back from the grid leaves the app instead of
 * coming back here */
function Start() {
  return (
    <div className='welcome-actions'>
      <Link to='/' replace className='welcome-button welcome-button--primary'>
        See the forecast
      </Link>
      <Link
        to={NEAR_ME_PATH}
        replace
        className='welcome-button welcome-button--secondary'
      >
        Forecast where I am
      </Link>
    </div>
  );
}

export function WelcomePage() {
  usePageTitle(['Welcome']);
  return (
    <main className='welcome'>
      <section className='welcome-hero' aria-labelledby='welcome-title'>
        <p className='welcome-eyebrow'>Weekend Wanderings Weather</p>
        <h1 id='welcome-title'>Where and when to go outside this week</h1>
        <p className='welcome-lead'>
          Forecasts for trailheads, mountain passes and towns across Washington,
          side by side on one screen. Made for your phone.
        </p>
        <Start />
      </section>

      {FEATURES.map((f, i) => (
        <section
          key={f.id}
          className={`welcome-feature${i % 2 ? ' welcome-feature--flip' : ''}`}
          aria-labelledby={`welcome-${f.id}`}
        >
          <div className='welcome-feature__text'>
            <h2 id={`welcome-${f.id}`}>{f.title}</h2>
            <p>{f.text}</p>
            <ul className='welcome-points'>
              {f.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
          <div className='welcome-feature__shot'>
            {/* The first is on screen at once: don't wait to load it */}
            <Shot src={f.shot} alt={f.alt} eager={i === 0} />
          </div>
        </section>
      ))}

      <section className='welcome-more' aria-labelledby='welcome-more'>
        <h2 id='welcome-more'>And the little things</h2>
        <ul className='welcome-more__list'>
          {MORE.map((m) => (
            <li key={m.title}>
              <h3>{m.title}</h3>
              <p>{m.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className='welcome-end' aria-labelledby='welcome-end'>
        <h2 id='welcome-end'>Pick your weekend</h2>
        <Start />
      </section>

      <footer className='welcome-footer'>
        <p>
          Forecasts from Visual Crossing and Open-Meteo. Alerts from the
          National Weather Service. Pass reports and cameras from WSDOT and the
          National Park Service.
        </p>
        <p>
          For information only: check official sources before you head out.{' '}
          <Link to={PRIVACY_PATH}>Privacy</Link>
        </p>
      </footer>
    </main>
  );
}

export default WelcomePage;
