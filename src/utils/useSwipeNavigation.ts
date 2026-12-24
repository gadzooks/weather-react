import React, { useState, useCallback, useRef } from 'react';

interface SwipeNavigationConfig {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  disabled?: boolean;
  minSwipeDistance?: number;
  swipeVelocityThreshold?: number;
}

interface SwipeNavigationHandlers {
  onTouchStart: (e: React.TouchEvent) => void;
  onTouchMove: (e: React.TouchEvent) => void;
  onTouchEnd: (e: React.TouchEvent) => void;
  isSwipping: boolean;
  swipeDirection: 'left' | 'right' | null;
  /** Horizontal finger travel while swiping, in px (0 otherwise) */
  offsetX: number;
}

interface TouchPoint {
  x: number;
  y: number;
  time: number;
}

/**
 * Whether a touch belongs to something with its own sideways gesture: a strip
 * that scrolls sideways (only when it actually overflows), a chart (the
 * finger moves its tooltip or chooses a day) or a form control. Rows, buttons and links are
 * fine: a moving finger never taps them.
 */
function startsInOwnGesture(
  target: HTMLElement | null,
  container: EventTarget,
): boolean {
  for (let el = target; el && el !== container; el = el.parentElement) {
    if (
      el.matches('input, select, textarea, .recharts-wrapper, [data-no-swipe]')
    ) {
      return true;
    }
    const { overflowX } = window.getComputedStyle(el);
    if (
      (overflowX === 'auto' || overflowX === 'scroll') &&
      el.scrollWidth > el.clientWidth + 1
    ) {
      return true;
    }
  }
  return false;
}

/** A swipe that ended on a row or button must not also tap it */
function swallowNextClick() {
  const swallow = (e: MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
  };
  window.addEventListener('click', swallow, { capture: true, once: true });
  window.setTimeout(
    () => window.removeEventListener('click', swallow, { capture: true }),
    400,
  );
}

export function useSwipeNavigation(
  config: SwipeNavigationConfig,
): SwipeNavigationHandlers {
  const {
    onSwipeLeft,
    onSwipeRight,
    disabled = false,
    minSwipeDistance = 75,
    swipeVelocityThreshold = 0.3,
  } = config;

  // The finger's path lives in refs: a tap must not re-render the page (on a
  // phone that re-render, chart and all, delayed the tap's click by a second
  // or more). State changes only once the finger moves sideways, so the
  // content can follow it.
  const start = useRef<TouchPoint | null>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const swiping = useRef(false);
  const [offsetX, setOffsetX] = useState(0);

  const reset = useCallback(() => {
    start.current = null;
    last.current = null;
    if (swiping.current) {
      swiping.current = false;
      setOffsetX(0);
    }
  }, []);

  const onTouchStart = useCallback(
    (e: React.TouchEvent) => {
      reset();
      if (disabled) return;
      if (startsInOwnGesture(e.target as HTMLElement, e.currentTarget)) {
        return;
      }
      const touch = e.touches[0];
      start.current = { x: touch.clientX, y: touch.clientY, time: Date.now() };
      last.current = { x: touch.clientX, y: touch.clientY };
    },
    [disabled, reset],
  );

  const onTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (!start.current || disabled) return;

      const touch = e.touches[0];
      last.current = { x: touch.clientX, y: touch.clientY };
      const deltaX = touch.clientX - start.current.x;
      const deltaY = touch.clientY - start.current.y;

      // A horizontal move of more than 10px starts a swipe
      if (
        !swiping.current &&
        Math.abs(deltaX) > Math.abs(deltaY) * 1.5 &&
        Math.abs(deltaX) > 10
      ) {
        swiping.current = true;
      }
      // React's touch listeners are passive, so preventDefault() can't stop
      // scrolling here: swipe containers set `touch-action: pan-y` instead
      if (swiping.current) setOffsetX(deltaX);
    },
    [disabled],
  );

  const onTouchEnd = useCallback(
    (_e: React.TouchEvent) => {
      const from = start.current;
      const to = last.current;
      if (!from || !to || disabled) {
        reset();
        return;
      }

      const deltaX = to.x - from.x;
      const deltaY = to.y - from.y;
      const deltaTime = Date.now() - from.time;
      const velocity = Math.abs(deltaX) / deltaTime;

      const isHorizontal = Math.abs(deltaX) > Math.abs(deltaY) * 1.5;
      const meetsDistance = Math.abs(deltaX) >= minSwipeDistance;
      const meetsVelocity = velocity >= swipeVelocityThreshold;

      if (isHorizontal && (meetsDistance || meetsVelocity)) {
        swallowNextClick();
        if (deltaX < 0 && onSwipeLeft) {
          onSwipeLeft();
        } else if (deltaX > 0 && onSwipeRight) {
          onSwipeRight();
        }
      }

      reset();
    },
    [
      disabled,
      minSwipeDistance,
      swipeVelocityThreshold,
      onSwipeLeft,
      onSwipeRight,
      reset,
    ],
  );

  return {
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    isSwipping: offsetX !== 0,
    swipeDirection: offsetX === 0 ? null : offsetX > 0 ? 'right' : 'left',
    offsetX,
  };
}

export default useSwipeNavigation;
