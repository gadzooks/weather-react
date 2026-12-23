// PassConditions.tsx
// WSDOT pass reports, one line each: name, temperature and what it means for
// a driver (utils/passStatus), then the road condition and the report time.
// A tap opens WSDOT's page for the pass ("Details ›" on the right says so).
// Chains required and closed are red (they are alerts too:
// features/forecast/passAlerts), with "except AWD/4WD" after it in plain text
// when WSDOT says so; no restrictions green, closed for winter muted. Shows nothing until reports have loaded (or when
// the API has none).
//
// Temperature: WSDOT's reading; when it has none (often), this hour's
// forecast at the pass (model/passes PASS_FORECAST_LOCATION), marked
// "forecast" so the two aren't confused.

import { useAppSelector } from '../../../app/hooks';
import type { PassCondition } from '../../../interfaces/PassConditionInterface';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import { PASS_FORECAST_LOCATION, passPage } from '../../../model/passes';
import { passShortName, passStatus } from '../../../utils/passStatus';
import { shortTime } from '../../../utils/alertDays';
import { forecastTempNow } from '../../../utils/hourNow';
import './PassConditions.scss';

type ForecastsById = Record<string, DailyForecastInterface[]> | undefined;

interface PassTemp {
  value: number;
  /** From our forecast, not measured by WSDOT */
  isForecast: boolean;
}

/** WSDOT's temperature, else this hour's forecast at the pass, else null */
export function passTemp(
  pass: PassCondition,
  forecasts: ForecastsById,
  now: Date = new Date(),
): PassTemp | null {
  if (pass.temperatureF !== null) {
    return { value: Math.round(pass.temperatureF), isForecast: false };
  }
  const location = PASS_FORECAST_LOCATION[pass.id];
  const value = location ? forecastTempNow(forecasts?.[location], now) : null;
  return value === null ? null : { value, isForecast: true };
}

function PassLine({
  pass,
  forecasts,
}: {
  pass: PassCondition;
  forecasts: ForecastsById;
}) {
  const status = passStatus(pass);
  const seasonal = status.level === 'seasonal';
  const updated = pass.updatedAt ? new Date(pass.updatedAt) : null;
  // Closed for winter: the long closure text and report time add nothing
  const details = seasonal
    ? []
    : [pass.roadCondition.replace(/\.$/, ''), updated && shortTime(updated)];
  const detailText = details.filter(Boolean).join(' · ');
  const temp = seasonal ? null : passTemp(pass, forecasts);

  return (
    <li>
      <a
        className={`pass pass--${status.level}`}
        href={passPage(pass.id)}
        target='_blank'
        rel='noreferrer'
      >
        <span className='pass__body'>
          <span className='pass__main'>
            <span className='pass__name'>{passShortName(pass.name)}</span>
            {temp && (
              <span className='pass__temp'>
                {temp.value}°
                {temp.isForecast && (
                  <>
                    {' '}
                    <span className='pass__temp-source'>forecast</span>
                  </>
                )}
              </span>
            )}
            <span className='pass__status'>
              <span className='pass__label'>{status.label}</span>
              {status.note && (
                <>
                  {/* The space outside: the line may break here */}{' '}
                  <span className='pass__note'>{status.note}</span>
                </>
              )}
            </span>
          </span>
          {detailText && <span className='pass__details'>{detailText}</span>}
        </span>
        <span className='pass__more'>
          Details <span aria-hidden='true'>›</span>
        </span>
      </a>
    </li>
  );
}

interface PassConditionsProps {
  /** WSDOT pass ids, in the order to show them */
  passIds: number[];
}

function PassConditions({ passIds }: PassConditionsProps) {
  const passes = useAppSelector((state) => state.forecast.passes);
  const forecasts = useAppSelector(
    (state) => state.forecast.forecast?.forecasts.byId,
  );
  const shown = passIds
    .map((id) => passes?.find((p) => p.id === id))
    .filter((p): p is PassCondition => !!p);
  if (shown.length === 0) return null;

  return (
    <section className='passes' aria-label='Pass conditions from WSDOT'>
      <ul className='passes__list'>
        {shown.map((pass) => (
          <PassLine key={pass.id} pass={pass} forecasts={forecasts} />
        ))}
      </ul>
    </section>
  );
}

export default PassConditions;
