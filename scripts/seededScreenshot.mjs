// seededScreenshot.mjs
// Look at a page in a headless browser without the API. The API sits behind
// Cloudflare Turnstile, which a headless browser can't pass (401), so this
// seeds the forecast cache in localStorage with test data and loads the page
// from that. See docs/TRIPWIRES.md.
//
// With the dev server running (yarn dev) and the browser-automation skill:
//   SEED_PATH=/location/bonney-lake/<date> SHOT=/path/out.png \
//     node ~/.claude/skills/browser-automation/browser.mjs \
//     http://localhost:3000/ --script scripts/seededScreenshot.mjs
//
// Env: SEED_PATH page to open (default "/"), SHOT png path (default none),
// THEME dark|light (default dark), HEIGHT clip height in px (default the
// whole viewport). Viewport is 390 × 844 (iPhone). {today} in SEED_PATH
// becomes today's date. Returns the page's text, so a crash shows.
//
// Data: region "Cities" with Bonney Lake and a long name ("Mount Rainier
// Paradise Visitor Center", slug mount-rainier-paradise-visitor-center),
// 10 days from today with rain and 24 hours each (the location-day page
// needs hours), and one alert on Bonney Lake for today and tomorrow.

function isoDay(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function testForecast() {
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
        description: 'Test alert from scripts/seededScreenshot.mjs.',
        link: 'https://www.weather.gov/',
        onset: new Date().toISOString(),
        ends: ends.toISOString(),
        endsEpoch: Math.floor(ends.getTime() / 1000),
      },
    },
    allAlertIds: ['test-alert'],
  };
}

export default async function run(page) {
  const path = (process.env.SEED_PATH || '/').replace('{today}', isoDay(0));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate((forecast) => {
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
  }, testForecast());
  await page.goto(new URL(path, page.url()).href);
  await page.waitForTimeout(2500);
  await page.evaluate(
    (theme) => document.documentElement.setAttribute('data-theme', theme),
    process.env.THEME || 'dark',
  );
  await page.waitForTimeout(200);
  if (process.env.SHOT) {
    const height = Number(process.env.HEIGHT) || 844;
    await page.screenshot({
      path: process.env.SHOT,
      clip: { x: 0, y: 0, width: 390, height },
    });
  }
  return {
    url: page.url(),
    scrollWidth: await page.evaluate(
      () => document.documentElement.scrollWidth,
    ),
    text: await page.evaluate(() => document.body.innerText.slice(0, 400)),
  };
}
