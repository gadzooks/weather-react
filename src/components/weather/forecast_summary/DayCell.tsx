// DayCell.tsx
// One location × day cell in the summary grid: icon, high temp, and precip
// only when it is worth reading. Lows are on the day page (and in the filter).

import './DayCell.scss';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import WeatherIcon from '../main_page/WeatherIcon';
import { SNOW_AMOUNT } from '../../../utils/dayCondition';

/** Show the precip chance only when it is worth reading */
export const PRECIP_CHANCE_SHOWN = 30;

interface DayCellProps {
  day: DailyForecastInterface;
  showAqi: boolean;
  isWeekend: boolean;
  hasAlert: boolean;
  /** undefined = no filter active */
  match?: boolean;
  onClick: () => void;
}

function precipText(day: DailyForecastInterface) {
  const snow = day.snow || 0;
  if (snow >= SNOW_AMOUNT) {
    return (
      <span className='day-cell__precip day-cell__precip--snow'>
        {Math.round(snow)}&quot;
        <i className='wi wi-snowflake-cold' aria-label='snow' />
      </span>
    );
  }
  const chance = Math.round(day.precipprob || 0);
  if (chance >= PRECIP_CHANCE_SHOWN) {
    return <span className='day-cell__precip'>{chance}%</span>;
  }
  // Keep rows aligned even when there is nothing to show
  return (
    <span className='day-cell__precip day-cell__precip--none'>&nbsp;</span>
  );
}

function DayCell({
  day,
  showAqi,
  isWeekend,
  hasAlert,
  match,
  onClick,
}: DayCellProps) {
  const classes = [
    'weather-cell',
    'center',
    'day-cell',
    isWeekend ? 'weekend' : '',
    hasAlert ? 'alert-for-this-day' : '',
    match === true ? 'match' : '',
    match === false ? 'no-match' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <td className={classes} onClick={onClick}>
      <div className='day-cell__inner'>
        <WeatherIcon {...day} showAqi={showAqi} />
        <span
          className='day-cell__high'
          title={`High ${Math.round(day.tempmax)}° / low ${Math.round(day.tempmin)}°`}
        >
          {Math.round(day.tempmax)}°
        </span>
        {precipText(day)}
      </div>
    </td>
  );
}

export default DayCell;
