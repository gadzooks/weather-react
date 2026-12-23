// testForecast.mjs
// A small forecast for looking at the app without the API (it's behind
// Cloudflare Turnstile; see docs/TRIPWIRES.md). Used by
// scripts/seededScreenshot.mjs and the iPhone layout test (e2e/iphone).
// Region "Cities" with Bonney Lake and a long name ("Mount Rainier Paradise
// Visitor Center"), 10 days from today with rain and 24 hours each, and one
// alert on Bonney Lake for today and tomorrow.

export function isoDay(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function testForecast() {
  const dates = Array.from({ length: 10 }, (_, i) => isoDay(i));
  const location = (name, description, alertIds = []) => ({
    name,
    region: 'cities',
    description,
    latitude: 47.17,
    longitude: -122.18,
    alertIds,
  });
  const locations = [
    location('bonney_lake', 'Bonney Lake', ['test-alert']),
    location('mount_rainier_paradise', 'Mount Rainier Paradise Visitor Center'),
  ];
  const hour = (h) => ({
    datetime: `${String(h).padStart(2, '0')}:00:00`,
    temp: 38,
    feelslike: 34,
    precipprob: 50,
    precip: 0.02,
    cloudcover: 80,
    preciptype: ['rain'],
    snow: 0,
    windspeed: 8,
    windgust: 14,
    icon: 'rain',
    conditions: 'Rain',
    humidity: 90,
    uvindex: 1,
    visibility: 8,
  });
  const day = (datetime) => ({
    datetime,
    tempmax: 44,
    tempmin: 33,
    precipprob: 60,
    precip: 0.2,
    cloudcover: 80,
    icon: 'rain',
    conditions: 'Rain',
    preciptype: ['rain'],
    snow: 0,
    windspeed: 8,
    windgust: 15,
    sunrise: '07:55:00',
    sunset: '16:22:00',
    moonphase: 0.3,
    hours: Array.from({ length: 24 }, (_, h) => hour(h)),
  });
  const ends = new Date();
  ends.setDate(ends.getDate() + 1);
  ends.setHours(18, 0, 0, 0);
  return {
    dates,
    regions: {
      byId: { cities: { name: 'cities', description: 'Cities', locations } },
      allIds: ['cities'],
    },
    locations: {
      byId: Object.fromEntries(locations.map((l) => [l.name, l])),
      allIds: locations.map((l) => l.name),
    },
    forecasts: {
      byId: Object.fromEntries(locations.map((l) => [l.name, dates.map(day)])),
    },
    alertsById: {
      'test-alert': {
        id: 'test-alert',
        event: 'Flood Watch',
        headline: 'Flood Watch until tomorrow 6pm',
        description: 'Test alert from scripts/testForecast.mjs.',
        link: 'https://www.weather.gov/',
        onset: new Date().toISOString(),
        ends: ends.toISOString(),
        endsEpoch: Math.floor(ends.getTime() / 1000),
      },
    },
    allAlertIds: ['test-alert'],
  };
}

/** Put the forecast in the app's localStorage cache, as a fresh fetch */
export function seedCache(forecast) {
  localStorage.setItem(
    'weatherForecastCache',
    // version must match CACHE_VERSION in src/utils/forecastCache.ts
    JSON.stringify({
      forecast,
      timestamp: Date.now(),
      dataSource: 'real',
      version: '1.0',
    }),
  );
}
