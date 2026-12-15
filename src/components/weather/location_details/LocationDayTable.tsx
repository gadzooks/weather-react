// LocationDayTable.tsx
// One row per day for a location: day, weather (with cloud cover), high/low,
// rain, hiking score and moon. Built to be read at arm's length on a phone: full width,
// body text at 1rem or more, two-line cells instead of cramped columns.

import { format } from 'fecha';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import WeatherIcon from '../main_page/WeatherIcon';
import classify from '../../../utils/dayCondition';
import { moonPhaseIcon } from '../../../utils/icon';
import {
  FAIR_SCORE,
  hikeScoreTooltip,
  type HikeScoreResult,
} from '../../../utils/hikeScore';
import '../common/DayTable.scss';

/** Chance of rain worth drawing the eye to, as on the home grid */
const RAIN_HIGHLIGHT = 30;

interface LocationDayTableProps {
  forecast: DailyForecastInterface[];
  parsedDates: (Date | null)[];
  weekends: boolean[];
  alertDays: boolean[];
  scores: HikeScoreResult[];
  showAqi: boolean;
  onDayClick?: (date: string) => void;
}

function LocationDayTable({
  forecast,
  parsedDates,
  weekends,
  alertDays,
  scores,
  showAqi,
  onDayClick,
}: LocationDayTableProps) {
  const bestScore = Math.max(...scores.map((sc) => sc.score));

  return (
    <div className='day-table-wrap'>
      <table className='day-table'>
        <thead>
          <tr>
            <th scope='col'>Day</th>
            <th scope='col'>Weather</th>
            <th scope='col' className='num'>
              Hi / Lo
            </th>
            <th scope='col' className='num'>
              Rain
            </th>
            <th scope='col' className='num'>
              Hike
            </th>
            <th scope='col' className='moon col-wide'>
              Moon
            </th>
          </tr>
        </thead>
        <tbody>
          {forecast.map((row, i) => {
            const d = parsedDates[i];
            if (!d) return null;
            const dateStr = format(d, 'YYYY-MM-DD');
            const score = scores[i];
            const isBest = score.score === bestScore && bestScore >= FAIR_SCORE;
            const cellClass = alertDays[i] ? 'alert-for-this-day' : undefined;
            const rowClass = [
              'day-row',
              weekends[i] ? 'day-row--weekend' : '',
              isBest ? 'day-row--best' : '',
              onDayClick ? 'day-row--link' : '',
            ]
              .filter(Boolean)
              .join(' ');
            const rain = Math.round(row.precipprob);

            return (
              <tr
                key={row.datetime}
                className={rowClass}
                onClick={onDayClick ? () => onDayClick(dateStr) : undefined}
              >
                <th scope='row' className={`date-cell ${cellClass ?? ''}`}>
                  {onDayClick ? (
                    <button
                      type='button'
                      className='date-link'
                      aria-label={`${format(d, 'dddd, MMMM D')}: hourly forecast`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDayClick(dateStr);
                      }}
                    >
                      <span className='date-dow'>{format(d, 'ddd')}</span>
                      <span className='date-dom'>{format(d, 'D')}</span>
                    </button>
                  ) : (
                    <>
                      <span className='date-dow'>{format(d, 'ddd')}</span>
                      <span className='date-dom'>{format(d, 'D')}</span>
                    </>
                  )}
                </th>
                <td className={`weather-cell ${cellClass ?? ''}`}>
                  <span className='weather-wrap'>
                    <WeatherIcon {...row} showAqi={showAqi} />
                    <span className='stack stack--left'>
                      <span className='weather-label'>
                        {classify(row).shortLabel}
                      </span>
                      <span className='secondary'>
                        {Math.round(row.cloudcover)}% cloud
                      </span>
                    </span>
                  </span>
                </td>
                <td className={`num ${cellClass ?? ''}`}>
                  <span className='stack'>
                    <span className='primary'>{Math.round(row.tempmax)}°</span>
                    <span className='secondary'>
                      {Math.round(row.tempmin)}°
                    </span>
                  </span>
                </td>
                <td className={`num ${cellClass ?? ''}`}>
                  <span className='stack'>
                    <span
                      className={`primary${rain >= RAIN_HIGHLIGHT ? ' rain-likely' : ''}`}
                    >
                      {rain}%
                    </span>
                    <span className='secondary'>
                      {row.precip >= 0.01 ? `${row.precip.toFixed(2)}"` : ''}
                    </span>
                  </span>
                </td>
                <td
                  className={`num ${cellClass ?? ''}`}
                  title={hikeScoreTooltip(score)}
                >
                  <span className={`score-dot score-${score.rating}`}>
                    {score.score}
                  </span>
                </td>
                <td
                  className={`moon col-wide ${cellClass ?? ''}`}
                  title={`Moon phase: ${Math.round(row.moonphase * 100)}%`}
                >
                  <i className={moonPhaseIcon(row.moonphase)} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default LocationDayTable;
