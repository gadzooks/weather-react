// useDayNavigation.ts
// Moving between days on a one-day page (/:date, /location/:slug/:date).
//
// - Changing day replaces the history entry, so browser back leaves the page
//   (to wherever you came from) instead of stepping back through each day.
// - Links from the home grid pass `state: { from: 'home' }`; Home then goes
//   back in history, so the grid returns at its scroll position.
// - `dir` says which way the last change went, for the slide-in.

import type { CSSProperties } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSwipeNavigation } from './useSwipeNavigation';

export interface DayPageState {
  /** 'home' when opened from the home grid */
  from?: string;
  /** Which way the last day change went */
  dir?: 'next' | 'prev';
}

/** Navigation state for links from the home grid */
export const FROM_HOME = { state: { from: 'home' } as DayPageState };

export function useDayNavigation(
  dates: string[],
  current: string | undefined,
  pathFor: (date: string) => string,
) {
  const navigate = useNavigate();
  const state = (useLocation().state || {}) as DayPageState;

  const index = current ? dates.indexOf(current) : -1;
  const prevDate = index > 0 ? dates[index - 1] : null;
  const nextDate =
    index >= 0 && index < dates.length - 1 ? dates[index + 1] : null;

  const goToDay = (target: string | null) => {
    if (!target || !current || target === current) return;
    navigate(pathFor(target), {
      replace: true,
      state: { ...state, dir: target > current ? 'next' : 'prev' },
    });
  };

  const goHome = () => {
    if (state.from === 'home') navigate(-1);
    else navigate('/');
  };

  return { prevDate, nextDate, goToDay, goHome, dir: state.dir };
}

/**
 * Swipe left/right for the next/previous day. While swiping, the day follows
 * the finger (`dragStyle`); with no day that way it resists.
 */
export function useDaySwipe(
  prevDate: string | null,
  nextDate: string | null,
  goToDay: (date: string | null) => void,
  disabled = false,
) {
  const swipe = useSwipeNavigation({
    // Swipe left = next day (forward in time, like turning a page)
    onSwipeLeft: () => goToDay(nextDate),
    onSwipeRight: () => goToDay(prevDate),
    disabled,
    minSwipeDistance: 75,
  });
  const { offsetX } = swipe;
  const hasTarget = offsetX < 0 ? !!nextDate : !!prevDate;
  const dragX = hasTarget ? offsetX * 0.6 : offsetX * 0.15;
  const dragStyle: CSSProperties | undefined = offsetX
    ? {
        transform: `translateX(${dragX}px)`,
        opacity: 1 - Math.min(Math.abs(dragX) / 400, 0.4),
        transition: 'none',
      }
    : undefined;
  return { swipe, dragStyle };
}
