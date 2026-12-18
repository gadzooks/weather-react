// Which WSDOT mountain passes (MountainPassId) belong to which region and
// location (keys of the API's regions.yml / locations.yml). Ids and page
// names are from wsdot.com/travel/real-time/service/api/MountainPass.

/** Passes shown on a region's webcams page and Cams tab, in this order */
export const PASSES_BY_REGION: Record<string, number[]> = {
  snowqualmie_region: [11],
  central_cascades: [10, 11, 1],
  mt_rainier: [12, 3, 2],
  north_cascades: [7, 6],
};

/** The pass a location sits on: its page shows the pass line, and gets the
 * pass's alert (chains required, closed) */
export const PASS_BY_LOCATION: Record<string, number> = {
  snowqualmie_pass: 11,
  'gold bar': 10,
  'stevens east': 10,
  'blewett pass': 1,
  'chinook pass': 3,
  'cayuse pass': 2,
  hwy_20: 7,
  mt_baker: 6,
};

/** Forecast locations at (or right by) a pass summit: their forecast
 * temperature stands in when WSDOT's report has none. Stevens (10) has no
 * location near the summit (Gold Bar and Stevens East sit far lower and
 * would read warm), White (12) has none at all. */
export const PASS_FORECAST_LOCATION: Record<number, string> = {
  1: 'blewett pass',
  2: 'cayuse pass',
  3: 'chinook pass',
  6: 'mt_baker',
  7: 'hwy_20',
  11: 'snowqualmie_pass',
};

const PASS_PAGES: Record<number, string> = {
  1: 'blewett',
  2: 'cayuse',
  3: 'chinook',
  6: 'mt.-baker',
  7: 'north-cascade-hwy',
  10: 'stevens',
  11: 'snoqualmie',
  12: 'white',
};

/** WSDOT's page for the pass (cameras, full report) */
export function passPage(id: number): string {
  const name = PASS_PAGES[id];
  return name
    ? `https://wsdot.com/travel/real-time/mountainpasses/${name}`
    : 'https://wsdot.com/travel/real-time/mountainpasses';
}
