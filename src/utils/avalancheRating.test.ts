// rateHike and its words, on NWAC's real zones, bands and forecasts (saved
// 2026-12-23, src/api/__fixtures__/avalanche) and WTA's real hikes. The
// forecast is Thursday 2026-12-24's: West Slopes Central 3/3/4 (lower,
// middle, upper), then 2/3/3; Snoqualmie Pass 3/3/3, then 2/3/3.
import {
  clearAvalancheCache,
  fetchAvalancheDetail,
  fetchAvalancheZones,
  fetchZoneBands,
} from '../api/avalanche';
import fetchWithRetries from '../api/retry';
import center from '../api/__fixtures__/avalanche/center-NWAC.json';
import mapLayer from '../api/__fixtures__/avalanche/map-layer-NWAC.json';
import snoqualmieBody from '../api/__fixtures__/avalanche/forecast-3028.json';
import westCentralBody from '../api/__fixtures__/avalanche/forecast-3022.json';
import olympicsBody from '../api/__fixtures__/avalanche/forecast-3020.json';
import type { Trail } from '../interfaces/TripReportInterface';
import {
  expiredWords,
  hikeLineWords,
  hikeReasons,
  rateHike,
  slopeWords,
  unratedWords,
  type AvalancheDetail,
  type AvalancheZone,
  type HikeRating,
  type TrailRating,
  type ZoneBands,
} from './avalanche';

vi.mock('../api/retry', () => ({ default: vi.fn() }));

const SNOQUALMIE = 3028;
const WEST_CENTRAL = 3022;
const OLYMPICS = 3020;

// WTA's hikes (trailhead, Highest Point, Elevation Gain)
const mountSi: Trail = {
  slug: 'mount-si',
  name: 'Mount Si',
  lat: 47.4879799075,
  lon: -121.723121166,
  topFt: 3900,
  gainFt: 3150,
};
const mailbox: Trail = {
  slug: 'mailbox-peak',
  name: 'Mailbox Peak',
  lat: 47.4674903,
  lon: -121.674803,
  topFt: 4822,
  gainFt: 4000,
};
const bridalVeil: Trail = {
  slug: 'bridal-veil-falls',
  name: 'Bridal Veil Falls',
  lat: 47.8091924291,
  lon: -121.573974788,
  topFt: 1600,
  gainFt: 1000,
};
const bigFour: Trail = {
  slug: 'big-four-ice-caves',
  name: 'Big Four Ice Caves',
  lat: 48.0659166667,
  lon: -121.510733333,
  topFt: 1938,
  gainFt: 220,
};
const salmoPriest: Trail = {
  slug: 'salmo-priest-loop',
  name: 'Salmo-Priest Loop',
  lat: 48.95,
  lon: -117.07,
  topFt: 6000,
  gainFt: 3000,
};
const hurricaneHill: Trail = {
  slug: 'hurricane-hill',
  name: 'Hurricane Hill',
  lat: 47.9764,
  lon: -123.5182,
  topFt: 5757,
  gainFt: 700,
};

// Thursday 9am, local; the forecast runs out Thursday 6pm
const now = new Date(2026, 11, 24, 9);
const expires = new Date(2026, 11, 24, 18).toISOString();

let zones: AvalancheZone[];
let bands: Map<number, ZoneBands>;
let forecasts: Map<number, AvalancheDetail>;

beforeEach(async () => {
  clearAvalancheCache();
  const bodies: Record<string, unknown> = {
    'map-layer': mapLayer,
    'avalanche-center': center,
    [`zone_id=${SNOQUALMIE}`]: snoqualmieBody,
    [`zone_id=${WEST_CENTRAL}`]: westCentralBody,
    [`zone_id=${OLYMPICS}`]: olympicsBody,
  };
  vi.mocked(fetchWithRetries).mockImplementation(async (url) => {
    const key = Object.keys(bodies).find((k) => String(url).includes(k));
    return new Response(JSON.stringify(key ? bodies[key] : {}));
  });
  zones = await fetchAvalancheZones();
  bands = await fetchZoneBands();
  forecasts = new Map();
  for (const id of [SNOQUALMIE, WEST_CENTRAL, OLYMPICS]) {
    forecasts.set(id, { ...(await fetchAvalancheDetail(id)), expires });
  }
});

