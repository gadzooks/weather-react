// Location.tsx
import { useNavigate } from 'react-router-dom';
import './Location.scss';
import type { LocationInterface } from '../../../interfaces/LocationInterface';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import type { AlertProps } from '../../../interfaces/AlertProps';
import { useFromHomeState } from '../../../utils/useDayNavigation';
import { alertDayFlags } from '../../../utils/alertDays';
import { toSlug } from '../../../utils/slug';
import { useAppSelector } from '../../../app/hooks';
import { nearPlaceShort } from '../../../api/nwsPlace';
import { POINT_LOCATION } from '../../../features/forecast/pointForecast';
import DayCell from './DayCell';
import { AlertMark } from '../alerts/AlertLetter';
import { placeAlertsId } from '../alerts/GridAlerts';
import type { AlertInterface } from '../../../interfaces/AlertInterface';

/** "My location" names the nearest town once it is known ("Near North Bend") */
function PointName({ fallback }: { fallback: string }) {
  const place = useAppSelector((s) => s.nearby.forecast?.place);
  return <>{place ? nearPlaceShort(place) : fallback}</>;
}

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
  const fromHome = useFromHomeState();
  const { alertIds } = location;
  const now = alertProps.now ?? Date.now();
  // Only alerts still in effect flash; ended ones keep a muted letter
  const alertDays = alertDayFlags(
    alertIds,
    alertProps.alertsById,
    forecasts.map((d) => d.datetime),
    now,
  );
  const slug = toSlug(location.description);

  return (
    <tr className='weather-cell'>
      {alertProps.foundAlerts && (
        <td className='alerts-cell'>
          <AlertMark
            alerts={(alertIds || [])
              .map((id) => alertProps.alertsById?.[id])
              .filter((a): a is AlertInterface => !!a)}
            now={now}
            target={placeAlertsId(location.name)}
          />
        </td>
      )}
      <td className='location-name'>
        <button
          type='button'
          className='forecast-button'
          onClick={() => navigate(`/location/${slug}`, fromHome)}
        >
          {location.name === POINT_LOCATION ? (
            <PointName fallback={location.description} />
          ) : (
            location.description
          )}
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
