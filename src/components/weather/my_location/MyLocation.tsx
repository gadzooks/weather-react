// MyLocation.tsx
// "My location" controls on the home grid. The forecast itself is a normal
// row at the top of the grid (region "Near you"); see
// features/forecast/pointForecast.ts.
//
// - MyLocationButton: one compact button beside "Filter by weather" until
//   the user opts in (the browser asks for permission then, not before).
// - MyLocationStatus: one quiet line while finding the position or loading,
//   and when an update fails (the last forecast stays on screen).

import { useAppSelector } from '../../../app/hooks';
import { usePointActions } from '../../../app/usePointForecast';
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
  const { pointEnabled, pointStatus, pointError, point } = useAppSelector(
    (s) => s.forecast,
  );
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

/** Settings toggle: show "My location" at the top of the grid */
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
      <span>Show my location at the top (uses your approximate position)</span>
    </label>
  );
}
