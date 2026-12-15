/**
 * Maps moonphase value (0-1) to Weather Icons moon class
 * 0 = new moon, 0.5 = full moon, 1 = next new moon
 */
export function moonPhaseIcon(phase: number): string {
  // Normalize phase to 0-1 range
  const p = Math.abs(phase % 1);

  if (p < 0.0625) return 'wi wi-moon-new';
  if (p < 0.125) return 'wi wi-moon-waxing-crescent-3';
  if (p < 0.1875) return 'wi wi-moon-waxing-crescent-6';
  if (p < 0.25) return 'wi wi-moon-first-quarter';
  if (p < 0.3125) return 'wi wi-moon-waxing-gibbous-2';
  if (p < 0.375) return 'wi wi-moon-waxing-gibbous-4';
  if (p < 0.4375) return 'wi wi-moon-waxing-gibbous-6';
  if (p < 0.5625) return 'wi wi-moon-full';
  if (p < 0.625) return 'wi wi-moon-waning-gibbous-2';
  if (p < 0.6875) return 'wi wi-moon-waning-gibbous-4';
  if (p < 0.75) return 'wi wi-moon-waning-gibbous-6';
  if (p < 0.8125) return 'wi wi-moon-third-quarter';
  if (p < 0.875) return 'wi wi-moon-waning-crescent-2';
  if (p < 0.9375) return 'wi wi-moon-waning-crescent-5';
  return 'wi wi-moon-new';
}
