// useModal.ts
// A sheet or drawer that covers the page acts as a modal dialog while open:
// the rest of the page is `inert` (VoiceOver and the keyboard stay in the
// sheet), focus moves into it and goes back to what opened it on close, and
// Escape closes it. The bottom bar stays live (`data-modal-keep`): tapping
// Filter or Settings again is how a thumb closes a sheet.
// Not a native <dialog>: showModal() would put the bottom bar under it, and
// close() hides it at once, with no slide out.

import { type RefObject, useEffect, useRef } from 'react';

/** Mark elements that stay usable while a modal is open */
export const MODAL_KEEP = 'data-modal-keep';

/** Make everything outside `el` inert; returns a function that undoes it */
export function inertOthers(el: Element): () => void {
  const made: Element[] = [];
  for (
    let node: Element = el;
    node.parentElement && node !== document.body;
    node = node.parentElement
  ) {
    Array.from(node.parentElement.children).forEach((sibling) => {
      if (
        sibling === node ||
        sibling.hasAttribute('inert') ||
        sibling.hasAttribute(MODAL_KEEP)
      )
        return;
      sibling.setAttribute('inert', '');
      made.push(sibling);
    });
  }
  return () => made.forEach((sibling) => sibling.removeAttribute('inert'));
}

export function useModal(
  isOpen: boolean,
  ref: RefObject<HTMLElement | null>,
  onClose: () => void,
): void {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const el = ref.current;
    if (!isOpen || !el) return undefined;
    const opener =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const restore = inertOthers(el);
    el.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      restore();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [isOpen, ref]);
}

export default useModal;
