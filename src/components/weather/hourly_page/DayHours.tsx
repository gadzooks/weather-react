// DayHours.tsx
// One day at a place: the summary card and the daylight hours as cards.
// Today shows hourly detail instead (nearby/ForecastDetail), and this only
// when that can't load.

import { useMemo } from 'react';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import type { HourlyForecastInterface } from '../../../interfaces/HourlyForecastInterface';
import {
  findBestWindow,
  findRainWindows,
} from '../../../interfaces/HourlyForecastInterface';
import classify from '../../../utils/dayCondition';
import { FEELS_LIKE_SHOWN } from '../../../utils/feelsLike';
import DaySummaryCard from './DaySummaryCard';
import HourChart from './HourChart';

// Hour cards only show a metric when it is worth reading
const HOUR_PRECIP_SHOWN = 20;
const HOUR_GUST_SHOWN = 20;

interface DayStats {
  tempMax: number;
  tempMin: number;
  avgTemp: number;
  precipTotal: number;
  maxPrecipProb: number;
  avgWindSpeed: number;
  maxWindGust: number;
  avgVisibility: number;
  minVisibility: number;
  avgCloudCover: number;
  maxUvIndex: number;
}

interface SunTimes {
  sunrise: string | null;
  sunset: string | null;
  sunriseIndex: number;
  sunsetIndex: number;
}

export function calculateDayStats(hours: HourlyForecastInterface[]): DayStats {
  if (hours.length === 0) {
    return {
      tempMax: 0,
      tempMin: 0,
      avgTemp: 0,
      precipTotal: 0,
      maxPrecipProb: 0,
      avgWindSpeed: 0,
      maxWindGust: 0,
      avgVisibility: 0,
      minVisibility: 0,
      avgCloudCover: 0,
      maxUvIndex: 0,
    };
  }

  const temps = hours.map((h) => h.temp);
  const tempMax = Math.max(...temps);
  const tempMin = Math.min(...temps);
  const avgTemp = temps.reduce((a, b) => a + b, 0) / temps.length;

  const precipTotal = hours.reduce((sum, h) => sum + h.precip, 0);
  const maxPrecipProb = Math.max(...hours.map((h) => h.precipprob));

  const avgWindSpeed =
    hours.reduce((sum, h) => sum + h.windspeed, 0) / hours.length;
  const maxWindGust = Math.max(...hours.map((h) => h.windgust));

  const visibilities = hours.map((h) => h.visibility);
  const avgVisibility = visibilities.reduce((a, b) => a + b, 0) / hours.length;
  const minVisibility = Math.min(...visibilities);

  const avgCloudCover =
    hours.reduce((sum, h) => sum + h.cloudcover, 0) / hours.length;

  const maxUvIndex = Math.max(...hours.map((h) => h.uvindex));

  return {
    tempMax,
    tempMin,
    avgTemp,
    precipTotal,
    maxPrecipProb,
    avgWindSpeed,
    maxWindGust,
    avgVisibility,
    minVisibility,
    avgCloudCover,
    maxUvIndex,
  };
}

function extractSunTimes(
  hours: HourlyForecastInterface[],
  sunriseTime: string | null,
  sunsetTime: string | null,
): SunTimes {
  // Find sunrise and sunset times from the day-level data
  let sunriseIndex = -1;
  let sunsetIndex = -1;

  // Find the hour index closest to sunrise and sunset
  if (sunriseTime) {
    const sunriseHour = parseInt(sunriseTime.split(':')[0], 10);
    sunriseIndex = hours.findIndex((h) => {
      const hourNum = parseInt(h.datetime.split(':')[0], 10);
      return hourNum === sunriseHour;
    });
  }

  if (sunsetTime) {
    const sunsetHour = parseInt(sunsetTime.split(':')[0], 10);
    sunsetIndex = hours.findIndex((h) => {
      const hourNum = parseInt(h.datetime.split(':')[0], 10);
      return hourNum === sunsetHour;
    });
  }

  return {
    sunrise: sunriseTime,
    sunset: sunsetTime,
    sunriseIndex,
    sunsetIndex,
  };
}

function getFilteredHours(
  hours: HourlyForecastInterface[],
  sunriseIndex: number,
  sunsetIndex: number,
  showAll: boolean,
): HourlyForecastInterface[] {
  if (showAll) {
    return hours;
  }

  // If we don't have both sunrise and sunset, show all hours
  if (sunriseIndex === -1 || sunsetIndex === -1) {
    return hours;
  }

  // Show 2 hours before sunrise to 2 hours after sunset
  const startIndex = Math.max(0, sunriseIndex - 2);
  const endIndex = Math.min(hours.length, sunsetIndex + 3); // +3 because slice is exclusive

  return hours.slice(startIndex, endIndex);
}

