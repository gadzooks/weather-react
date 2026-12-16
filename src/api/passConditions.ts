// passConditions.ts
// WSDOT mountain pass conditions: GET {VITE_WEATHER_API}/passes. The API
// edge-caches them for 10 minutes; the reply is a few KB.

import apiFetch from './apiFetch';
import type { PassCondition } from '../interfaces/PassConditionInterface';

const WEATHER_API = import.meta.env.VITE_WEATHER_API;

export async function fetchPassConditions(): Promise<PassCondition[]> {
  // Few retries: passes are a nice-to-have next to the forecast
  const response = await apiFetch(`${WEATHER_API}/passes`, {
    timeout: 10000,
    maxRetries: 1,
    headers: { 'Content-Type': 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: could not load pass conditions`);
  }
  const json = await response.json();
  const passes = json?.data?.passes;
  return Array.isArray(passes) ? passes : [];
}

export default fetchPassConditions;
