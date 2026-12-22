// useAutoUpdate.ts
// Keeps a short-range forecast fresh while its page or the app is on screen:
// updates it on start, on return to the app, when back online, and every 10
// minutes, if it is older than that (the model itself updates hourly).

import { useEffect, useRef } from 'react';

export const FRESH_MS = 10 * 60 * 1000;
const CHECK_MS = 60 * 1000;

interface AutoUpdate {
  /** When the forecast we have was fetched (ms), 0 for none */
  fetchedAt: () => number;
  /** When an update was last tried (ms), 0 for never */
  lastAttempt: () => number;
  update: () => void;
}

/** `key` says what is kept fresh; a new one starts over, null is off */
export function useAutoUpdate(key: string | null, source: AutoUpdate) {
  const latest = useRef(source);
  latest.current = source;

  useEffect(() => {
    if (key === null) return undefined;
    const updateIfOld = () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return;
      const { fetchedAt, update } = latest.current;
      if (Date.now() - fetchedAt() > FRESH_MS) update();
    };
    updateIfOld();
    document.addEventListener('visibilitychange', updateIfOld);
    window.addEventListener('online', updateIfOld);
    // After a failure, the timer waits as long as after a success
    const timer = setInterval(() => {
      if (Date.now() - latest.current.lastAttempt() > FRESH_MS) updateIfOld();
    }, CHECK_MS);
    return () => {
      document.removeEventListener('visibilitychange', updateIfOld);
      window.removeEventListener('online', updateIfOld);
      clearInterval(timer);
    };
  }, [key]);
}

export default useAutoUpdate;
