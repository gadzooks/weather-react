// LocationDetail.tsx

import React, { useState } from 'react';
import { format } from 'fecha';
import '../../../css/weather-icons.css';
import './LocationDetail.scss';
import Breadcrumbs from '../common/Breadcrumbs';
import {
  deserializeLocationData,
  type LocationDetailData,
} from '../../../interfaces/LocationInterface';
import WeatherIcon from '../main_page/WeatherIcon';
import type {
  AlertsById,
  ForecastDates,
} from '../../../interfaces/ForecastResponseInterface';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import LocationDetailChart, {
  type LocationDetailChartProps,
} from './LocationDetailChart';
import TripReports from './TripReports';
import AlertDetail from '../alerts/AlertDetail';
import { getAlertIconFromAllAlerts } from '../../../model/alert';
import { dateDifferenceInDays } from '../../../utils/date';
import { moonPhaseIcon } from '../../../utils/icon';
import {
  FAIR_SCORE,
  hikeScore,
  hikeScoreTooltip,
} from '../../../utils/hikeScore';
import { useSwipeNavigation } from '../../../utils/useSwipeNavigation';
import classify from '../../../utils/dayCondition';

type TabType = 'forecast' | 'tripreports';

export interface LocationDetailProps {
  /** This location's days, starting today (past days already removed) */
  forecast: DailyForecastInterface[];
  forecastDetailsForLocation: string | undefined;
  setForecastDetailsForLocation: any;
  forecastDates: ForecastDates;
  alertsById: AlertsById | undefined;
  allAlertIds: string[] | undefined;
  onDayClick?: (date: string) => void;
  locationSlug?: string;
  showAqi: boolean;
}

function maxAlertDays(
  alertsById: AlertsById | undefined,
  locationAlerts: string[] | undefined,
): number {
  if (alertsById === undefined || locationAlerts === undefined) return -1;

  return Math.max.apply(
    null,
    locationAlerts.map((alertId) => {
      const alert = alertsById[alertId];
      if (alert !== undefined) {
        return dateDifferenceInDays(alert.endsEpoch) || -1;
      }
      return -1;
    }),
  );
}

