// DayHours.tsx
// One day at a place: the summary card and the hour-by-hour chart.
// Today shows hourly detail instead (nearby/ForecastDetail), and this only
// when that can't load.

import { useMemo } from 'react';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import type { HourlyForecastInterface } from '../../../interfaces/HourlyForecastInterface';
import {
  findBestWindow,
  findRainWindows,
} from '../../../interfaces/HourlyForecastInterface';
import DaySummaryCard from './DaySummaryCard';
import HourChart from './HourChart';

interface DayStats {
  tempMax: number;
  tempMin: number;
  precipTotal: number;
  maxPrecipProb: number;
  maxWindGust: number;
  avgCloudCover: number;
  maxUvIndex: number;
}

export function calculateDayStats(hours: HourlyForecastInterface[]): DayStats {
  if (hours.length === 0) {
    return {
      tempMax: 0,
      tempMin: 0,
      precipTotal: 0,
      maxPrecipProb: 0,
      maxWindGust: 0,
      avgCloudCover: 0,
      maxUvIndex: 0,
    };
  }

  const temps = hours.map((h) => h.temp);
  const tempMax = Math.max(...temps);
  const tempMin = Math.min(...temps);

  const precipTotal = hours.reduce((sum, h) => sum + h.precip, 0);
  const maxPrecipProb = Math.max(...hours.map((h) => h.precipprob));

  const maxWindGust = Math.max(...hours.map((h) => h.windgust));

  const avgCloudCover =
    hours.reduce((sum, h) => sum + h.cloudcover, 0) / hours.length;

  const maxUvIndex = Math.max(...hours.map((h) => h.uvindex));

  return {
    tempMax,
    tempMin,
    precipTotal,
    maxPrecipProb,
    maxWindGust,
    avgCloudCover,
    maxUvIndex,
  };
}

interface DayHoursProps {
  /** Day-level forecast, so the summary matches the grid cell exactly */
  day: DailyForecastInterface | undefined;
  hours: HourlyForecastInterface[];
  stats: DayStats;
  sunrise: string | null;
  sunset: string | null;
  /** Today: the chart opens on this hour */
  currentHour?: number | null;
}

function DayHours({
  day,
  hours,
  stats: dayStats,
  sunrise,
  sunset,
  currentHour,
}: DayHoursProps) {
  const bestWindow = useMemo(() => findBestWindow(hours), [hours]);
  const rainWindows = useMemo(() => findRainWindows(hours), [hours]);
  return (
    <>
      <DaySummaryCard
        day={day}
        stats={dayStats}
        hours={hours}
        sunrise={sunrise}
        sunset={sunset}
        bestWindow={bestWindow}
        rainWindows={rainWindows}
      />

      <HourChart
        hours={hours}
        sunrise={sunrise}
        sunset={sunset}
        currentHour={currentHour}
      />
    </>
  );
}

export default DayHours;
