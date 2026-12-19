// NearbyPage.tsx
// "Near me" (/near-me): the next hours where the user is, for someone
// outdoors on a weak signal. One sentence first (is it about to rain, when
// does it stop), then the 24-hour strip, now, tonight, and 48 hours by the
// hour. The data comes from app/useNearby, the words from utils/nowcast.
// It doesn't need the main forecast: App renders it without.

import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { updateNearby } from '../../../app/useNearby';
import { usePointActions } from '../../../app/usePointForecast';
import {
  LS_POINT_ENABLED_KEY,
  loadFlag,
} from '../../../features/forecast/pointForecast';
import type { NearbyForecast } from '../../../features/nearby/nearbyForecast';
import type { AlertsById } from '../../../interfaces/ForecastResponseInterface';
import classify from '../../../utils/dayCondition';
import { shortTime } from '../../../utils/alertDays';
import {
  type TimelineStep,
  headline,
  isStale,
  stepCondition,
  timeline,
  tonight,
  wetSpells,
} from '../../../utils/nowcast';
import { useNow } from '../../../utils/useNow';
import { useOfflineStatus } from '../../../utils/useOfflineStatus';
import { PullToRefresh } from '../../ui/PullToRefresh';
import AlertDetail from '../alerts/AlertDetail';
import { ageText } from '../my_location/MyLocation';
import HourTable from './HourTable';
import PrecipStrip from './PrecipStrip';
import './NearbyPage.scss';

const HOUR = 60 * 60 * 1000;
/** Feels-like only when it differs enough to dress for */
const FEELS_LIKE_SHOWN = 4;

function OptIn() {
  const navigate = useNavigate();
  const { enable } = usePointActions();
  return (
    <div className='nearby-message'>
      <h1>The forecast where you are</h1>
      <p>
        See when rain or snow starts and stops, what tonight looks like, and the
        next 48 hours by the hour.
      </p>
      <p>
        Your position, to about 100 yards, goes to the weather services that
        make the forecast. We don’t store it on a server.
      </p>
      <button type='button' className='nearby-message__main' onClick={enable}>
        Use my location
      </button>
      <button
        type='button'
        className='nearby-message__other'
        onClick={() => navigate('/')}
      >
        See all places
      </button>
    </div>
  );
}

function Now({
  forecast,
  step,
  now,
}: {
  forecast: NearbyForecast;
  step: TimelineStep;
  now: number;
}) {
  const hour = forecast.hours.find(
    (h) => h.start <= now && h.start + HOUR > now,
  );
  const detail = forecast.steps.find((s) => s.start === step.start);
  if (!hour || !detail) return null;
  const { iconClass, shortLabel } = classify(
    stepCondition(forecast, step, hour),
  );
  const temp = Math.round(detail.temp);
  const feels = Math.round(detail.feelsLike);
  return (
    <section className='nearby-now' aria-label='Now'>
      <i className={iconClass} aria-hidden='true' />
      <strong>{temp}°</strong>
      <div>
        <p>
          {shortLabel}
          {Math.abs(feels - temp) >= FEELS_LIKE_SHOWN &&
            `, feels like ${feels}°`}
        </p>
        <p>
          Wind {Math.round(detail.wind)} mph, gusts {Math.round(detail.gust)}
        </p>
      </div>
    </section>
  );
}