function LocationDetail(props: LocationDetailProps) {
  const { forecastDetailsForLocation, onDayClick, showAqi } = props;
  const [activeTab, setActiveTab] = useState<TabType>('forecast');

  if (!forecastDetailsForLocation) return null;

  const location: LocationDetailData = deserializeLocationData(
    forecastDetailsForLocation,
  );
  const { forecast, setForecastDetailsForLocation, forecastDates, alertsById } =
    props;

  // Handler for day row clicks - navigates to hourly page
  const handleDayClick = (date: string) => {
    if (onDayClick) {
      onDayClick(date);
    }
  };

  const { description, alertIds } = location;
  const { weekends } = forecastDates;
  const { parsedDates } = forecastDates;

  // Calculate which dates have active alerts for this location
  const locationHasAlerts = alertIds && alertIds.length > 0;
  const maxDaysWithAlerts = maxAlertDays(alertsById, alertIds);

  // Filter alerts to only show those relevant to this location
  const locationAlertIds = locationHasAlerts ? alertIds : [];

  // One hiking score per day; highlight the best day if it is at least fair
  const scores = forecast.map((day) => hikeScore(day));
  const bestScore = Math.max(...scores.map((sc) => sc.score));
  const locProps: LocationDetailChartProps = {
    forecast,
    forecastDates,
  };

  // Swipe navigation for going back to main page
  const swipeHandlers = useSwipeNavigation({
    onSwipeRight: () => {
      // Swipe right = back to main page (consistent with "back" gesture)
      setForecastDetailsForLocation(null);
    },
    disabled: false,
    minSwipeDistance: 100,
  });

  return (
    <div
      className={`location-details-page ${swipeHandlers.isSwipping ? 'swiping' : ''} ${swipeHandlers.swipeDirection ? `swipe-${swipeHandlers.swipeDirection}` : ''}`}
      onTouchStart={swipeHandlers.onTouchStart}
      onTouchMove={swipeHandlers.onTouchMove}
      onTouchEnd={swipeHandlers.onTouchEnd}
    >
      {/* Breadcrumbs */}
      <Breadcrumbs
        items={[{ label: 'Home', to: '/' }, { label: description }]}
      />

      <div className='tabs'>
        <button
          type='button'
          className={`tab ${activeTab === 'forecast' ? 'active' : ''}`}
          onClick={() => setActiveTab('forecast')}
        >
          Forecast
        </button>
        <button
          type='button'
          className={`tab ${activeTab === 'tripreports' ? 'active' : ''}`}
          onClick={() => setActiveTab('tripreports')}
        >
          Trip Reports
        </button>
      </div>

      {activeTab === 'forecast' && (
        <>
          <LocationDetailChart {...locProps} />
          <div id={location.name} className='location-details-div'>
            <table className='location-details table'>
              <thead className='table-heading'>
                <tr className='secondary-heading'>
                  {locationHasAlerts && (
                    <td className='center border-right alerts-col'>
                      <i className='wi wi-lightning' title='Weather Alerts' />
                    </td>
                  )}
                  <td className='center border-right date-col'>DATE</td>
                  <td className='center border-right details-col'>DETAILS</td>
                  <td className='center border-right hl-col'>H/L</td>
                  <td colSpan={2} className='center border-right precip-col'>
                    PRECIP
                  </td>
                  <td className='center cloud-col'>
                    <i className='wi wi-cloudy' title='Cloud Cover' />
                  </td>
                  <td
                    className='center border-right score-col'
                    title='Hiking score'
                  >
                    <i className='wi wi-stars' />
                  </td>
                  <td className='center border-right moon-col'>
                    <i className='wi wi-moon-full' title='Moon Phase' />
                  </td>
                </tr>
              </thead>
              <tbody>
                {forecast.map((row, id) => {
                  const d = parsedDates[id];
                  if (d) {
                    const dateStr = format(d, 'YYYY-MM-DD');
                    const weekendClassName = weekends[id] ? 'weekend' : '';
                    const hasAlertForDate =
                      locationHasAlerts && id <= maxDaysWithAlerts;
                    const alertClassName = hasAlertForDate
                      ? 'alert-for-this-day'
                      : '';
                    const dayScore = scores[id];
                    const isBestDay =
                      dayScore.score === bestScore && bestScore >= FAIR_SCORE;
                    const rowClasses = [
                      isBestDay ? 'best-day-row' : '',
                      onDayClick ? 'clickable-row' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');

                    return (
                      <React.Fragment key={row.datetime}>
                        <tr
                          className={rowClasses}
                          onClick={() => handleDayClick(dateStr)}
                          style={{ cursor: onDayClick ? 'pointer' : 'default' }}
                        >
                          {locationHasAlerts && (
                            <td
                              className={`alerts-cell border-right ${weekendClassName} ${alertClassName}`}
                            >
                              {hasAlertForDate &&
                                locationAlertIds.map((alertId) => (
                                  <a
                                    href={`#${alertId}`}
                                    className='alert-icon'
                                    key={alertId}
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    {getAlertIconFromAllAlerts(
                                      locationAlertIds,
                                      alertId,
                                    )}
                                  </a>
                                ))}
                            </td>
                          )}
                          <td
                            className={`date-cell border-right ${weekendClassName} ${alertClassName}`}
                          >
                            {format(d, 'ddd').toUpperCase()}{' '}
                            {format(d, 'Do').toUpperCase()}
                            {onDayClick && (
                              <span className='expand-indicator'> ▶</span>
                            )}
                          </td>
                          <td
                            className={`details-cell border-right ${weekendClassName} ${alertClassName}`}
                          >
                            <WeatherIcon
                              {...row}
                              showAqi={showAqi}
                              key={row.datetime}
                            />
                            <span className='details-text'>
                              {classify(row).shortLabel}
                            </span>
                          </td>
                          <td
                            className={`hl-cell border-right ${weekendClassName} ${alertClassName}`}
                          >
                            {Math.round(row.tempmax)}/{Math.round(row.tempmin)}
                          </td>
                          <td
                            className={`precip-pct-cell ${weekendClassName} ${alertClassName}`}
                          >
                            {Math.round(row.precipprob)}%
                          </td>
                          <td
                            className={`precip-amt-cell border-right ${weekendClassName} ${alertClassName}`}
                          >
                            {row.precip.toFixed(2)}"
                          </td>
                          <td
                            className={`cloud-cell center ${weekendClassName} ${alertClassName}`}
                          >
                            <span className='cloud-pct'>
                              {Math.round(row.cloudcover)}%
                            </span>
                          </td>
                          <td
                            className={`score-cell border-right ${weekendClassName} ${alertClassName}`}
                            title={hikeScoreTooltip(dayScore)}
                          >
                            <span
                              className={`score-dot score-${dayScore.rating}`}
                            >
                              {dayScore.score}
                            </span>
                          </td>
                          <td
                            className={`moon-cell border-right ${weekendClassName} ${alertClassName}`}
                            title={`Moon phase: ${Math.round(row.moonphase * 100)}%`}
                          >
                            <i className={moonPhaseIcon(row.moonphase)} />
                          </td>
                        </tr>
                      </React.Fragment>
                    );
                  }
                  return null;
                })}
              </tbody>
            </table>
          </div>
          {locationHasAlerts && (
            <AlertDetail
              alertsById={alertsById}
              allAlertIds={locationAlertIds}
            />
          )}
        </>
      )}

      {activeTab === 'tripreports' && (
        <TripReports
          wtaRegion={location.wtaRegionKey}
          wtaSubRegion={location.sub_region}
          isActive={activeTab === 'tripreports'}
        />
      )}
    </div>
  );
}

export default LocationDetail;

// forecasts: {
//     byId: {
//       renton: [
//         {
//           time: '2021-04-17T07:00:00.000+00:00',
//           summary: 'Clear conditions throughout the day.',
//           icon: 'day-hail',
//           precipProbability: 0.0,
//           temperature: 60.9,
//           apparentTemperature: 60.9,
//           dewPoint: 40.1,
//           visibility: 120,
//           cloudCover: 1,
//           temperatureHigh: 74.9,
//           temperatureLow: 47.3,
//           sunsetTime: 1618714951,
//           sunriseTime: 1618665359,
//           precipAmount: 0.0,
//         },
