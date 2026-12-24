import type { PassCondition } from '../interfaces/PassConditionInterface';
import {
  passShortLabel,
  passReopening,
  passShortName,
  passStatus,
  reopeningDate,
} from './passStatus';

// Texts as WSDOT wrote them on 2026-12-15
const pass = (roadCondition: string, ...texts: string[]): PassCondition => ({
  id: 10,
  name: 'Stevens Pass US 2',
  elevationFt: 4061,
  temperatureF: 24,
  weather: '',
  roadCondition,
  restrictions: texts.map((text, i) => ({
    direction: i ? 'Westbound' : 'Eastbound',
    text,
  })),
  travelAdvisory: true,
  updatedAt: null,
});

it('closed for the season or winter is muted, not an alert', () => {
  expect(
    passStatus(
      pass(
        'SR 410 Chinook Pass is closed for the season due to adverse conditions.',
        'Closed for the season',
      ),
    ),
  ).toEqual({ level: 'seasonal', label: 'Closed for winter', isAlert: false });
  expect(
    passStatus(
      pass('SR 20 North Cascades Highway is closed for the winter from …'),
    ).level,
  ).toBe('seasonal');
  expect(
    passStatus(pass('Reports have ended for this season.', 'No restrictions')),
  ).toMatchObject({ label: 'No reports this season', isAlert: false });
});

it('a closure now is an alert', () => {
  expect(
    passStatus(pass('Compact snow', 'Pass Closed', 'Pass Closed')),
  ).toEqual({ level: 'closed', label: 'Closed', isAlert: true });
  expect(
    passStatus(
      pass('Eastbound lanes closed at milepost 47 due to a collision.'),
    ).isAlert,
  ).toBe(true);
});

it('chains for cars are an alert; chains for trucks are not', () => {
  expect(
    passStatus(
      pass(
        'Compact snow and ice.',
        'Chains are required on all vehicles except all wheel drive.',
      ),
    ),
  ).toEqual({
    level: 'chains',
    label: 'Chains required',
    note: 'except AWD/4WD',
    isAlert: true,
  });
  expect(
    passStatus(
      pass(
        'Bare and wet, with compacted snow and ice in places.',
        'Traction Tires Required, Chains required on Vehicles over 10,000 gross vehicle weight.  Oversize Vehicles Prohibited.',
      ),
    ),
  ).toEqual({
    level: 'traction',
    label: 'Traction tires required',
    isAlert: false,
  });
});

it('reads chains required in its different wordings', () => {
  [
    'Chains Required',
    'Chains required.',
    'Chains are required on all vehicles except all wheel drive.',
    'Traction tires required, chain required on all vehicles',
    'Oversize Vehicles Prohibited. CHAINS  REQUIRED except AWD.',
  ].forEach((text) =>
    expect(passStatus(pass('Compact snow', text))).toMatchObject({
      level: 'chains',
      isAlert: true,
    }),
  );
});

it('chains only for trucks, trailers or oversize are not an alert', () => {
  [
    'Chains required on vehicles over 10,000 GVW.',
    'Chains required on all vehicles towing.',
    'Chains required on commercial vehicles; traction tires advised',
    'Chains required for oversize vehicles',
  ].forEach((text) =>
    expect(passStatus(pass('Compact snow', text)).isAlert).toBe(false),
  );
});

it('chains in one direction are an alert', () => {
  expect(
    passStatus(
      pass(
        'Snow and ice.',
        'Traction Tires Required, Chains required on Vehicles over 10,000 gross vehicle weight.',
        'Chains required on all vehicles except all wheel drive.',
      ),
    ).level,
  ).toBe('chains');
});

it('traction tires advised is plain; no restrictions is clear', () => {
  expect(
    passStatus(
      pass(
        'Compact snow, slush and ice.',
        'Traction Tires Advised, Oversize Vehicles Prohibited.',
      ),
    ),
  ).toMatchObject({ label: 'Traction tires advised', isAlert: false });
  expect(
    passStatus(pass('Bare and wet', 'No restrictions', 'No restrictions')),
  ).toEqual({ level: 'clear', label: 'No restrictions', isAlert: false });
  expect(passStatus(pass('Bare and wet'))).toMatchObject({
    level: 'clear',
    label: 'No restrictions',
  });
  expect(
    passStatus(pass('Bare and wet', 'Oversize Vehicles Prohibited.')),
  ).toEqual({
    level: 'open',
    label: 'Oversize Vehicles Prohibited',
    isAlert: false,
  });
});

