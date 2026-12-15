// Location.tsx
import { useNavigate } from 'react-router-dom';
import './Location.scss';
import type { LocationInterface } from '../../../interfaces/LocationInterface';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import type { AlertProps } from '../../../interfaces/AlertProps';
import { getAlertIconFromAlerts } from '../../../model/alert';
import { dateDifferenceInDays } from '../../../utils/date';
import { toSlug } from '../../../utils/slug';
import DayCell from './DayCell';

interface LocationProps {
  isWeekend: boolean[];
  location: LocationInterface;
  /** Already sliced to the displayed days */
  forecasts: DailyForecastInterface[];
  alertProps: AlertProps;
  showAqi: boolean;
  /** Per-day filter matches; undefined when no filter is active */
  matches?: boolean[];
}

function maxAlertDays(
  alertProps: AlertProps,
  locationAlerts: string[] | undefined,
): number {
  const { alertsById } = alertProps;
  if (
    !alertProps.foundAlerts ||
    alertsById === null ||
    locationAlerts === undefined ||
    locationAlerts.length === 0
  )
    return -1;
  return Math.max(
    ...locationAlerts.map((alertId) => {
      const alert = alertsById[alertId];
      if (alert !== undefined) {
        return dateDifferenceInDays(alert.endsEpoch) || -1;
      }
      return -1;
    }),
  );
}

function Location({
  location,
  isWeekend,
  forecasts,
  alertProps,
  showAqi,
  matches,
}: LocationProps) {
  const navigate = useNavigate();
  const { alertIds } = location;
  const maxDaysWithAlerts = maxAlertDays(alertProps, alertIds);
  const slug = toSlug(location.description);

  return (
    <tr className='weather-cell'>
      <td className='location-name'>
        {alertProps.foundAlerts && alertIds && alertIds.length > 0 && (
          <span className='alert-badges'>
            {alertIds.map((alert) => (
              <a href={`#${alert}`} className='alert-icon' key={alert}>
                {getAlertIconFromAlerts(alertProps, alert)}
              </a>
            ))}
          </span>
        )}
        <button
          type='button'
          className='forecast-button'
          onClick={() => navigate(`/location/${slug}`)}
        >
          {location.description}
        </button>
      </td>
      {forecasts.map((d, index) => (
        <DayCell
          key={d.datetime}
          day={d}
          showAqi={showAqi}
          isWeekend={!!isWeekend[index]}
          hasAlert={index <= maxDaysWithAlerts}
          match={matches ? !!matches[index] : undefined}
          onClick={() => navigate(`/location/${slug}/${d.datetime}`)}
        />
      ))}
    </tr>
  );
}

export default Location;
