import '../../../css/weather-icons.css';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import classify from '../../../utils/dayCondition';

export function aqiColor(aqi: number | undefined): string {
  if (!aqi || aqi <= 50) return '#4ade80'; // Good (or missing) - Green
  if (aqi <= 100) return '#facc15'; // Moderate - Yellow
  if (aqi <= 150) return '#fb923c'; // Unhealthy for Sensitive Groups - Orange
  return '#ef4444'; // Unhealthy - Red
}

interface WeatherIconProps extends DailyForecastInterface {
  showAqi: boolean;
}

function WeatherIcon(props: WeatherIconProps) {
  const forecast = props;
  const { showAqi } = props;
  const { iconClass, label } = classify(forecast);

  // Check if AQI data is valid (present and greater than 0) and user wants to see it
  const hasValidAqi = !!forecast.aqius && forecast.aqius > 0;
  const shouldShowAqi = hasValidAqi && showAqi;

  return (
    <div
      className={`weather-icon-wrap${shouldShowAqi ? ' with-aqi' : ''}`}
      style={
        shouldShowAqi
          ? { boxShadow: `0 0 0 1px ${aqiColor(forecast.aqius)}` }
          : undefined
      }
      title={hasValidAqi ? `${label} - AQI: ${forecast.aqius}` : label}
    >
      <i className={iconClass} />
    </div>
  );
}

export default WeatherIcon;
