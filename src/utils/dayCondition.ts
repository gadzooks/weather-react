// dayCondition.ts
//
// One place that decides "what kind of weather is this?" for a day or an hour.
// Works from the forecast numbers (precip chance/amount, precip type, snow,
// cloud cover, temperature) rather than trusting the provider's `icon` field,
// which often disagrees with them (e.g. a "fog" icon on a day with 6" of snow).

export type Condition =
  | 'storm'
  | 'snow'
  | 'mixed'
  | 'rain'
  | 'showers'
  | 'snow-showers'
  | 'fog'
  | 'wind'
  | 'cloudy'
  | 'partly-sunny'
  | 'sunny'
  | 'hot';

export interface ConditionInput {
  tempmax?: number; // daily high
  temp?: number; // hourly temperature (used when tempmax is absent)
  precip: number; // inches
  precipprob: number; // 0-100
  preciptype?: string[] | null;
  snow?: number | null; // inches
  cloudcover: number; // 0-100
  icon?: string; // provider icon, only used for fog / wind on dry days
  thunder?: boolean; // thunderstorms possible ("Near me" hours only)
  isNight?: boolean; // an hour after dark: no sun in the icon or label
}

export interface ConditionResult {
  condition: Condition;
  /** Full class list for an <i> element: weather-icons glyph + color class */
  iconClass: string;
  /** Human label, e.g. "Snow likely" */
  label: string;
  /** One-word label for tight table cells, e.g. "Snow" */
  shortLabel: string;
}

// Precipitation is "likely" when both the chance and the amount are meaningful
export const LIKELY_PRECIP_CHANCE = 50;
export const LIKELY_PRECIP_AMOUNT = 0.05;
// Precipitation is "possible" when either crosses a lower bar
export const POSSIBLE_PRECIP_CHANCE = 25;
export const POSSIBLE_PRECIP_AMOUNT = 0.02;
// Large modeled totals mean it is wet regardless of the stated chance
export const HEAVY_PRECIP_AMOUNT = 0.5;
export const HEAVY_SNOW_AMOUNT = 2;
// Snow
export const SNOW_AMOUNT = 0.5;
export const SNOW_MAX_TEMP = 34;
// Sky / heat
export const SUNNY_MAX_CLOUD = 25;
export const PARTLY_SUNNY_MAX_CLOUD = 60;
export const HOT_TEMP = 80;

const GLYPH: Record<Condition, string> = {
  storm: 'thunderstorm',
  snow: 'snow',
  mixed: 'sleet',
  rain: 'rain',
  showers: 'day-showers',
  'snow-showers': 'day-snow',
  fog: 'fog',
  wind: 'strong-wind',
  cloudy: 'cloudy',
  'partly-sunny': 'day-cloudy',
  sunny: 'day-sunny',
  hot: 'hot',
};

// After dark, the glyphs and labels that would show or name the sun
const NIGHT: Partial<
  Record<Condition, { glyph: string; label?: string; shortLabel?: string }>
> = {
  showers: { glyph: 'night-alt-showers' },
  'snow-showers': { glyph: 'night-alt-snow' },
  'partly-sunny': {
    glyph: 'night-alt-partly-cloudy',
    label: 'Partly cloudy',
    shortLabel: 'Partly cloudy',
  },
  sunny: { glyph: 'night-clear', label: 'Clear', shortLabel: 'Clear' },
  hot: { glyph: 'night-clear', label: 'Clear', shortLabel: 'Clear' },
};

const LABEL: Record<Condition, string> = {
  storm: 'Thunderstorms possible',
  snow: 'Snow likely',
  mixed: 'Rain & snow',
  rain: 'Rain likely',
  showers: 'Chance of showers',
  'snow-showers': 'Chance of snow',
  fog: 'Fog',
  wind: 'Windy',
  cloudy: 'Cloudy',
  'partly-sunny': 'Partly sunny',
  sunny: 'Sunny',
  hot: 'Hot & sunny',
};

const SHORT_LABEL: Record<Condition, string> = {
  storm: 'Storms',
  snow: 'Snow',
  mixed: 'Rain/snow',
  rain: 'Rain',
  showers: 'Showers',
  'snow-showers': 'Flurries',
  fog: 'Fog',
  wind: 'Windy',
  cloudy: 'Cloudy',
  'partly-sunny': 'Partly sunny',
  sunny: 'Sunny',
  hot: 'Hot',
};

function hasType(types: string[] | null | undefined, ...wanted: string[]) {
  return !!types && types.some((t) => wanted.includes(t));
}

export function classifyCondition(d: ConditionInput): Condition {
  if (d.thunder) return 'storm';
  const high = d.tempmax ?? d.temp ?? 50;
  const chance = d.precipprob || 0;
  const amount = d.precip || 0;
  const snow = d.snow || 0;

  const likely =
    (chance >= LIKELY_PRECIP_CHANCE && amount >= LIKELY_PRECIP_AMOUNT) ||
    amount >= HEAVY_PRECIP_AMOUNT ||
    snow >= HEAVY_SNOW_AMOUNT;
  const possible =
    chance >= POSSIBLE_PRECIP_CHANCE || amount >= POSSIBLE_PRECIP_AMOUNT;
  const snowy =
    snow >= SNOW_AMOUNT ||
    (hasType(d.preciptype, 'snow', 'freezingrain') && high <= SNOW_MAX_TEMP);

  if (likely) {
    if (snowy) {
      const mixed =
        hasType(d.preciptype, 'rain') &&
        high > SNOW_MAX_TEMP &&
        snow < HEAVY_SNOW_AMOUNT;
      return mixed ? 'mixed' : 'snow';
    }
    return 'rain';
  }
  if (possible) return snowy ? 'snow-showers' : 'showers';

  if (d.icon === 'fog') return 'fog';
  if (d.icon === 'wind') return 'wind';

  const cloud = d.cloudcover || 0;
  if (cloud < SUNNY_MAX_CLOUD) return high >= HOT_TEMP ? 'hot' : 'sunny';
  if (cloud < PARTLY_SUNNY_MAX_CLOUD) return 'partly-sunny';
  return 'cloudy';
}

export function conditionIconClass(
  condition: Condition,
  isNight = false,
): string {
  const glyph = (isNight && NIGHT[condition]?.glyph) || GLYPH[condition];
  return `wi weather-icon wi-${glyph} cond cond-${condition}`;
}

export function conditionLabel(condition: Condition): string {
  return LABEL[condition];
}

export default function classify(d: ConditionInput): ConditionResult {
  const condition = classifyCondition(d);
  const night = d.isNight ? NIGHT[condition] : undefined;
  return {
    condition,
    iconClass: conditionIconClass(condition, d.isNight),
    label: night?.label ?? conditionLabel(condition),
    shortLabel: night?.shortLabel ?? SHORT_LABEL[condition],
  };
}
