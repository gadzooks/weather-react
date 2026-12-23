// viewportHeal.ts
// Works around an iOS bug in apps installed to the home screen: after the
// keyboard closes (or an app switch, or a rotation) the viewport stays about
// 60pt shorter than the screen. Everything that is `bottom: 0` (the bottom
// bar) then floats that far above the bottom, over an empty band. Hiding the
// page for one reflow makes WebKit measure the viewport again.
// WebKit bug 313800; https://dev.to/cederhook/fixing-the-ios-standalone-pwa-keyboard-bug-that-shrinks-your-viewport-for-good-63d

/** Shrinks smaller than this are left alone (rounding) */
const SLACK_PX = 4;
/** Let the keyboard finish closing before measuring */
const SETTLE_MS = 150;
/** Not again within this long, so a heal that doesn't help can't loop */
const COOLDOWN_MS = 1000;

export function isIosStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  const ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone =
    nav.standalone === true ||
    window.matchMedia?.('(display-mode: standalone)').matches;
  return ios && standalone;
}

function isTyping(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  return (
    el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
  );
}

/** Hide the page for one forced reflow, keeping every scroll position */
function reflow(root: HTMLElement) {
  const scrolled = Array.from(root.querySelectorAll<HTMLElement>('*'))
    .filter((el) => el.scrollTop || el.scrollLeft)
    .map((el) => [el, el.scrollTop, el.scrollLeft] as const);
  const { scrollX, scrollY } = window;
  const { display } = root.style;
  root.style.display = 'none';
   
  root.offsetHeight; // force layout while hidden
  root.style.display = display;
  scrolled.forEach(([el, top, left]) => {
    el.scrollTop = top;  
    el.scrollLeft = left;  
  });
  window.scrollTo(scrollX, scrollY);
}

/**
 * Watch for the shrunk viewport and heal it. iOS home-screen apps only;
 * elsewhere a shorter viewport is real (an Android keyboard) and is left be.
 */
export function healViewportOnIos(root: HTMLElement | null) {
  if (!root || !isIosStandalone()) return;
  // Tallest height seen at each width (portrait and landscape differ)
  const tallest = new Map<number, number>();
  // Full screen (viewport-fit=cover, translucent status bar): the screen's
  // size, so a viewport already short at launch counts as shrunk too
  const { width, height } = window.screen;
  tallest.set(width, height);
  tallest.set(height, width);
  let lastHeal = 0;
  // The height a heal didn't fix: don't keep trying at it
  let stuckAt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const measure = () => {
    const w = window.innerWidth;
    tallest.set(w, Math.max(tallest.get(w) ?? 0, window.innerHeight));
  };

  const check = () => {
    measure();
    const max = tallest.get(window.innerWidth) ?? 0;
    const shrunk = max - window.innerHeight > SLACK_PX;
    if (!shrunk || isTyping() || window.innerHeight === stuckAt) return;
    if (Date.now() - lastHeal < COOLDOWN_MS) return;
    lastHeal = Date.now();
    reflow(root);
    stuckAt = window.innerHeight < max - SLACK_PX ? window.innerHeight : 0;
  };

  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(check, SETTLE_MS);
  };

  measure();
  window.addEventListener('resize', later);
  window.addEventListener('orientationchange', later);
  document.addEventListener('focusout', later);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') later();
  });
}
