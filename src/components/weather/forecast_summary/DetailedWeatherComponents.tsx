// DetailedWeatherComponents.tsx

import {
  hikeScore,
  hikeScoreTooltip,
  RATING_LABEL,
  type HikeScoreInput,
} from '../../../utils/hikeScore';

// ============================================
// Wind Direction Indicator
// ============================================

interface WindIndicatorProps {
  speed: number;
  direction: number;
}

export function WindIndicator({ speed, direction }: WindIndicatorProps) {
  const intensity = speed > 20 ? 'high' : speed > 10 ? 'med' : 'low';
  const color =
    intensity === 'high'
      ? '#f59e0b'
      : intensity === 'med'
        ? '#fbbf24'
        : '#9ca3af';

  return (
    <div className='wind-indicator'>
      <svg
        width='14'
        height='14'
        style={{ transform: `rotate(${direction}deg)` }}
      >
        <path d='M7 1 L10 8 L7 6 L4 8 Z' fill={color} />
      </svg>
      <span className={`wind-speed wind-${intensity}`}>
        {Math.round(speed)}
      </span>
    </div>
  );
}

// ============================================
// Hiking Quality Score
// ============================================

interface HikeScoreProps {
  day: HikeScoreInput;
}

export function HikeScore({ day }: HikeScoreProps) {
  const result = hikeScore(day);
  return (
    <div
      className={`hike-score hike-score--${result.rating}`}
      title={hikeScoreTooltip(result)}
    >
      <div className='hike-score__dot' />
      <span className='hike-score__label'>{RATING_LABEL[result.rating]}</span>
    </div>
  );
}

// ============================================
// Temperature Range
// ============================================

interface TempRangeProps {
  high: number;
  low: number;
}

export function TempRange({ high, low }: TempRangeProps) {
  return (
    <div className='temp-range'>
      <span className='temp-range__high'>{Math.round(high)}°</span>
      <span className='temp-range__separator'>/</span>
      <span className='temp-range__low'>{Math.round(low)}°</span>
    </div>
  );
}

// ============================================
// UV Index Badge
// ============================================

export function UVBadge({ uv }: { uv: number }) {
  const level =
    uv >= 8 ? 'extreme' : uv >= 6 ? 'high' : uv >= 3 ? 'moderate' : 'low';
  return (
    <span className={`uv-badge uv-badge--${level}`}>{Math.round(uv)}</span>
  );
}

// ============================================
// AQI Badge
// ============================================

export function AQIBadge({ aqi }: { aqi: number | undefined }) {
  if (!aqi || aqi <= 0)
    return <span className='aqi-badge aqi-badge--none'>-</span>;

  const level =
    aqi <= 50
      ? 'good'
      : aqi <= 100
        ? 'moderate'
        : aqi <= 150
          ? 'sensitive'
          : 'unhealthy';
  const color =
    aqi <= 50
      ? '#4ade80'
      : aqi <= 100
        ? '#facc15'
        : aqi <= 150
          ? '#fb923c'
          : '#ef4444';

  return (
    <span
      className={`aqi-badge aqi-badge--${level}`}
      style={{ backgroundColor: color, color: aqi <= 50 ? '#000' : '#fff' }}
      title={`Air Quality Index: ${aqi}`}
    >
      {aqi}
    </span>
  );
}

// ============================================
// Visibility Display
// ============================================

export function VisibilityDisplay({ miles }: { miles: number }) {
  return <span className='visibility-display'>{miles.toFixed(0)}mi</span>;
}
