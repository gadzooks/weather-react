// usePageTitle.ts
// Each page names itself in document.title ("Snoqualmie Pass · Cams ·
// Weather"): the browser tab shows it, and sharing (utils/sharePage) sends it
// with the link.

import { useEffect } from 'react';

export const APP_TITLE = 'Weather';

/** Non-empty parts joined with " · ", ending in the app's name */
export function pageTitle(parts: (string | false | null | undefined)[]) {
  return [...parts.filter((p): p is string => !!p), APP_TITLE].join(' · ');
}

export function usePageTitle(parts: (string | false | null | undefined)[]) {
  const title = pageTitle(parts);
  useEffect(() => {
    document.title = title;
  }, [title]);
  // Back to the plain name when the page goes
  useEffect(
    () => () => {
      document.title = APP_TITLE;
    },
    [],
  );
}

/** usePageTitle as an element, for pages that know their name only after
 * an early return */
export function PageTitle({
  parts,
}: {
  parts: (string | false | null | undefined)[];
}) {
  usePageTitle(parts);
  return null;
}
