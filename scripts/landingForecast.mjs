// landingForecast.mjs
// A believable forecast for the landing page's screenshots
// (scripts/landingScreenshots.mjs): real places and coordinates from the
// API's locations.yml, a winter week that starts with a storm and clears
// for a sunny spell, and a Winter Storm Warning on the passes. The grid
// breaks a long word mid-word (Leavenworth, Snoqualmie), so the places here
// are ones whose names fit; the API's own misspellings are fixed.
// Days run from today, so weekends land wherever they fall.

import { isoDay } from './testForecast.mjs';

// [name (API key), region, description, lat, lon, climate]
// climate: lowland (mild, wet), pass (cold, snowy), east (cold, drier)
const PLACES = [
  ['seattle', 'cities', 'Seattle', 47.606209, -122.332071, 'lowland'],
  ['bonney_lake', 'cities', 'Bonney Lake', 47.179774, -122.186741, 'lowland'],
  [
    'north_bend',
    'snowqualmie_region',
    'North Bend',
    47.497428,
    -121.786648,
    'lowland',
  ],
  ['teanaway', 'snowqualmie_region', 'Teanaway', 47.175, -120.85639, 'east'],
  [
    'cle_elum_area',
    'snowqualmie_region',
    'Cle Elum',
    47.196943,
    -120.939134,
    'east',
  ],
  ['gold bar', 'central_cascades', 'Stevens West', 47.809, -121.5738, 'pass'],
  [
    'stevens east',
    'central_cascades',
    'Stevens East',
    47.5881,
    -120.5992,
    'east',
  ],
  [
    'blewett pass',
    'central_cascades',
    'Blewett Pass',
    47.338173,
    -120.580296,
    'east',
  ],
  [
    'paradise',
    'mt_rainier',
    'Longmire / Paradise',
    46.786138,
    -121.734802,
    'pass',
  ],
  ['sunrise', 'mt_rainier', 'Sunrise', 46.915357, -121.642959, 'pass'],
  [
    'chinook pass',
    'mt_rainier',
    'Chinook Pass',
    46.872994,
    -121.515559,
    'pass',
  ],
  ['mt_baker', 'north_cascades', 'Mt. Baker', 48.8541, -121.686, 'pass'],
  [
    'hwy_20',
    'north_cascades',
    'North Cascades Hwy 20',
    48.628015,
    -120.557212,
    'east',
  ],
];

const REGIONS = {
  cities: 'Cities',
  snowqualmie_region: 'Snoqualmie Region',
  central_cascades: 'Central Cascades',
  mt_rainier: 'Mt Rainier',
  north_cascades: 'North Cascades',
};

// Highs and lows by climate on a middling winter day (°F)
const CLIMATE = {
  lowland: { high: 47, low: 37, wet: 1 },
  pass: { high: 31, low: 22, wet: 1.2 },
  east: { high: 36, low: 22, wet: 0.5 },
};

// The week: a storm, clearing for a cold sunny spell, then the next front.
// kind: storm | showers | clouds | sun
const WEEK = [
  { kind: 'storm', warm: 2, wind: 22 },
  { kind: 'showers', warm: 0, wind: 14 },
  { kind: 'clouds', warm: -2, wind: 8 },
  { kind: 'sun', warm: -3, wind: 5 },
  { kind: 'sun', warm: -1, wind: 4 },
  { kind: 'clouds', warm: 1, wind: 7 },
  { kind: 'storm', warm: 3, wind: 18 },
  { kind: 'showers', warm: 0, wind: 12 },
  { kind: 'sun', warm: -2, wind: 6 },
  { kind: 'clouds', warm: 0, wind: 8 },
];

const SKY = {
  storm: { prob: 90, inches: 0.6, cloud: 98 },
  showers: { prob: 55, inches: 0.15, cloud: 75 },
  clouds: { prob: 15, inches: 0, cloud: 70 },
  sun: { prob: 5, inches: 0, cloud: 10 },
};

