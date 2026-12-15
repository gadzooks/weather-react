import { moonPhaseIcon } from './icon';

describe('moonPhaseIcon', () => {
  it('should return new moon for phase 0', () => {
    expect(moonPhaseIcon(0)).toBe('wi wi-moon-new');
  });

  it('should return first quarter for phase ~0.19', () => {
    expect(moonPhaseIcon(0.19)).toBe('wi wi-moon-first-quarter');
  });

  it('should return full moon for phase ~0.5', () => {
    expect(moonPhaseIcon(0.5)).toBe('wi wi-moon-full');
  });

  it('should return third quarter for phase ~0.75', () => {
    expect(moonPhaseIcon(0.75)).toBe('wi wi-moon-third-quarter');
  });

  it('should return new moon for phase near 1', () => {
    expect(moonPhaseIcon(0.97)).toBe('wi wi-moon-new');
  });

  it('should handle waxing crescent phase', () => {
    expect(moonPhaseIcon(0.07)).toBe('wi wi-moon-waxing-crescent-3');
  });

  it('should handle waning gibbous phase', () => {
    expect(moonPhaseIcon(0.6)).toBe('wi wi-moon-waning-gibbous-2');
  });
});