function Tonight({ forecast, now }: { forecast: NearbyForecast; now: number }) {
  const night = tonight(forecast, now);
  if (!night) return null;
  return (
    <section className='nearby-tonight'>
      <h2>Tonight</h2>
      <dl>
        {night.facts.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function NearbyForecastView({
  forecast,
  now,
  isOnline,
  error,
  isUpdating,
  onRefresh,
}: {
  forecast: NearbyForecast;
  now: number;
  isOnline: boolean;
  error: string | null;
  isUpdating: boolean;
  onRefresh: () => void;
}) {
  // Straight from the weather service if it answered, else the ones that
  // came with the grid's "Near you" row
  const pointAlerts = useAppSelector((s) => s.forecast.point?.alerts);
  const alerts = forecast.alerts ?? pointAlerts ?? [];
  const alertsById = Object.fromEntries(
    alerts.map((a) => [a.id, a]),
  ) as AlertsById;

  const steps = timeline(forecast, now);
  const spells = wetSpells(steps);
  const words = headline(forecast, now);
  const old = isStale(forecast, now);
  const failed = !isOnline || !!error;
  const problem = isOnline ? error : 'No connection';
  const age = ageText(now - forecast.fetchedAt);

  let refreshLabel = failed ? 'Try again' : 'Refresh';
  if (isUpdating) refreshLabel = 'Updating…';

  return (
    <>
      {failed && problem && !isUpdating && (
        <p className='nearby-problem' role='status'>
          {problem}. Showing the last forecast.
        </p>
      )}
      <header className='nearby-top'>
        <div>
          <p className='nearby-top__where'>
            Near you
            {old && ` at ${shortTime(new Date(forecast.fetchedAt))}`},{' '}
            {forecast.elevationFt.toLocaleString('en-US')} ft
          </p>
          <p className={`nearby-top__age${old ? ' is-old' : ''}`}>
            {old ? 'Forecast from' : 'Updated'} {age}
          </p>
        </div>
        <button
          type='button'
          className='nearby-refresh'
          onClick={onRefresh}
          disabled={isUpdating}
        >
          {refreshLabel}
        </button>
      </header>
      <div className='nearby-headline'>
        <h1>{words ? words.title : 'This forecast is too old to use'}</h1>
        {words?.detail && <p>{words.detail}</p>}
        {!words && <p>Refresh when you have a signal.</p>}
      </div>
      <AlertDetail
        alertsById={alertsById}
        allAlertIds={alerts.map((a) => a.id)}
        now={now}
        groupAbove={2}
      />
      {spells.length > 0 && (
        <PrecipStrip
          forecast={forecast}
          steps={steps}
          spells={spells}
          now={now}
        />
      )}
      {!old && steps.length > 0 && (
        <Now forecast={forecast} step={steps[0]} now={now} />
      )}
      {words && <Tonight forecast={forecast} now={now} />}
      {words && <HourTable forecast={forecast} steps={steps} now={now} />}
      <p className='nearby-credit'>
        Weather data by{' '}
        <a href='https://open-meteo.com/' target='_blank' rel='noreferrer'>
          Open-Meteo.com
        </a>
        . Alerts by the National Weather Service.
      </p>
    </>
  );
}

function NearbyPage() {
  const dispatch = useAppDispatch();
  // The saved setting too: the store learns of it just after the first render
  const enabled =
    useAppSelector((s) => !!s.forecast.pointEnabled) ||
    loadFlag(LS_POINT_ENABLED_KEY);
  const { forecast, status, error } = useAppSelector((s) => s.nearby);
  const isOnline = useOfflineStatus();
  const now = useNow();

  if (!enabled) return <OptIn />;

  const refresh = () => updateNearby(dispatch, { precise: true });
  const isUpdating = status === 'locating' || status === 'loading';

  if (!forecast) {
    if (!error && isOnline) {
      return (
        <div className='nearby-message' role='status'>
          <h1>
            {status === 'loading'
              ? 'Getting the forecast here…'
              : 'Finding where you are…'}
          </h1>
        </div>
      );
    }
    return (
      <div className='nearby-message' role='alert'>
        <h1>No forecast here yet</h1>
        <p>{isOnline ? error : 'No connection'}.</p>
        <button
          type='button'
          className='nearby-message__main'
          onClick={refresh}
          disabled={isUpdating}
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className='nearby'>
      <PullToRefresh onRefresh={refresh}>
        <NearbyForecastView
          forecast={forecast}
          // The clock ticks every 30 s; a forecast can be newer than that
          now={Math.max(now, forecast.fetchedAt)}
          isOnline={isOnline}
          error={error}
          isUpdating={isUpdating}
          onRefresh={refresh}
        />
      </PullToRefresh>
    </div>
  );
}

export default NearbyPage;
