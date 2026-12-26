// MyLocation.tsx
// "My location" controls on the home grid. The forecast itself is a normal
// row at the top of the grid (region "Near you"); see
// features/forecast/pointForecast.ts.
//
// - MyLocationButton: one compact button beside "Filter by weather" until
//   the user opts in (the browser asks for permission then, not before).
// - MyLocationStatus: one quiet line while finding the position or loading,
//   and when an update fails (the last forecast stays on screen).
// - NearbyHeadline: in the "Near you" heading, what the next hours bring,
//   linking to the Near me page.

import { Link } from 'react-router-dom';
import { useAppSelector } from '../../../app/hooks';
import { usePointActions } from '../../../app/usePointForecast';
import { NEAR_ME_PATH } from '../../../utils/launch';
import { headline } from '../../../utils/nowcast';
import { useNow } from '../../../utils/useNow';
import './MyLocation.scss';

export function MyLocationButton() {
  const enabled = useAppSelector((s) => !!s.forecast.pointEnabled);
  const { enable } = usePointActions();
  if (enabled) return null;
  return (
    <button type='button' className='my-location-add' onClick={enable}>
      <span aria-hidden='true'>📍</span> My location
    </button>
  );
}

/** "12 min ago", "3 h ago", "2 days ago" */
export function ageText(ms: number): string {
  const min = Math.round(ms / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

export function MyLocationStatus() {
  const pointEnabled = useAppSelector((s) => s.forecast.pointEnabled);
  const pointStatus = useAppSelector((s) => s.forecast.pointStatus);
  const pointError = useAppSelector((s) => s.forecast.pointError);
  const point = useAppSelector((s) => s.forecast.point);
  const { update, disable } = usePointActions();
  if (!pointEnabled || !pointStatus || pointStatus === 'idle') return null;

  if (pointStatus === 'locating' || pointStatus === 'loading') {
    return (
      <p className='my-location-status' role='status'>
        <span aria-hidden='true'>📍</span>{' '}
        {pointStatus === 'locating'
          ? 'Finding where you are…'
          : 'Getting the forecast here…'}
      </p>
    );
  }

  return (
    <div className='my-location-status my-location-status--error' role='alert'>
      <span className='my-location-status__text'>
        <span aria-hidden='true'>📍</span> {pointError}.{' '}
        {point
          ? `Showing the forecast from ${ageText(Date.now() - point.fetchedAt)}.`
          : 'No forecast here yet.'}
      </span>
      <button type='button' onClick={update}>
        Retry
      </button>
      {!point && (
        <button type='button' onClick={disable}>
          Remove
        </button>
      )}
    </div>
  );
}

export function NearbyHeadline() {
  const forecast = useAppSelector((s) => s.nearby.forecast);
  const now = useNow();
  const words = forecast && headline(forecast, now);
  return (
    <Link to={NEAR_ME_PATH} className='nearby-headline-link'>
      {words ? words.title : 'Next hours'} <span aria-hidden='true'>›</span>
    </Link>
  );
}

/** Settings toggle: Near me, and "My location" at the top of the grid */
export function MyLocationSetting() {
  const enabled = useAppSelector((s) => !!s.forecast.pointEnabled);
  const { enable, disable } = usePointActions();
  return (
    <label
      className='setting-label checkbox-label'
      htmlFor='my-location-checkbox'
    >
      <input
        id='my-location-checkbox'
        type='checkbox'
        checked={enabled}
        onChange={(e) => (e.target.checked ? enable() : disable())}
        className='aqi-checkbox'
      />
      <span className='my-location-setting__text'>
        Share location for local forecast
        <span className='my-location-setting__note'>
          Sends your position, to about 100 yards, to Open-Meteo and the
          National Weather Service.
        </span>
      </span>
    </label>
  );
}
