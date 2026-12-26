// useFillScreen.ts
// A swipe page reaches down to the bottom bar even when its content is short,
// so a swipe on the empty space below the content still turns the page. The
// page gets `--page-top` (its distance from the top of the document, so
// banners above it count); `.swipe-page` (DayNavHeader.scss) uses it for its
// min-height.

import { type RefObject, useLayoutEffect, useRef } from 'react';

/** How far `el` is from the top of the document, in px */
export function documentTop(el: HTMLElement): number {
  let top = 0;
  for (
    let node: HTMLElement | null = el;
    node;
    node = node.offsetParent as HTMLElement | null
  ) {
    top += node.offsetTop;
  }
  return Math.max(0, top);
}

export function useFillScreen<
  T extends HTMLElement = HTMLDivElement,
>(): RefObject<T | null> {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => {
      const top = `${documentTop(el)}px`;
      if (el.style.getPropertyValue('--page-top') !== top) {
        el.style.setProperty('--page-top', top);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(measure);
    observer?.observe(document.body);
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  });
  return ref;
}

export default useFillScreen;
