import { hikeScore, hikeScoreTooltip } from './hikeScore';

const day = (overrides = {}) => ({
  tempmax: 68,
  precip: 0,
  precipprob: 0,
  cloudcover: 10,
  windspeed: 5,
  windgust: 10,
  visibility: 10,
  ...overrides,
});

describe('hikeScore', () => {
  it('rates a dry, mild, calm day as great with no reasons', () => {
    expect(hikeScore(day())).toEqual({
      score: 100,
      rating: 'great',
      reasons: [],
    });
  });

  it('takes 40 for likely rain, matching the icon rules', () => {
    const r = hikeScore(day({ precipprob: 74, precip: 0.6 }));
    expect(r.score).toBe(60);
    expect(r.rating).toBe('fair');
    expect(r.reasons).toEqual(['Rain likely (-40)']);
  });

  it('takes 20 for a chance of showers and 5 for a slight chance', () => {
    expect(hikeScore(day({ precipprob: 45, precip: 0.01 })).score).toBe(80);
    expect(hikeScore(day({ precipprob: 15, precip: 0 })).score).toBe(95);
  });

  it('rates a cold snowy day as poor', () => {
    // Snoqualmie Pass: 84%, 1.05", 8" snow, high 33
    const r = hikeScore(
      day({ tempmax: 33, precipprob: 84, precip: 1.05, snow: 8.1 }),
    );
    expect(r.score).toBe(40);
    expect(r.rating).toBe('poor');
    expect(r.reasons).toEqual(['Snow likely (-40)', 'Cold, high 33° (-20)']);
  });

  it('penalizes heat', () => {
    expect(hikeScore(day({ tempmax: 90 })).score).toBe(85);
    expect(hikeScore(day({ tempmax: 100 })).score).toBe(70);
  });

  it('uses gusts or sustained wind, whichever is worse', () => {
    expect(hikeScore(day({ windgust: 32 })).score).toBe(90);
    expect(hikeScore(day({ windspeed: 26, windgust: 20 })).score).toBe(75);
  });

  it('penalizes low visibility only when it is known', () => {
    expect(hikeScore(day({ visibility: 2 })).score).toBe(85);
    expect(hikeScore(day({ visibility: undefined })).score).toBe(100);
  });

  it('never goes below 0', () => {
    const r = hikeScore(
      day({
        tempmax: 10,
        precipprob: 90,
        precip: 2,
        snow: 10,
        windgust: 60,
        visibility: 1,
      }),
    );
    expect(r.score).toBe(0);
  });

  it('uses the feels-like high for wind chill and heat index', () => {
    const at = (h: number, feelslike: number) => ({
      datetime: `${h}:00:00`,
      feelslike,
    });
    // High 38 is "Chilly", but wind makes it feel like 29: "Cold"
    const cold = hikeScore(day({ tempmax: 38, hours: [at(13, 29)] }));
    expect(cold.score).toBe(80);
    expect(cold.reasons).toEqual(['Cold, feels 29° (-20)']);
    // Humid 88 feels like 97: "Very hot"
    expect(
      hikeScore(day({ tempmax: 88, hours: [at(15, 97)] })).reasons,
    ).toEqual(['Very hot, feels 97° (-30)']);
    // Within 5° of the high: the high decides
    expect(
      hikeScore(day({ tempmax: 38, hours: [at(13, 34)] })).reasons,
    ).toEqual(['Chilly, high 38° (-10)']);
  });

  it('builds a tooltip', () => {
    expect(hikeScoreTooltip(hikeScore(day()))).toBe(
      'Hiking: Great (100/100)\nNo concerns',
    );
  });
});
