// Location.tsx
import { useNavigate } from 'react-router-dom';
import './Location.scss';
import type { LocationInterface } from '../../../interfaces/LocationInterface';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import type { AlertProps } from '../../../interfaces/AlertProps';
import { getAlertIconFromAlerts } from '../../../model/alert';
import { alertDayFlags } from '../../../utils/alertDays';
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
  const alertDays = alertDayFlags(
    alertIds,
    alertProps.alertsById,
    forecasts.map((d) => d.datetime),
  );
  const slug = toSlug(location.description);
  // The day page's Home button returns here with history back
  const fromHome = { state: { from: 'home' } };

  return (
    <tr className='weather-cell'>
      {alertProps.foundAlerts && (
        <td className='alerts-cell'>
          {alertIds?.map((alert) => (
            <a href={`#${alert}`} className='alert-icon' key={alert}>
              {getAlertIconFromAlerts(alertProps, alert)}
            </a>
          ))}
        </td>
      )}
      <td className='location-name'>
        <button
          type='button'
          className='forecast-button'
          onClick={() => navigate(`/location/${slug}`, fromHome)}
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
          hasAlert={alertDays[index]}
          match={matches ? !!matches[index] : undefined}
          onClick={() => navigate(`/location/${slug}/${d.datetime}`, fromHome)}
        />
      ))}
    </tr>
  );
}

export default Location;
