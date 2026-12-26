// LocationDayTable.tsx
// One row per day for a location: day, weather (with cloud cover), high/low,
// rain, hiking score and moon. Built to be read at arm's length on a phone: full width,
// body text at 1rem or more, two-line cells instead of cramped columns.

import { Fragment } from 'react';
import { format } from 'fecha';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import type { AlertsById } from '../../../interfaces/ForecastResponseInterface';
import AlertLetter from '../alerts/AlertLetter';
import { alertsForDate } from '../../../utils/alertDays';
import WeatherIcon from '../main_page/WeatherIcon';
import classify from '../../../utils/dayCondition';
import { moonPhaseIcon } from '../../../utils/icon';
import { FAIR_SCORE, type HikeScoreResult } from '../../../utils/hikeScore';
import {
  HikeReasonsRow,
  HikeScoreButton,
  useOpenHikeRow,
} from '../common/HikeScore';
import '../common/DayTable.scss';

/** Chance of rain worth drawing the eye to, as on the home grid */
const RAIN_HIGHLIGHT = 30;

interface LocationDayTableProps {
  forecast: DailyForecastInterface[];
  parsedDates: (Date | null)[];
  weekends: boolean[];
  alertDays: boolean[];
  /** The location's alerts: their letters mark the days they cover */
  alertIds?: string[];
  alertsById?: AlertsById;
  /** Every alert id in the forecast, so letters match the home grid */
  letterIds?: string[];
  /** Current time (ms), for showing ended alerts */
  now?: number;
  scores: HikeScoreResult[];
  showAqi: boolean;
  onDayClick?: (date: string) => void;
}

function LocationDayTable({
  forecast,
  parsedDates,
  weekends,
  alertDays,
  alertIds,
  alertsById,
  letterIds,
  now = Date.now(),
  scores,
  showAqi,
  onDayClick,
}: LocationDayTableProps) {
  const bestScore = Math.max(...scores.map((sc) => sc.score));
  const dayAlerts = forecast.map((row) =>
    alertsForDate(alertIds, alertsById, row.datetime, now),
  );
  // A narrow first column of alert letters, only when there are alerts
  const hasAlertColumn = dayAlerts.some((alerts) => alerts.length > 0);
  const colCount = 6 + (hasAlertColumn ? 1 : 0);
  const hike = useOpenHikeRow();

  return (
    <div className='day-table-wrap'>
      <table className='day-table'>
        <thead>
          <tr>
            {hasAlertColumn && (
              <th scope='col' className='alerts-col'>
                <i className='wi wi-lightning' aria-label='Alerts' />
              </th>
            )}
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
            {/* An icon, not "Moon": the narrower column fits a Pro Max or
            Plus iPhone (col-moon, DayTable.scss) */}
            <th scope='col' className='moon col-moon'>
              <i className='wi wi-moon-alt-first-quarter' aria-label='Moon' />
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
              <Fragment key={row.datetime}>
                <tr
                  className={rowClass}
                  onClick={onDayClick ? () => onDayClick(dateStr) : undefined}
                >
                  {hasAlertColumn && (
                    <td className={`alerts-col ${cellClass ?? ''}`}>
                      <span className='alert-letters'>
                        {dayAlerts[i].map((alert) => (
                          <AlertLetter
                            key={alert.id}
                            alert={alert}
                            allAlertIds={letterIds || alertIds || []}
                            now={now}
                            className='alert-letter'
                          />
                        ))}
                      </span>
                    </td>
                  )}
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
                      <span className='primary'>
                        {Math.round(row.tempmax)}°
                      </span>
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
                  <td className={`num ${cellClass ?? ''}`}>
                    <HikeScoreButton
                      score={score}
                      rowKey={dateStr}
                      isOpen={hike.isOpen(dateStr)}
                      onToggle={() => hike.toggle(dateStr)}
                    />
                  </td>
                  <td
                    className={`moon col-moon ${cellClass ?? ''}`}
                    title={`Moon phase: ${Math.round(row.moonphase * 100)}%`}
                  >
                    <i
                      className={moonPhaseIcon(row.moonphase)}
                      aria-label={`Moon phase ${Math.round(row.moonphase * 100)}%`}
                    />
                  </td>
                </tr>
                {hike.isOpen(dateStr) && (
                  <HikeReasonsRow
                    score={score}
                    rowKey={dateStr}
                    colSpan={colCount}
                  />
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default LocationDayTable;
