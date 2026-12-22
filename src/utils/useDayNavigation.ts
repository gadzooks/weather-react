// useDayNavigation.ts
// Stepping through a list of pages: days on the one-day pages (/:date,
// /location/:slug/:date), locations on the location page (/location/:slug).
//
// - A step replaces the history entry, so browser back leaves the page
//   (to wherever you came from) instead of stepping back through each one.
// - Links from the home grid (all regions) pass `state: { from: 'home' }`;
//   Home then goes back in history, so the grid returns at its scroll
//   position. From a one-region grid (/?region=…) they don't: going back
//   there wouldn't be home, so Home opens / instead.
// - `dir` says which way the last step went, for the slide-in.
// - Swipe left = next, swipe right = previous (like turning a page).

import type { CSSProperties } from 'react';
import { format, parse } from 'fecha';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSwipeNavigation } from './useSwipeNavigation';
import { useFillScreen } from './useFillScreen';

export interface DayPageState {
  /** 'home' when opened from the home grid */
  from?: string;
  /** Which way the last step went */
  dir?: 'next' | 'prev';
}

/** Navigation state for links from the home grid */
export const FROM_HOME = { state: { from: 'home' } as DayPageState };

/**
 * Navigation state for a link on the grid: FROM_HOME on the full home grid,
 * none on a one-region grid (history back from there isn't home).
 */
export function useFromHomeState() {
  const { pathname, search } = useLocation();
  return pathname === '/' && !search ? FROM_HOME : undefined;
}

/** Scroll the page and the home grid (it scrolls in its own box) to the top */
export function scrollToTop() {
  const reduce = window.matchMedia?.(
    '(prefers-reduced-motion: reduce)',
  )?.matches;
  const behavior = reduce ? ('auto' as const) : ('smooth' as const);
  window.scrollTo?.({ top: 0, behavior });
  document
    .querySelectorAll<HTMLElement>('.summary-grid-wrapper')
    .forEach((el) => el.scrollTo?.({ top: 0, left: 0, behavior }));
}

/**
 * Home: the full grid. On it already, scroll to the top (as a tab bar does).
 * Opened from it, go back, so it returns where you left it. Otherwise open /.
 */
export function useGoHome() {
  const navigate = useNavigate();
  const { pathname, search, state } = useLocation();
  const from = (state as DayPageState | null)?.from;
  return () => {
    if (pathname === '/' && !search) scrollToTop();
    else if (from === 'home') navigate(-1);
    else navigate('/');
  };
}

/** Previous/next among `items` (in order), and Home */
export function usePageNavigation(
  items: string[],
  current: string | undefined,
  pathFor: (item: string) => string,
) {
  const navigate = useNavigate();
  const state = (useLocation().state || {}) as DayPageState;

  const index = current ? items.indexOf(current) : -1;
  const prev = index > 0 ? items[index - 1] : null;
  const next = index >= 0 && index < items.length - 1 ? items[index + 1] : null;

  const goTo = (target: string | null) => {
    if (!target || !current || target === current) return;
    navigate(pathFor(target), {
      replace: true,
      state: {
        ...state,
        dir: items.indexOf(target) > index ? 'next' : 'prev',
      },
    });
  };

  const goHome = useGoHome();

  return { prev, next, goTo, goHome, dir: state.dir };
}

/** "2026-12-16" → "Wednesday, December 16", for screen readers */
export function dayLabel(date: string): string {
  const d = parse(date, 'YYYY-MM-DD');
  return d ? format(d, 'dddd, MMMM D') : date;
}

/** usePageNavigation over forecast days */
export function useDayNavigation(
  dates: string[],
  current: string | undefined,
  pathFor: (date: string) => string,
) {
  const { prev, next, goTo, goHome, dir } = usePageNavigation(
    dates,
    current,
    pathFor,
  );
  return { prevDate: prev, nextDate: next, goToDay: goTo, goHome, dir };
}

interface PageSwipeConfig {
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  disabled?: boolean;
}

/**
 * Swipe left/right for the next/previous page. While swiping, the content
 * follows the finger (`dragStyle`); with nothing that way it resists.
 * Put `pageRef` and `.swipe-page` on the element with the touch handlers:
 * it then reaches down to the bottom bar, so the empty space below short
 * content takes swipes too.
 */
export function usePageSwipe({
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  disabled = false,
}: PageSwipeConfig) {
  const swipe = useSwipeNavigation({
    onSwipeLeft: () => hasNext && onNext(),
    onSwipeRight: () => hasPrev && onPrev(),
    disabled,
    minSwipeDistance: 60,
  });
  const { offsetX } = swipe;
  const hasTarget = offsetX < 0 ? hasNext : hasPrev;
  const dragX = hasTarget ? offsetX * 0.6 : offsetX * 0.15;
  const dragStyle: CSSProperties | undefined = offsetX
    ? {
        transform: `translateX(${dragX}px)`,
        opacity: 1 - Math.min(Math.abs(dragX) / 400, 0.4),
        transition: 'none',
      }
    : undefined;
  const pageRef = useFillScreen();
  return { swipe, dragStyle, pageRef };
}

/** usePageSwipe over forecast days */
export function useDaySwipe(
  prevDate: string | null,
  nextDate: string | null,
  goToDay: (date: string | null) => void,
  disabled = false,
) {
  return usePageSwipe({
    hasPrev: !!prevDate,
    hasNext: !!nextDate,
    onPrev: () => goToDay(prevDate),
    onNext: () => goToDay(nextDate),
    disabled,
  });
}