function day(datetime, climate, weather, index) {
  const c = CLIMATE[climate];
  const sky = SKY[weather.kind];
  const high = c.high + weather.warm + (index % 3) - 1;
  const low = c.low + weather.warm - (index % 2);
  const prob = Math.min(
    100,
    Math.round(sky.prob * (climate === 'east' ? 0.6 : 1)),
  );
  const precip = +(sky.inches * c.wet).toFixed(2);
  const snowy = precip > 0 && high <= 35;
  const snow = snowy ? Math.round(precip * 12) : 0;
  const conditions = snowy
    ? 'Snow'
    : precip > 0
      ? 'Rain'
      : weather.kind === 'sun'
        ? 'Clear'
        : 'Partially cloudy';
  const hour = (h) => {
    // Coldest at dawn, warmest mid-afternoon
    const t =
      low + (high - low) * Math.max(0, Math.sin(((h - 7) / 14) * Math.PI));
    const wet = precip > 0 && (weather.kind === 'storm' || h % 4 < 2);
    return {
      datetime: `${String(h).padStart(2, '0')}:00:00`,
      temp: Math.round(t),
      feelslike: Math.round(t - weather.wind / 4),
      precipprob: wet ? prob : Math.round(prob / 4),
      precip: wet ? +(precip / 12).toFixed(2) : 0,
      cloudcover: sky.cloud,
      preciptype: wet ? [snowy ? 'snow' : 'rain'] : null,
      snow: wet && snowy ? +(snow / 12).toFixed(1) : 0,
      windspeed: weather.wind,
      windgust: Math.round(weather.wind * 1.6),
      icon: wet
        ? snowy
          ? 'snow'
          : 'rain'
        : weather.kind === 'sun'
          ? 'clear-day'
          : 'partly-cloudy-day',
      conditions,
      humidity: wet ? 92 : 70,
      uvindex: weather.kind === 'sun' && h > 10 && h < 15 ? 2 : 0,
      visibility: wet ? 3 : 10,
    };
  };
  return {
    datetime,
    tempmax: high,
    tempmin: low,
    feelslike: high - Math.round(weather.wind / 4),
    precipprob: prob,
    precip,
    cloudcover: sky.cloud,
    icon: snowy
      ? 'snow'
      : precip > 0
        ? 'rain'
        : weather.kind === 'sun'
          ? 'clear-day'
          : 'partly-cloudy-day',
    conditions,
    preciptype: precip > 0 ? [snowy ? 'snow' : 'rain'] : null,
    snow,
    windspeed: weather.wind,
    windgust: Math.round(weather.wind * 1.6),
    uvindex: weather.kind === 'sun' ? 2 : 1,
    visibility: precip > 0 ? 4 : 10,
    sunrise: '07:58:00',
    sunset: '16:29:00',
    moonphase: 0.55,
    hours: Array.from({ length: 24 }, (_, h) => hour(h)),
  };
}

export function landingForecast() {
  const dates = Array.from({ length: 10 }, (_, i) => isoDay(i));
  const passes = PLACES.filter((p) => p[5] === 'pass').map((p) => p[0]);
  const locations = PLACES.map(
    ([name, region, description, latitude, longitude]) => ({
      name,
      region,
      description,
      latitude,
      longitude,
      alertIds: passes.includes(name) ? ['landing-storm'] : [],
    }),
  );

  // The warning runs to tomorrow 4pm
  const ends = new Date();
  ends.setDate(ends.getDate() + 1);
  ends.setHours(16, 0, 0, 0);
  const onset = new Date();
  onset.setHours(onset.getHours() - 3, 0, 0, 0);

  return {
    dates,
    regions: {
      byId: Object.fromEntries(
        Object.entries(REGIONS).map(([name, description]) => [
          name,
          {
            name,
            description,
            locations: locations.filter((l) => l.region === name),
          },
        ]),
      ),
      allIds: Object.keys(REGIONS),
    },
    locations: {
      byId: Object.fromEntries(locations.map((l) => [l.name, l])),
      allIds: locations.map((l) => l.name),
    },
    forecasts: {
      byId: Object.fromEntries(
        PLACES.map(([name, , , , , climate], i) => [
          name,
          dates.map((d, j) => day(d, climate, WEEK[j], i + j)),
        ]),
      ),
    },
    alertsById: {
      'landing-storm': {
        id: 'landing-storm',
        event: 'Winter Storm Warning',
        headline: 'Winter Storm Warning issued by NWS Seattle WA',
        description:
          '* WHAT...Heavy snow expected. Total snow accumulations of 12 to 20 inches above 3000 feet. Winds gusting as high as 45 mph.\n\n' +
          '* WHERE...Cascades of King, Pierce and Snohomish Counties, including Stevens Pass, Paradise and Chinook Pass.\n\n' +
          '* WHEN...Until 4 PM PST tomorrow.\n\n' +
          '* IMPACTS...Travel could be very difficult to impossible. Expect chain requirements and possible closures on the passes.\n\n' +
          '* PRECAUTIONARY/PREPAREDNESS ACTIONS...If you must travel, keep an extra flashlight, food and water in your vehicle in case of an emergency.',
        link: 'https://www.weather.gov/sew/',
        onset: onset.toISOString(),
        onsetEpoch: Math.floor(onset.getTime() / 1000),
        ends: ends.toISOString(),
        endsEpoch: Math.floor(ends.getTime() / 1000),
      },
    },
    allAlertIds: ['landing-storm'],
  };
}
