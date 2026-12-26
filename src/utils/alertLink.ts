// alertLink.ts
// An alert letter jumps to its alert on the same page. A plain <a href="#id">
// fires popstate, which React Router treats as a navigation: every route
// re-renders (the whole home grid) before the page scrolls, which takes
// seconds on a phone. Instead: put the #id in the address with replaceState
// (no popstate, no router), tell the alert lists to open it, and scroll.

import { useEffect, useRef } from 'react';

const ALERT_LINK_EVENT = 'alert-link';

/** Whether the address points at this alert (#id) */
export const hashIs = (id: string) => window.location.hash === `#${id}`;

/** Put #id in the address without the router, and scroll to it */
export function jumpTo(id: string) {
  const { pathname, search } = window.location;
  // Keep React Router's history state so back/forward still work
  window.history.replaceState(
    window.history.state,
    '',
    `${pathname}${search}#${id}`,
  );
  document.getElementById(id)?.scrollIntoView?.({ block: 'start' });
}

/** Jump to the alert with this id on the current page and open it. Inside a
 * closed group it isn't rendered yet: AlertItem scrolls to itself when it
 * mounts. */
export function jumpToAlert(id: string) {
  jumpTo(id);
  window.dispatchEvent(
    new CustomEvent<string>(ALERT_LINK_EVENT, { detail: id }),
  );
}

/** Call `onLink(id)` whenever an alert letter is followed; returns unsubscribe */
export function onAlertLink(onLink: (id: string) => void): () => void {
  const listener = (e: Event) => onLink((e as CustomEvent<string>).detail);
  window.addEventListener(ALERT_LINK_EVENT, listener);
  return () => window.removeEventListener(ALERT_LINK_EVENT, listener);
}

/** Call `onLink(id)` whenever an alert letter (or a grid bolt) is followed,
 * for as long as the component is on the page */
export function useAlertLink(onLink: (id: string) => void) {
  // The latest handler, so it sees this render's alerts without
  // resubscribing (React 19's useEffectEvent, once @types/react has it)
  const latest = useRef(onLink);
  useEffect(() => {
    latest.current = onLink;
  });
  useEffect(() => onAlertLink((id) => latest.current(id)), []);
}
