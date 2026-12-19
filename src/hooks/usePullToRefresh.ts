// usePullToRefresh.ts
// Pull down from the top of the page to refresh. The content follows the
// finger with some resistance; let go past the threshold and it stays open
// until the refresh is done. A sideways move is a swipe, not a pull.

import { type RefObject, useEffect, useRef, useState } from 'react';

/** Pulled this far (px, after resistance), letting go refreshes */
export const PULL_THRESHOLD = 60;
/** Open this far while refreshing */
const HOLD = 52;
const MAX_PULL = 100;
const RESISTANCE = 0.5;
/** Movement before we decide whether it is a pull or a swipe */
const SLOP = 6;
/** Seen at least this long, so a fast refresh is noticed… */
export const REFRESH_MIN_MS = 600;
/** …and no longer than this: a slow one goes on without it */
export const REFRESH_MAX_MS = 10_000;

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/** Whether anything from `target` up to `root` has been scrolled down */
function isScrolled(target: EventTarget | null, root: HTMLElement): boolean {
  if (window.scrollY > 0) return true;
  let el = target instanceof Element ? target : null;
  while (el && el !== root) {
    if (el.scrollTop > 0) return true;
    el = el.parentElement;
  }
  return false;
}

export function usePullToRefresh(
  ref: RefObject<HTMLElement | null>,
  onRefresh: () => Promise<unknown>,
) {
  const [distance, setDistance] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'pulling' | 'refreshing'>('idle');
  const latest = useRef(onRefresh);
  latest.current = onRefresh;

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let start: { x: number; y: number } | null = null;
    let pulled = 0;
    let isPulling = false;
    let isRefreshing = false;

    const reset = () => {
      start = null;
      pulled = 0;
      isPulling = false;
      setDistance(0);
      setPhase('idle');
    };

    const onStart = (e: TouchEvent) => {
      if (isRefreshing) return;
      // A second finger is a pinch
      if (e.touches.length > 1) {
        if (start) reset();
        return;
      }
      // The home grid scrolls in its own box
      if (isScrolled(e.target, el)) return;
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };

    const onMove = (e: TouchEvent) => {
      if (!start) return;
      const dx = e.touches[0].clientX - start.x;
      const dy = e.touches[0].clientY - start.y;
      if (!isPulling) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < SLOP) return;
        if (dy <= Math.abs(dx) || isScrolled(e.target, el)) {
          start = null;
          return;
        }
        isPulling = true;
        setPhase('pulling');
      }
      if (e.cancelable) e.preventDefault();
      pulled = Math.min(Math.max(0, dy * RESISTANCE), MAX_PULL);
      setDistance(pulled);
    };

    const onEnd = async () => {
      if (!isPulling) {
        start = null;
        return;
      }
      if (pulled < PULL_THRESHOLD) {
        reset();
        return;
      }
      start = null;
      isPulling = false;
      isRefreshing = true;
      setPhase('refreshing');
      setDistance(HOLD);
      try {
        await Promise.all([
          Promise.race([latest.current(), wait(REFRESH_MAX_MS)]),
          wait(REFRESH_MIN_MS),
        ]);
      } catch (err) {
        // The page says what went wrong
        console.warn('[pull to refresh]', err);
      } finally {
        isRefreshing = false;
        reset();
      }
    };

    const onCancel = () => {
      if (start) reset();
    };

    el.addEventListener('touchstart', onStart, { passive: true });
    // Not passive: a pull must not scroll the page as well
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onCancel);
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onCancel);
    };
  }, [ref]);

  return { distance, phase };
}
