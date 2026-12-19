import type {
  NearbyForecast,
  NearbyHour,
} from '../features/nearby/nearbyForecast';
import classify from './dayCondition';
import {
  duration,
  headline,
  hourCondition,
  isNightAt,
  stepLabel,
  timeline,
  tonight,
  wetSpells,
} from './nowcast';

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
// A Friday, 3pm
const NOW = new Date(2026, 11, 18, 15, 0).getTime();

interface Options {
  /** Liquid in the 15 minutes from `t` minutes after NOW */
  rain?: (t: number) => number;
  snow?: boolean;
  hour?: (t: number) => Partial<NearbyHour>;
}

function forecast({ rain = () => 0, snow = false, hour }: Options = {}) {
  const at = (t: number, precip: number) => ({
    start: NOW + t * MIN,
    temp: snow ? 30 : 45,
    feelsLike: 40,
    precip,
    snow: snow ? precip * 7 : 0,
    wind: 5,
    gust: 10,
  });
  const hours = Array.from({ length: 50 }, (_, i) => {
    const t = i * 60;
    const total = [0, 15, 30, 45].reduce((sum, k) => sum + rain(t + k), 0);
    return {
      ...at(t, total),
      precipProb: total ? 80 : 5,
      cloudCover: 80,
      freezingLevel: 4000,
      fog: false,
      thunder: false,
      ...hour?.(t),
    };
  });
  const day = (n: number, h: number) =>
    new Date(2026, 11, 18 + n, h, 0).getTime();
  return {
    latitude: 47.42,
    longitude: -121.41,
    elevationFt: 3028,
    steps: Array.from({ length: 104 }, (_, i) => at(i * 15, rain(i * 15))),
    hours,
    sunrises: [day(0, 8), day(1, 8), day(2, 8)],
    sunsets: [day(0, 16), day(1, 16), day(2, 16)],
    fetchedAt: NOW,
    alerts: null,
  } as NearbyForecast;
}

const between =
  (from: number, to: number, amount = 0.03) =>
  (t: number) =>
    t >= from && t < to ? amount : 0;

describe('headline', () => {
  it('says how long the rain lasts, and when the next is due', () => {
    const f = forecast({
      rain: (t) => between(0, 90)(t) + between(360, 600)(t),
    });
    expect(headline(f, NOW)).toEqual({
      title: 'Rain for about 90 min',
      detail: 'Then dry until about 9pm. Around 0.2 inches.',
    });
  });

  it('counts down to rain within two hours', () => {
    const f = forecast({ rain: between(45, 105) });
    expect(headline(f, NOW)).toEqual({
      title: 'Rain in about 45 min',
      detail: 'Until about 4:45pm. Around 0.1 inches.',
    });
    expect(headline(f, NOW + 20 * MIN)?.title).toBe('Rain in about 25 min');
  });

  it('gives a time, not a countdown, further out', () => {
    const f = forecast({ rain: between(240, 300) });
    expect(headline(f, NOW)?.title).toBe('Dry until about 7pm');
    expect(headline(f, NOW)?.detail).toMatch(/^Then rain until about 8pm\./);
  });

  it('names the part of the day beyond six hours, across midnight', () => {
    const late = forecast({ rain: between(420, 660) });
    expect(headline(late, NOW)).toMatchObject({
      title: 'Rain tonight',
      detail: expect.stringMatching(/^From about 10pm until about 2am\./),
    });
    const afterMidnight = forecast({ rain: between(600, 720) });
    expect(headline(afterMidnight, NOW)?.title).toBe('Rain tonight');
    const morning = forecast({ rain: between(1080, 1200) });
    expect(headline(morning, NOW)?.title).toBe('Rain tomorrow morning');
    expect(headline(morning, NOW)?.detail).toContain('11am Saturday');
  });

  it('talks about snow in inches of snow', () => {
    const f = forecast({ rain: between(30, 1080, 0.015), snow: true });
    expect(headline(f, NOW)).toEqual({
      title: 'Snow in about 30 min',
      detail: 'Until about 9am Saturday. Around 7 inches.',
    });
  });

  it('is dry for a day', () => {
    expect(headline(forecast(), NOW)?.title).toBe(
      'No rain or snow for 24 hours',
    );
  });

  it('is only probably dry when other models see a chance', () => {
    const f = forecast({
      hour: (t) => (t === 120 ? { precipProb: 40 } : {}),
    });
    expect(headline(f, NOW)).toEqual({
      title: 'Probably dry for 24 hours',
      detail: '40% chance of rain or snow around 5pm.',
    });
  });

  it('mentions a fair chance ahead of the rain it expects', () => {
    const f = forecast({
      rain: between(660, 900),
      hour: (t) => (t === 60 ? { precipProb: 52 } : {}),
    });
    expect(headline(f, NOW)?.title).toBe('Rain tonight');
    expect(headline(f, NOW)?.detail).toContain(
      '52% chance of some before then.',
    );
  });

  it('puts a storm first', () => {
    const f = forecast({
      rain: between(120, 180, 0.1),
      hour: (t) => ({ thunder: t === 120 }),
    });
    expect(headline(f, NOW)).toEqual({
      title: 'Thunderstorms possible around 5pm',
      detail: 'Dry for about 2 hours.',
    });
  });

  it('drops the minutes from an old forecast, and stays right', () => {
    const f = forecast({ rain: between(240, 300) });
    const words = headline(f, NOW + 3.5 * HOUR);
    expect(words?.title).toBe('Dry until about 7pm');
  });

  it('has nothing to say once the forecast has run out', () => {
    expect(headline(forecast(), NOW + 60 * HOUR)).toBeNull();
  });
});