const rate = (trails: Trail[] | undefined, at = now) =>
  rateHike(trails, zones, bands, forecasts, at, {});

function rated(r: HikeRating): Extract<HikeRating, { kind: 'rated' }> {
  if (r.kind !== 'rated') throw new Error(`Expected a rating, got ${r.kind}`);
  return r;
}

const reasonsText = (r: TrailRating) =>
  hikeReasons(r).map(({ label, text }) => `${label}: ${text}`);

describe('rateHike', () => {
  it('Mount Si: only the lower band, 3 Considerable, Friday differs', () => {
    const { worst, trails } = rated(rate([mountSi]));
    expect(trails).toEqual([worst]);
    expect(worst.zone.name).toBe('West Slopes Central');
    expect(worst.startFt).toBe(750);
    expect(worst.bands).toEqual(['lower']);
    expect(worst.level).toBe(3);
    expect(worst.higher).toEqual({ band: 'upper', level: 4 });
    expect(worst.next).toBe(2);
    expect(hikeLineWords(worst, false)).toBe(
      'on steep open slopes up to 3,900 ft today',
    );
    expect(reasonsText(worst)).toEqual([
      "Zone: West Slopes Central · Thursday's forecast",
      'Elevation: about 750 ft to 3,900 ft, so only the lower band (2,500–4,500 ft)',
      'Danger there: 3 Considerable (4 High in the upper band, out of reach)',
      'Problem: wind slab, very likely, size 1.5–2.5, on all slopes',
      'Friday: 2 Moderate at these elevations',
    ]);
  });

  it('Mailbox Peak: the lower and middle bands of Snoqualmie Pass', () => {
    const { worst } = rated(rate([mailbox]));
    expect(worst.zone.name).toBe('Snoqualmie Pass');
    expect(worst.bands).toEqual(['lower', 'middle']);
    expect(worst.level).toBe(3);
    // 3 in the upper band too: not more dangerous, so not named
    expect(worst.higher).toBeUndefined();
    // Friday: 2 below, 3 near treeline: still 3 here
    expect(worst.next).toBeUndefined();
    expect(reasonsText(worst)[1]).toBe(
      'Elevation: about 800 ft to 4,822 ft, so the lower and middle bands (2,500–5,500 ft)',
    );
  });

  it('a trail with a terrain entry names its class, and why', () => {
    const oldTrail = { ...mailbox, slug: 'mailbox-peak-old-trail' };
    // The real terrain file (rate() passes none)
    const { worst } = rated(rateHike([oldTrail], zones, bands, forecasts, now));
    expect(hikeLineWords(worst, false)).toBe(
      'on steep open slopes up to 4,822 ft today · Challenging terrain',
    );
    expect(reasonsText(worst)).toContain(
      'Terrain: Challenging (ATES). Wind-loaded slopes beside the upper ridge have slid',
    );
    // Without one: the wording for unknown terrain, no Terrain line
    const plain = rated(rateHike([mailbox], zones, bands, forecasts, now));
    expect(hikeLineWords(plain.worst, false)).toBe(
      'on steep open slopes up to 4,822 ft today',
    );
    expect(reasonsText(plain.worst).some((t) => t.startsWith('Terrain'))).toBe(
      false,
    );
  });

  it('Bridal Veil Falls: below every band, nothing', () => {
    expect(rate([bridalVeil])).toEqual({ kind: 'none' });
  });

  it('a trail below every band that crosses avalanche paths: the lower band', () => {
    expect(rate([bigFour]).kind).toBe('none');
    const r = rated(
      rateHike([bigFour], zones, bands, forecasts, now, {
        'big-four-ice-caves': { ates: 'challenging', note: 'Under chutes' },
      }),
    );
    expect(r.worst.belowBands).toBe(true);
    expect(r.worst.level).toBe(3);
    expect(hikeLineWords(r.worst, false)).toBe(
      'where avalanche paths cross the trail today · Challenging terrain',
    );
    expect(reasonsText(r.worst)).toContain(
      'Terrain: Challenging (ATES). Under chutes',
    );
    // Simple terrain below every band is still nothing
    expect(
      rateHike([bigFour], zones, bands, forecasts, now, {
        'big-four-ice-caves': { ates: 'simple', note: '' },
      }).kind,
    ).toBe('none');
  });

  it('Salmo-Priest: no zone, nothing', () => {
    expect(rate([salmoPriest])).toEqual({ kind: 'none' });
  });

  it('no trails, or trails not looked up yet: nothing', () => {
    expect(rate([])).toEqual({ kind: 'none' });
    expect(rate(undefined)).toEqual({ kind: 'none' });
  });

  it('a zone off season: nothing', () => {
    zones = zones.map((z) =>
      z.id === WEST_CENTRAL ? { ...z, offSeason: true } : z,
    );
    expect(rate([mountSi])).toEqual({ kind: 'none' });
  });

  it('a zone without a loaded forecast: nothing', () => {
    forecasts.delete(WEST_CENTRAL);
    expect(rate([mountSi])).toEqual({ kind: 'none' });
  });

  it('the Olympics on an unrated day', () => {
    const r = rate([hurricaneHill]);
    expect(r).toMatchObject({ kind: 'unrated', dayWord: 'today' });
    if (r.kind === 'unrated') {
      expect(unratedWords(r.zone, r.dayWord)).toBe(
        'No avalanche rating today · Olympics',
      );
    }
  });

  it('a zone with no band elevations: its highest danger, no elevation', () => {
    bands.delete(WEST_CENTRAL);
    const { worst } = rated(rate([mountSi]));
    expect(worst.level).toBe(4);
    expect(worst.bands).toEqual([]);
    expect(hikeLineWords(worst, false)).toBe('on steep open slopes today');
    expect(reasonsText(worst).slice(1, 3)).toEqual([
      'Elevation: about 750 ft to 3,900 ft; NWAC gives no band elevations for this zone',
      "Danger: 4 High, the zone's highest",
    ]);
  });

  it('two trails in different zones: the worse wins, both have reasons', () => {
    // Mount Si reaches 3; a summit to 6,000 ft at Mount Si reaches 4
    const high = { ...mountSi, slug: 'high', name: 'High Point', topFt: 6000 };
    const r = rated(rate([mailbox, high]));
    expect(r.worst.trail.name).toBe('High Point');
    expect(r.worst.level).toBe(4);
    expect(r.trails.map((t) => t.trail.name)).toEqual([
      'Mailbox Peak',
      'High Point',
    ]);
    expect(hikeLineWords(r.worst, true)).toBe(
      'on steep open slopes up to 6,000 ft on High Point today',
    );
  });

  it('the first of equally dangerous trails', () => {
    expect(rated(rate([mountSi, mailbox])).worst.trail.name).toBe('Mount Si');
  });

  it('an expired forecast never shows as current', () => {
    const r = rate([mountSi], new Date(2026, 11, 24, 19));
    expect(r).toEqual({ kind: 'expired', expired: new Date(expires) });
    if (r.kind === 'expired') {
      expect(expiredWords(r.expired)).toBe(
        'Avalanche forecast expired Thu 6pm',
      );
    }
  });

  it('names the forecast day: tomorrow the evening before, else the weekday', () => {
    const evening = new Date(2026, 11, 23, 19);
    expect(hikeLineWords(rated(rate([mountSi], evening)).worst, false)).toBe(
      'on steep open slopes up to 3,900 ft tomorrow',
    );
    const early = new Date(2026, 11, 22, 19);
    expect(hikeLineWords(rated(rate([mountSi], early)).worst, false)).toBe(
      'on steep open slopes up to 3,900 ft on Thursday',
    );
  });

  it('a gain larger than the high point: trailhead at 0, no crash', () => {
    const odd = { ...mountSi, gainFt: 5000 };
    expect(rated(rate([odd])).worst.startFt).toBe(0);
  });

  it('a trailhead above the lower band leaves it out', () => {
    const high = { ...mountSi, topFt: 6000, gainFt: 1000 }; // 5,000 to 6,000
    expect(rated(rate([high])).worst.bands).toEqual(['middle', 'upper']);
  });

  it('only problems listed for the bands reached, on their slopes', () => {
    const detail = forecasts.get(WEST_CENTRAL)!;
    forecasts.set(WEST_CENTRAL, {
      ...detail,
      problems: [
        {
          name: 'Persistent Slab',
          likelihood: 'possible',
          size: ['2', '2'],
          locations: [
            { direction: 'N', band: 'lower' },
            { direction: 'NE', band: 'lower' },
            { direction: 'E', band: 'upper' },
          ],
        },
        {
          name: 'Cornice',
          likelihood: 'likely',
          size: ['1', '2'],
          locations: [{ direction: 'E', band: 'upper' }],
        },
      ],
    });
    const { worst } = rated(rate([mountSi]));
    expect(reasonsText(worst).filter((t) => t.startsWith('Problem'))).toEqual([
      'Problem: persistent slab, possible, size 2, on N–NE slopes',
    ]);
  });
});

