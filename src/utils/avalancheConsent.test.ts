import { act, renderHook } from '@testing-library/react';
import {
  CONSENT_DAYS,
  CONSENT_KEY,
  agreeToAvalanche,
  consentAt,
  hideAvalanche,
  readConsent,
  useAvalancheConsent,
} from './avalancheConsent';

const DAY = 24 * 60 * 60 * 1000;
const now = Date.parse('2026-12-24T12:00:00Z');

afterEach(() => localStorage.removeItem(CONSENT_KEY));

describe('consentAt', () => {
  it('hides avalanche danger until the user agrees', () => {
    expect(consentAt(null, now)).toEqual({
      shown: false,
      expired: false,
      agreedAt: null,
      renewsAt: null,
    });
  });

  it(`shows it for ${CONSENT_DAYS} days after agreeing, then asks again`, () => {
    const agreed = now - (CONSENT_DAYS * DAY - 1);
    expect(consentAt(agreed, now)).toMatchObject({
      shown: true,
      expired: false,
      renewsAt: agreed + CONSENT_DAYS * DAY,
    });
    expect(consentAt(now - CONSENT_DAYS * DAY, now)).toMatchObject({
      shown: false,
      expired: true,
    });
  });
});

describe('storage', () => {
  it('keeps when the user agreed, and forgets it on Hide', () => {
    expect(readConsent()).toBeNull();
    agreeToAvalanche(now);
    expect(readConsent()).toBe(now);
    hideAvalanche();
    expect(readConsent()).toBeNull();
  });

  it('ignores a value it did not write', () => {
    localStorage.setItem(CONSENT_KEY, 'yes');
    expect(readConsent()).toBeNull();
  });

  it('updates every view at once', () => {
    const { result } = renderHook(() => useAvalancheConsent());
    expect(result.current.shown).toBe(false);
    act(() => agreeToAvalanche());
    expect(result.current.shown).toBe(true);
    act(() => hideAvalanche());
    expect(result.current.shown).toBe(false);
  });
});
