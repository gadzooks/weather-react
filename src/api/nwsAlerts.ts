// nwsAlerts.ts
// Alerts in effect at a point, straight from the National Weather Service.
// A severe thunderstorm warning can last under an hour; the alerts in our own
// API's forecasts are cached for hours. US only: elsewhere it answers 404.

import fetchWithRetries from './retry';
import type { AlertInterface } from '../interfaces/AlertInterface';
import type { Coordinates } from '../utils/geolocation';

interface NwsAlert {
  properties: {
    id: string;
    event: string;
    headline?: string | null;
    description?: string | null;
    instruction?: string | null;
    onset?: string | null;
    ends?: string | null;
    expires: string;
    status?: string;
  };
}

const epoch = (iso: string) => Math.round(Date.parse(iso) / 1000);

export function mapNwsAlert(
  { properties: p }: NwsAlert,
  { latitude, longitude }: Coordinates,
): AlertInterface {
  // `ends` is when the weather ends; `expires` only when the text does
  const ends = p.ends || p.expires;
  return {
    id: p.id,
    event: p.event,
    headline: p.headline || p.event,
    description: [
      p.description || '',
      p.instruction ? `* WHAT TO DO...${p.instruction}` : '',
    ]
      .filter(Boolean)
      .join('\n\n'),
    ends,
    endsEpoch: epoch(ends),
    ...(p.onset ? { onset: p.onset, onsetEpoch: epoch(p.onset) } : {}),
    link: `https://forecast.weather.gov/MapClick.php?lat=${latitude}&lon=${longitude}`,
  };
}

export async function fetchNwsAlerts(
  coords: Coordinates,
): Promise<AlertInterface[]> {
  const response = await fetchWithRetries(
    `https://api.weather.gov/alerts/active?point=${coords.latitude},${coords.longitude}`,
    { timeout: 10000, maxRetries: 1 },
  );
  if (!response.ok) throw new Error(`NWS alerts: HTTP ${response.status}`);
  const json = (await response.json()) as { features?: NwsAlert[] };
  return (json.features || [])
    .filter((a) => (a.properties.status ?? 'Actual') === 'Actual')
    .map((a) => mapNwsAlert(a, coords));
}

export default fetchNwsAlerts;
