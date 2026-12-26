// AlertProps.ts

import type { AlertsById } from './ForecastResponseInterface';

/** What the home grid's rows need to mark places with alerts */
export interface AlertProps {
  alertsById: AlertsById | null;
  /** Whether the grid has an alerts column */
  foundAlerts: boolean;
  /** Current time (ms) for telling ended alerts apart; defaults to now */
  now?: number;
}
