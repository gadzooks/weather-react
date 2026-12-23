// NearbyPage.tsx
// "Near me" (/near-me): the next hours where the user is, for someone
// outdoors on a weak signal. The forecast itself is drawn by ForecastDetail,
// which today's page of each place shares; the data comes from app/useNearby.
// It doesn't need the main forecast: App renders it without.

import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { updateNearby } from '../../../app/useNearby';
import { usePointActions } from '../../../app/usePointForecast';
import {
  LS_POINT_ENABLED_KEY,
  loadFlag,
} from '../../../features/forecast/pointForecast';
import type { AlertsById } from '../../../interfaces/ForecastResponseInterface';
import { shortTime } from '../../../utils/alertDays';
import { elevationText, isStale } from '../../../utils/nowcast';
import { nearPlaceText } from '../../../api/nwsPlace';
import { useNow } from '../../../utils/useNow';
import { useOfflineStatus } from '../../../utils/useOfflineStatus';
import { PullToRefresh } from '../../ui/PullToRefresh';
import RefreshButton from '../../ui/RefreshButton';
import AlertDetail from '../alerts/AlertDetail';
import ForecastDetail from './ForecastDetail';
import { usePageTitle } from '../../../utils/usePageTitle';
import './NearbyPage.scss';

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

function NearbyPage() {
  const dispatch = useAppDispatch();
  // The saved setting too: the store learns of it just after the first render
  const enabled =
    useAppSelector((s) => !!s.forecast.pointEnabled) ||
    loadFlag(LS_POINT_ENABLED_KEY);
  const { forecast, status, error } = useAppSelector((s) => s.nearby);
  const isOnline = useOfflineStatus();
  const now = useNow();
  // Straight from the weather service if it answered, else the ones that
  // came with the grid's "Near you" row
  const pointAlerts = useAppSelector((s) => s.forecast.point?.alerts);

  usePageTitle(['Near me']);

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
        <RefreshButton
          className='nearby-message__main'
          label='Try again'
          isBusy={isUpdating}
          onClick={refresh}
        />
      </div>
    );
  }

  const alerts = forecast.alerts ?? pointAlerts ?? [];
  const alertsById = Object.fromEntries(
    alerts.map((a) => [a.id, a]),
  ) as AlertsById;
  const at = isStale(forecast, now)
    ? ` at ${shortTime(new Date(forecast.fetchedAt))}`
    : '';

  return (
    <div className='nearby'>
      <PullToRefresh onRefresh={refresh}>
        <ForecastDetail
          forecast={forecast}
          now={now}
          where={`${forecast.place ? nearPlaceText(forecast.place) : 'Near you'}${at}, ${elevationText(forecast)}`}
          error={error}
          isUpdating={isUpdating}
          onRefresh={refresh}
          alerts={
            <AlertDetail
              alertsById={alertsById}
              allAlertIds={alerts.map((a) => a.id)}
              now={now}
              groupAbove={2}
            />
          }
        />
      </PullToRefresh>
    </div>
  );
}

export default NearbyPage;
