// DetailedWeatherComponents.tsx
// Wind arrow and AQI badge for the date table.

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