describe('wetSpells', () => {
  it('joins spells across a flicker, not across a real break', () => {
    const flicker = forecast({
      rain: (t) => between(0, 60)(t) + between(90, 150)(t),
    });
    expect(wetSpells(timeline(flicker, NOW))).toHaveLength(1);
    const apart = forecast({
      rain: (t) => between(0, 60)(t) + between(120, 180)(t),
    });
    expect(wetSpells(timeline(apart, NOW))).toHaveLength(2);
  });

  it('joins across longer breaks far ahead', () => {
    const f = forecast({
      rain: (t) => between(720, 780)(t) + between(840, 900)(t),
    });
    expect(wetSpells(timeline(f, NOW))).toHaveLength(1);
  });

  it('ignores a single trace step', () => {
    const f = forecast({ rain: between(60, 75, 0.004) });
    expect(wetSpells(timeline(f, NOW))).toEqual([]);
  });
});

describe('timeline', () => {
  it('covers 24 hours from the current quarter hour', () => {
    const steps = timeline(forecast(), NOW + 7 * MIN);
    expect(steps[0].start).toBe(NOW);
    expect(steps.length).toBeGreaterThanOrEqual(96);
  });

  it('fills in from the hours when the steps run out', () => {
    const later = NOW + 10 * HOUR;
    const steps = timeline(forecast(), later);
    expect(steps[steps.length - 1].start).toBeGreaterThan(later + 23.5 * HOUR);
    expect(new Set(steps.map((s) => s.start)).size).toBe(steps.length);
  });
});

describe('tonight', () => {
  it('covers sunset to sunrise', () => {
    const f = forecast({
      rain: between(300, 480),
      hour: (t) => ({
        temp: t === 720 ? 31 : 40,
        gust: t === 360 ? 32 : 10,
        freezingLevel: t > 600 ? 1400 : 4100,
      }),
    });
    expect(tonight(f, NOW)?.facts).toEqual([
      { label: 'Low', value: '31° around 3am' },
      { label: 'Rain or snow', value: 'Rain 8pm to 11pm' },
      { label: 'Strongest gust', value: '32 mph around 9pm' },
      { label: 'Freezing level', value: '4,100 ft, down to 1,400 ft' },
    ]);
  });

  it('is what is left of this night after midnight', () => {
    const night = tonight(forecast(), NOW + 11 * HOUR);
    expect(night?.end).toBe(new Date(2026, 11, 19, 8).getTime());
    expect(night?.start).toBe(NOW + 11 * HOUR);
  });
});

it('knows day from night', () => {
  const f = forecast();
  expect(isNightAt(f, NOW)).toBe(false);
  expect(isNightAt(f, NOW + 4 * HOUR)).toBe(true);
  expect(isNightAt(f, NOW - 10 * HOUR)).toBe(true);
  expect(isNightAt(f, NOW + 20 * HOUR)).toBe(false);
});

it('keeps the model’s snow as snow at 35°', () => {
  const f = forecast();
  const hour = { ...f.hours[0], temp: 35, precip: 0.06, snow: 0.4 };
  const input = hourCondition(f, { ...hour, precipProb: 80 });
  expect(classify(input).shortLabel).toBe('Snow');
});

it.each([
  [0, 'Dry'],
  [0.01, 'Light rain'],
  [0.04, 'Rain'],
  [0.1, 'Heavy rain'],
])('calls %s inches in 15 minutes "%s"', (precip, label) => {
  const step = { start: NOW, precip, snow: 0, temp: 50, gust: 5 };
  expect(stepLabel({ ...step, estimated: false })).toBe(label);
});

it.each([
  [2, '5 min'],
  [38, '40 min'],
  [62, '60 min'],
  [92, '90 min'],
  [150, '2½ hours'],
])('rounds %s min to "%s"', (min, text) => {
  expect(duration(min * MIN)).toBe(text);
});