function formatHourShort(datetime: string): string {
  const hour = parseInt(datetime.split(':')[0], 10);
  if (hour === 0) return '12a';
  if (hour === 12) return '12p';
  return hour < 12 ? `${hour}a` : `${hour - 12}p`;
}

interface DayHoursProps {
  /** Day-level forecast, so the summary matches the grid cell exactly */
  day: DailyForecastInterface | undefined;
  hours: HourlyForecastInterface[];
  stats: DayStats;
  sunrise: string | null;
  sunset: string | null;
  /** All 24 hours, not just daylight; the page keeps it across days */
  showAll: boolean;
  onShowAll: (showAll: boolean) => void;
  /** Today: the chart opens on this hour */
  currentHour?: number | null;
}

function DayHours({
  day,
  hours,
  stats: dayStats,
  sunrise,
  sunset,
  showAll,
  onShowAll,
  currentHour,
}: DayHoursProps) {
  const sunTimes = useMemo(
    () => extractSunTimes(hours, sunrise, sunset),
    [hours, sunrise, sunset],
  );
  const bestWindow = useMemo(() => findBestWindow(hours), [hours]);
  const rainWindows = useMemo(() => findRainWindows(hours), [hours]);
  const displayedHours = useMemo(
    () =>
      getFilteredHours(
        hours,
        sunTimes.sunriseIndex,
        sunTimes.sunsetIndex,
        showAll,
      ),
    [hours, sunTimes.sunriseIndex, sunTimes.sunsetIndex, showAll],
  );

  return (
    <>
      <DaySummaryCard
        day={day}
        stats={dayStats}
        hours={hours}
        sunrise={sunTimes.sunrise}
        sunset={sunTimes.sunset}
        bestWindow={bestWindow}
        rainWindows={rainWindows}
      />

      <HourChart
        hours={hours}
        sunrise={sunrise}
        sunset={sunset}
        currentHour={currentHour}
      />

      {/* Hourly Timeline */}
      <section className='timeline-section'>
        <div className='section-header'>
          <h2 className='section-title'>
            {showAll ? '24 hours' : 'Daylight hours'}
          </h2>
          <label className='forecast-toggle'>
            <input
              type='checkbox'
              checked={showAll}
              onChange={(e) => onShowAll(e.target.checked)}
            />
            <span className='toggle-label'>Show all 24h</span>
          </label>
        </div>

        <div className='hourly-timeline'>
          <div
            className='timeline-grid'
            style={{
              gridTemplateColumns: `repeat(${displayedHours.length}, 1fr)`,
            }}
          >
            {displayedHours.map((hour) => {
              const originalIndex = hours.indexOf(hour);
              const isSunrise = originalIndex === sunTimes.sunriseIndex;
              const isSunset = originalIndex === sunTimes.sunsetIndex;
              const condition = classify(hour);
              const showFeels =
                Math.abs(Math.round(hour.feelslike) - Math.round(hour.temp)) >=
                FEELS_LIKE_SHOWN;

              return (
                <div
                  key={hour.datetime}
                  className={`hour-card ${hour.precipprob >= 40 ? 'rainy' : ''} ${isSunrise ? 'sunrise' : ''} ${isSunset ? 'sunset' : ''}`}
                >
                  {(isSunrise || isSunset) && (
                    <div className='sun-marker'>
                      <i
                        className={`wi ${isSunrise ? 'wi-sunrise' : 'wi-sunset'}`}
                      />
                    </div>
                  )}

                  <div className='hour-time'>
                    {formatHourShort(hour.datetime)}
                  </div>
                  <div className='hour-icon'>
                    <i
                      className={condition.iconClass}
                      title={condition.label}
                    />
                  </div>
                  <div className='hour-temp'>{Math.round(hour.temp)}&deg;</div>
                  {showFeels && (
                    <div className='hour-feels'>
                      feels {Math.round(hour.feelslike)}&deg;
                    </div>
                  )}
                  <div className='hour-metrics'>
                    {hour.precipprob >= HOUR_PRECIP_SHOWN && (
                      <div className='metric precip'>
                        <i className='wi wi-raindrop' />
                        <span className='metric-value'>
                          {Math.round(hour.precipprob)}%
                        </span>
                      </div>
                    )}
                    {hour.windgust >= HOUR_GUST_SHOWN && (
                      <div className='metric wind'>
                        <i className='wi wi-strong-wind' />
                        <span className='metric-value'>
                          {Math.round(hour.windgust)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}

export default DayHours;
