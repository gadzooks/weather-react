// useNow.ts
// The current time (ms), kept up to date on screen: every 30 seconds, and
// at once when the user returns to the app.

import { useEffect, useState } from 'react';

export function useNow(everyMs = 30 * 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, everyMs);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [everyMs]);
  return now;
}

export default useNow;
