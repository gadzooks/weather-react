import React, { useState, useCallback } from 'react';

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
 * that scrolls sideways (only when it actually overflows), a chart (its
 * tooltip follows the finger) or a form control. Rows, buttons and links are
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

  const [touchStart, setTouchStart] = useState<TouchPoint | null>(null);
  const [currentTouch, setCurrentTouch] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [isSwipping, setIsSwipping] = useState(false);
  const [swipeDirection, setSwipeDirection] = useState<'left' | 'right' | null>(
    null,
  );

  const resetState = useCallback(() => {
    setTouchStart(null);
    setCurrentTouch(null);
    setIsSwipping(false);
    setSwipeDirection(null);
  }, []);

  const onTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (disabled) return;

      if (startsInOwnGesture(e.target as HTMLElement, e.currentTarget)) {
        return;
      }

      const touch = e.touches[0];
      setTouchStart({
        x: touch.clientX,
        y: touch.clientY,
        time: Date.now(),
      });
      setCurrentTouch({ x: touch.clientX, y: touch.clientY });
    },
    [disabled],
  );

  const onTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (!touchStart || disabled) return;

      const touch = e.touches[0];
      const deltaX = touch.clientX - touchStart.x;
      const deltaY = touch.clientY - touchStart.y;

      // Determine if this is a horizontal swipe
      const isHorizontal = Math.abs(deltaX) > Math.abs(deltaY) * 1.5;
      const significantMove = Math.abs(deltaX) > 10; // 10px threshold

      if (isHorizontal && significantMove) {
        setIsSwipping(true);
        setSwipeDirection(deltaX > 0 ? 'right' : 'left');
        // React's touch listeners are passive, so preventDefault() can't stop
        // scrolling here: swipe containers set `touch-action: pan-y` instead
      }

      setCurrentTouch({ x: touch.clientX, y: touch.clientY });
    },
    [touchStart, disabled],
  );

  const onTouchEnd = useCallback(
    (_e: React.TouchEvent) => {
      if (!touchStart || !currentTouch || disabled) {
        resetState();
        return;
      }

      const deltaX = currentTouch.x - touchStart.x;
      const deltaY = currentTouch.y - touchStart.y;
      const deltaTime = Date.now() - touchStart.time;
      const velocity = Math.abs(deltaX) / deltaTime;

      const isHorizontal = Math.abs(deltaX) > Math.abs(deltaY) * 1.5;
      const meetsDistance = Math.abs(deltaX) >= minSwipeDistance;
      const meetsVelocity = velocity >= swipeVelocityThreshold;

      if (isHorizontal && (meetsDistance || meetsVelocity)) {
        swallowNextClick();
        // Execute swipe action
        if (deltaX < 0 && onSwipeLeft) {
          onSwipeLeft();
        } else if (deltaX > 0 && onSwipeRight) {
          onSwipeRight();
        }
      }

      resetState();
    },
    [
      touchStart,
      currentTouch,
      disabled,
      minSwipeDistance,
      swipeVelocityThreshold,
      onSwipeLeft,
      onSwipeRight,
      resetState,
    ],
  );

  const offsetX =
    isSwipping && touchStart && currentTouch
      ? currentTouch.x - touchStart.x
      : 0;

  return {
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    isSwipping,
    swipeDirection,
    offsetX,
  };
}

export default useSwipeNavigation;
