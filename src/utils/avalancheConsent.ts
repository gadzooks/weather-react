// avalancheConsent.ts
// Avalanche danger is hidden until the user agrees it is for information
// only (components/weather/avalanche/AvalancheConsent). The agreement is kept
// in localStorage as the time it was given and lasts CONSENT_DAYS; after
// that the danger hides again and the user is asked again. Every view that
// shows avalanche danger reads useAvalancheConsent; none decides on its own.

import { useSyncExternalStore } from 'react';

export const CONSENT_KEY = 'avalancheConsent';
export const CONSENT_DAYS = 7;
const CONSENT_MS = CONSENT_DAYS * 24 * 60 * 60 * 1000;

/** When the user last agreed (epoch ms), or null */
export function readConsent(): number | null {
  try {
    const at = Number(localStorage.getItem(CONSENT_KEY));
    return Number.isFinite(at) && at > 0 ? at : null;
  } catch {
    return null;
  }
}

export interface AvalancheConsent {
  /** Avalanche danger may show */
  shown: boolean;
  /** Agreed once, but over CONSENT_DAYS ago: ask again */
  expired: boolean;
  /** When the user agreed, if they have */
  agreedAt: number | null;
  /** When the agreement runs out, if they have agreed */
  renewsAt: number | null;
}

export function consentAt(
  agreedAt: number | null,
  now = Date.now(),
): AvalancheConsent {
  if (agreedAt === null) {
    return { shown: false, expired: false, agreedAt, renewsAt: null };
  }
  const renewsAt = agreedAt + CONSENT_MS;
  const shown = now < renewsAt;
  return { shown, expired: !shown, agreedAt, renewsAt };
}

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

export function agreeToAvalanche(now = Date.now()): void {
  try {
    localStorage.setItem(CONSENT_KEY, String(now));
  } catch {
    // Storage full or blocked: it shows for this visit only
  }
  emit();
}

export function hideAvalanche(): void {
  try {
    localStorage.removeItem(CONSENT_KEY);
  } catch {
    // Nothing stored to remove
  }
  emit();
}

// Other tabs change storage; a return to the app may cross the week's end
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  document.addEventListener('visibilitychange', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
    document.removeEventListener('visibilitychange', listener);
  };
}

// A string, so a change of either part (a new agreement, or the old one
// running out) re-renders, and nothing else does
const snapshot = () => {
  const agreedAt = readConsent();
  return `${agreedAt ?? ''}:${consentAt(agreedAt).shown}`;
};

export function useAvalancheConsent(): AvalancheConsent {
  const key = useSyncExternalStore(subscribe, snapshot, () => ':false');
  const agreedAt = Number(key.split(':')[0]) || null;
  return consentAt(agreedAt);
}
