// WSDOT mountain pass conditions, as GET {VITE_WEATHER_API}/passes serves
// them (weather-expressjs: src/interfaces/passes/PassCondition.ts).

export interface PassRestriction {
  /** e.g. "Eastbound" */
  direction: string;
  /** e.g. "Traction Tires Advised, Oversize Vehicles Prohibited." */
  text: string;
}

export interface PassCondition {
  /** WSDOT MountainPassId (11 = Snoqualmie, 10 = Stevens, ...) */
  id: number;
  /** e.g. "Snoqualmie Pass I-90" */
  name: string;
  elevationFt: number | null;
  temperatureF: number | null;
  weather: string;
  roadCondition: string;
  restrictions: PassRestriction[];
  travelAdvisory: boolean;
  /** When WSDOT last updated the report (ISO 8601) */
  updatedAt: string | null;
}