it('shortens pass names', () => {
  expect(passShortName('Stevens Pass US 2')).toBe('Stevens Pass');
  expect(passShortName('Snoqualmie Pass I-90')).toBe('Snoqualmie Pass');
  expect(passShortName('White Pass  US 12')).toBe('White Pass');
  expect(passShortName('Mt. Baker Hwy SR 542')).toBe('Mt. Baker Hwy');
  expect(passShortName('Tiger Mountain SR18')).toBe('Tiger Mountain');
});

it('says "except AWD/4WD" only when every chains rule lets them through', () => {
  const note = (...texts: string[]) =>
    passStatus(pass('Compact snow', ...texts)).note;
  expect(
    note('Chains are required on all vehicles except all wheel drive.'),
  ).toBe('except AWD/4WD');
  expect(note('Chains required, except AWD.')).toBe('except AWD/4WD');
  expect(note('Chains required on all vehicles except 4WD.')).toBe(
    'except AWD/4WD',
  );
  expect(
    note('Chains required except all-wheel and four-wheel drive vehicles'),
  ).toBe('except AWD/4WD');
  // Plain chains, or one direction without the exception: everyone
  expect(note('Chains required.')).toBeUndefined();
  expect(
    note(
      'Chains required on all vehicles except all wheel drive.',
      'Chains required.',
    ),
  ).toBeUndefined();
  // The truck clause's own words don't count
  expect(
    note(
      'Chains required on vehicles over 10,000 GVW except AWD. Chains required.',
    ),
  ).toBeUndefined();
});

describe('when a pass closed for winter reopens', () => {
  const dec23 = new Date(2026, 11, 23, 10);
  const closed = (id: number, ...texts: string[]) => ({
    ...pass(
      'SR 410 Chinook Pass is closed for the season due to adverse conditions.',
      ...texts,
    ),
    id,
  });

  it('reads the date WSDOT wrote, next year when the month has gone by', () => {
    expect(
      reopeningDate(
        'SR 20 is scheduled to reopen at noon on Friday, May 22.',
        dec23,
      ),
    ).toEqual(new Date(2027, 4, 22));
    expect(reopeningDate('Expected to open May 3rd, 2027', dec23)).toEqual(
      new Date(2027, 4, 3),
    );
    expect(
      reopeningDate('Closed for the winter at milepost 134.', dec23),
    ).toBeNull();
    // Gone by not long ago: the report is out of date
    expect(reopeningDate('Reopens May 22.', new Date(2027, 5, 1))).toBeNull();
  });

  it("shows WSDOT's date with the days to go", () => {
    expect(
      passReopening(closed(3, 'The pass will reopen Friday, May 21.'), dec23),
    ).toMatchObject({ text: 'Opens Fri, May 21 · in 149 days', isKnown: true });
    expect(
      passReopening(closed(3, 'Reopens May 21.'), new Date(2027, 4, 20, 9))
        ?.text,
    ).toBe('Opens tomorrow');
  });

  it('otherwise the usual time of year, roughly how far off', () => {
    expect(passReopening(closed(3), dec23)).toMatchObject({
      text: 'Usually reopens in late May · about 5 months away',
      isKnown: false,
    });
    expect(passReopening(closed(7), dec23)?.text).toBe(
      'Usually reopens in April or May · about 3 months away',
    );
    expect(passReopening(closed(2), new Date(2027, 3, 20))?.text).toBe(
      'Usually reopens in May · in the next few weeks',
    );
    // In the window: no countdown; past it and still closed: nothing
    expect(passReopening(closed(2), new Date(2027, 4, 10))?.text).toBe(
      'Usually reopens in May',
    );
    expect(passReopening(closed(2), new Date(2027, 5, 10))).toBeNull();
  });

  it('says nothing for open passes or passes with no usual time', () => {
    expect(passReopening(pass('Bare and dry.'), dec23)).toBeNull();
    expect(passReopening(closed(11), dec23)).toBeNull();
  });
});

it('short labels for the summary rows', () => {
  const short = (...texts: string[]) =>
    passShortLabel(passStatus(pass('Bare and wet', ...texts)));
  expect(short('No restrictions')).toBe('Open');
  expect(short('Traction tires advised')).toBe('Traction advised');
  expect(short('Traction tires required')).toBe('Traction required');
  expect(short('Chains required on all vehicles except AWD.')).toBe('Chains');
  expect(short('Pass Closed')).toBe('Closed');
  expect(short('Oversize Vehicles Prohibited.')).toBe('Restrictions');
  expect(short('Closed for the season')).toBe('Closed for winter');
  expect(short('Reports have ended for this season.')).toBe('No reports');
});
