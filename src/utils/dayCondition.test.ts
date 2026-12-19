import classify, {
  classifyCondition,
  type ConditionInput,
} from './dayCondition';

const dry: ConditionInput = {
  tempmax: 65,
  precip: 0,
  precipprob: 0,
  preciptype: null,
  snow: 0,
  cloudcover: 10,
};

describe('classifyCondition', () => {
  it('is sunny when dry with little cloud', () => {
    expect(classifyCondition(dry)).toBe('sunny');
  });

  it('is hot when sunny and the high is 80+', () => {
    expect(classifyCondition({ ...dry, tempmax: 85 })).toBe('hot');
  });

  it('is partly sunny with moderate cloud', () => {
    expect(classifyCondition({ ...dry, cloudcover: 45 })).toBe('partly-sunny');
  });

  it('is cloudy with heavy cloud', () => {
    expect(classifyCondition({ ...dry, cloudcover: 85 })).toBe('cloudy');
  });

  it('keeps provider fog / wind on dry days', () => {
    expect(classifyCondition({ ...dry, icon: 'fog' })).toBe('fog');
    expect(classifyCondition({ ...dry, icon: 'wind' })).toBe('wind');
  });

  it('ignores the provider icon when it is wet', () => {
    expect(
      classifyCondition({
        ...dry,
        icon: 'clear-day',
        precipprob: 80,
        precip: 0.3,
      }),
    ).toBe('rain');
  });

  it('is rain when rain is likely', () => {
    expect(
      classifyCondition({
        ...dry,
        precipprob: 60,
        precip: 0.1,
        preciptype: ['rain'],
      }),
    ).toBe('rain');
  });

  it('is rain when a large total is modeled even at a lower chance', () => {
    expect(classifyCondition({ ...dry, precipprob: 40, precip: 0.8 })).toBe(
      'rain',
    );
  });

  it('is showers when a high chance has only a trace amount', () => {
    expect(
      classifyCondition({
        ...dry,
        precipprob: 70,
        precip: 0.01,
        preciptype: ['rain'],
      }),
    ).toBe('showers');
  });

  it('is showers when the chance is 25-49%', () => {
    expect(classifyCondition({ ...dry, precipprob: 30, precip: 0 })).toBe(
      'showers',
    );
  });

  it('is snow when snow accumulates', () => {
    expect(
      classifyCondition({
        ...dry,
        tempmax: 40,
        precipprob: 70,
        precip: 0.5,
        snow: 2,
      }),
    ).toBe('snow');
  });

  it('is snow when precip type is snow and it is cold', () => {
    expect(
      classifyCondition({
        ...dry,
        tempmax: 30,
        precipprob: 70,
        precip: 0.2,
        preciptype: ['snow'],
      }),
    ).toBe('snow');
  });

  it('is mixed when it snows but the high is above freezing and rain is in the mix', () => {
    expect(
      classifyCondition({
        ...dry,
        tempmax: 38,
        precipprob: 80,
        precip: 0.6,
        snow: 1,
        preciptype: ['rain', 'snow'],
      }),
    ).toBe('mixed');
  });

  it('is snow showers when snow is possible but not likely', () => {
    expect(
      classifyCondition({
        ...dry,
        tempmax: 30,
        precipprob: 35,
        precip: 0.01,
        preciptype: ['snow'],
      }),
    ).toBe('snow-showers');
  });

  it('works on hourly data that has temp instead of tempmax', () => {
    expect(
      classifyCondition({
        temp: 28,
        precip: 0.1,
        precipprob: 90,
        preciptype: ['snow'],
        snow: 0.4,
        cloudcover: 100,
      }),
    ).toBe('snow');
  });
});

// Real days from the production forecast that the old icon logic got wrong
describe('classifyCondition on real forecast days', () => {
  it('Snoqualmie Pass: provider said fog, 1.21" precip and 6" snow -> snow', () => {
    expect(
      classifyCondition({
        icon: 'fog',
        tempmax: 36,
        precip: 1.21,
        precipprob: 48,
        preciptype: ['rain', 'snow'],
        snow: 6,
        cloudcover: 96,
      }),
    ).toBe('snow');
  });

  it('Snoqualmie Pass: 84% / 1.05" / 8.1" snow, high 33 -> snow', () => {
    expect(
      classifyCondition({
        icon: 'snow',
        tempmax: 33,
        precip: 1.053,
        precipprob: 84,
        preciptype: ['rain', 'snow'],
        snow: 8.1,
        cloudcover: 99,
      }),
    ).toBe('snow');
  });

  it('Seattle: provider said partly cloudy, 45% / 0.44" -> showers', () => {
    expect(
      classifyCondition({
        icon: 'partly-cloudy-day',
        tempmax: 47,
        precip: 0.436,
        precipprob: 45,
        preciptype: ['rain'],
        snow: 0,
        cloudcover: 85,
      }),
    ).toBe('showers');
  });

  it('Seattle: 74% / 0.6" -> rain', () => {
    expect(
      classifyCondition({
        icon: 'rain',
        tempmax: 47,
        precip: 0.601,
        precipprob: 74,
        preciptype: ['rain'],
        snow: 0,
        cloudcover: 89,
      }),
    ).toBe('rain');
  });
});

describe('classify', () => {
  it('returns glyph + color classes and a label', () => {
    const r = classify({ ...dry, precipprob: 80, precip: 0.4 });
    expect(r.condition).toBe('rain');
    expect(r.iconClass).toBe('wi weather-icon wi-rain cond cond-rain');
    expect(r.label).toBe('Rain likely');
    expect(r.shortLabel).toBe('Rain');
  });
});

describe('after dark', () => {
  const clear = { temp: 85, precip: 0, precipprob: 0, cloudcover: 5 };

  it('has no sun in the icon or the label', () => {
    const night = classify({ ...clear, isNight: true });
    expect(night.iconClass).toContain('wi-night-clear');
    expect(night.shortLabel).toBe('Clear');
    expect(classify(clear).shortLabel).toBe('Hot');
  });

  it('puts possible thunderstorms above everything else', () => {
    expect(classify({ ...clear, thunder: true }).shortLabel).toBe('Storms');
  });
});
