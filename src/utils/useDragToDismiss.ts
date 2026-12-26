// useDragToDismiss.ts
// Drag a bottom sheet down by its handle to close it, as on iOS: the sheet
// follows the finger, and closes if let go far enough down (or flicked);
// otherwise it slides back. Spread the handlers on the handle, which needs
// `touch-action: none` so the page doesn't scroll instead.

import { type RefObject, type TouchEvent, useRef } from 'react';

/** Close when let go this far down (px) */
export const DISMISS_DISTANCE = 80;
/** ...or when flicked down faster than this (px per ms) */
export const DISMISS_SPEED = 0.5;

export function useDragToDismiss(
  sheetRef: RefObject<HTMLElement | null>,
  onClose: () => void,
) {
  const start = useRef<{ y: number; t: number } | null>(null);
  const drop = useRef(0);

  const reset = () => {
    const sheet = sheetRef.current;
    if (sheet) {
      // The class's own transform and transition take over again
      sheet.style.transform = '';
      sheet.style.transition = '';
    }
    start.current = null;
    drop.current = 0;
  };

  return {
    onTouchStart: (e: TouchEvent) => {
      start.current = { y: e.touches[0].clientY, t: performance.now() };
    },
    onTouchMove: (e: TouchEvent) => {
      const sheet = sheetRef.current;
      if (!start.current || !sheet) return;
      drop.current = Math.max(0, e.touches[0].clientY - start.current.y);
      sheet.style.transition = 'none';
      sheet.style.transform = `translateY(${drop.current}px)`;
    },
    onTouchEnd: () => {
      if (!start.current) return;
      const ms = Math.max(1, performance.now() - start.current.t);
      const dismiss =
        drop.current >= DISMISS_DISTANCE ||
        (drop.current > 10 && drop.current / ms >= DISMISS_SPEED);
      reset();
      // Same event: React applies the closed class before the next frame,
      // so the sheet slides on down from where the finger left it
      if (dismiss) onClose();
    },
    onTouchCancel: reset,
  };
}

export default useDragToDismiss;