describe('rateHike: slopes above the route (terrain job)', () => {
  // Snow Lake's real result (staging, 2026-12-24), on Mailbox's trailhead so
  // it is in Snoqualmie Pass, where the storm slab is on all slopes
  const snowLakeTerrain = {
    lengthMi: 3.6,
    along: ['Snow Lake Trail', 'Rock Creek Trail'],
    exposure: {
      exposedMi: 2.63,
      exposedShare: 0.74,
      crossesMi: 0.14,
      startHa: 40.8,
      startHaByAspect: {
        N: 0.2,
        NE: 1.4,
        E: 6.1,
        SE: 6.1,
        S: 16.3,
        SW: 8.8,
        W: 1.6,
        NW: 0.4,
      },
      startFt: [3564, 6232] as [number, number],
    },
  };
  const withSlopes = { ...mailbox, terrain: snowLakeTerrain };

  it('names the ways the open slopes mainly face, and the problems on them', () => {
    const { worst } = rated(rate([withSlopes]));
    // Over 1 ha and a tenth of the total: E, SE, S, SW (not NE, W)
    expect(worst.slopes?.faces).toEqual(['E', 'SE', 'S', 'SW']);
    const text = reasonsText(worst);
    expect(text).toContain(
      'Slopes: Open steep E–SW slopes rise above this route, about 3,550–6,250 ft; the trail crosses them for about 0.1 mi. Worked out from maps along Snow Lake Trail, Rock Creek Trail (3.6 mi); it can miss some.',
    );
    // After the danger, before the problems
    expect(text.findIndex((t) => t.startsWith('Slopes'))).toBe(
      text.findIndex((t) => t.startsWith('Problem')) - 1,
    );
    const problem = text.find((t) => t.startsWith('Problem: storm slab'));
    expect(problem).toMatch(
      /on all slopes; open E–SW slopes lie above this route$/,
    );
  });

  it('changes neither the danger nor the line', () => {
    const plain = rated(rate([mailbox])).worst;
    const { worst } = rated(rate([withSlopes]));
    expect(worst.level).toBe(plain.level);
    expect(hikeLineWords(worst, false)).toBe(hikeLineWords(plain, false));
  });

  it('says nothing of a problem on other slopes', () => {
    const detail = forecasts.get(SNOQUALMIE)!;
    forecasts.set(SNOQUALMIE, {
      ...detail,
      problems: [
        {
          name: 'Wind Slab',
          likelihood: 'possible',
          size: ['1', '2'],
          locations: [
            { direction: 'N', band: 'middle' },
            { direction: 'NE', band: 'middle' },
            { direction: 'SE', band: 'middle' },
          ],
        },
      ],
    });
    const text = reasonsText(rated(rate([withSlopes])).worst);
    expect(text.filter((t) => t.startsWith('Problem'))).toEqual([
      'Problem: wind slab, possible, size 1–2, on N, NE and SE slopes; open SE slopes lie above this route',
    ]);
    forecasts.set(SNOQUALMIE, {
      ...detail,
      problems: [
        {
          ...detail.problems[0],
          locations: [{ direction: 'N', band: 'lower' }],
        },
      ],
    });
    const none = reasonsText(rated(rate([withSlopes])).worst);
    expect(none.find((t) => t.startsWith('Problem'))).not.toMatch(/above/);
  });

  it('nothing when little or nothing was found, or not worked out', () => {
    // Mount Si's real result: 0.5 ha, no direction over 1 ha
    const si = {
      ...mountSi,
      terrain: {
        lengthMi: 3.7,
        along: ['Mount Si Trail'],
        exposure: {
          exposedMi: 0.69,
          exposedShare: 0.19,
          crossesMi: 0,
          startHa: 0.5,
          startHaByAspect: { SE: 0.2, SW: 0.2, S: 0.1 },
          startFt: [3905, 4173] as [number, number],
        },
      },
    };
    const noExposure = { ...mailbox, terrain: { lengthMi: 9, along: [] } };
    for (const trail of [si, noExposure]) {
      const { worst } = rated(rate([trail]));
      expect(worst.slopes).toBeUndefined();
      const text = reasonsText(worst);
      expect(text.some((t) => t.startsWith('Slopes'))).toBe(false);
      expect(text.some((t) => t.includes('above this route'))).toBe(false);
    }
  });

  it('a route without named trails, and no crossing', () => {
    const t = {
      ...mailbox,
      terrain: {
        ...snowLakeTerrain,
        along: [],
        exposure: { ...snowLakeTerrain.exposure, crossesMi: 0.04 },
      },
    };
    expect(reasonsText(rated(rate([t])).worst)).toContain(
      'Slopes: Open steep E–SW slopes rise above this route, about 3,550–6,250 ft. Worked out from maps along the route (3.6 mi); it can miss some.',
    );
  });
});

describe('slopeWords', () => {
  it('all eight', () => {
    expect(slopeWords(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'])).toBe(
      'all slopes',
    );
  });

  it('a run of neighbours, in any order', () => {
    expect(slopeWords(['E', 'N', 'NE'])).toBe('N–E slopes');
    expect(slopeWords(['S', 'SE'])).toBe('SE–S slopes');
  });

  it('a run past north', () => {
    expect(slopeWords(['NE', 'NW', 'N'])).toBe('NW–NE slopes');
    expect(slopeWords(['W', 'NW', 'N', 'NE', 'E', 'SE', 'S'])).toBe(
      'W–S slopes',
    );
  });

  it('a scattered set', () => {
    expect(slopeWords(['W', 'N', 'NE'])).toBe('N, NE and W slopes');
    expect(slopeWords(['N', 'NE', 'S'])).toBe('N, NE and S slopes');
    expect(slopeWords(['E', 'W'])).toBe('E and W slopes');
  });

  it('one, none, and repeats', () => {
    expect(slopeWords(['N', 'N'])).toBe('N slopes');
    expect(slopeWords([])).toBe('');
  });
});
