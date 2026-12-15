// LocationDetail.tsx

import { useState } from 'react';
import '../../../css/weather-icons.css';
import './LocationDetail.scss';
import Breadcrumbs from '../common/Breadcrumbs';
import {
  deserializeLocationData,
  type LocationDetailData,
} from '../../../interfaces/LocationInterface';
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
import { alertDayFlags } from '../../../utils/alertDays';
import LocationDayTable from './LocationDayTable';
import { hikeScore } from '../../../utils/hikeScore';
import { useSwipeNavigation } from '../../../utils/useSwipeNavigation';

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

function LocationDetail(props: LocationDetailProps) {
  const { forecastDetailsForLocation, onDayClick, showAqi } = props;
  const [activeTab, setActiveTab] = useState<TabType>('forecast');

  if (!forecastDetailsForLocation) return null;

  const location: LocationDetailData = deserializeLocationData(
    forecastDetailsForLocation,
  );
  const { forecast, setForecastDetailsForLocation, forecastDates, alertsById } =
    props;

  const { description, alertIds } = location;
  const { weekends } = forecastDates;
  const { parsedDates } = forecastDates;

  const alertDays = alertDayFlags(
    alertIds,
    alertsById,
    forecast.map((day) => day.datetime),
  );
  const scores = forecast.map((day) => hikeScore(day));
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

      {/* Alerts first, one line each; tap for the full text */}
      <AlertDetail alertsById={alertsById} allAlertIds={alertIds} />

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
          <LocationDayTable
            forecast={forecast}
            parsedDates={parsedDates}
            weekends={weekends}
            alertDays={alertDays}
            scores={scores}
            showAqi={showAqi}
            onDayClick={onDayClick}
          />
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
