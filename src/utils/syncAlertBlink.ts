// syncAlertBlink.ts
// Alert days flash (styles/alerts.scss). A CSS animation starts when its
// element mounts, so a cell added later (a new day sliding in, a region
// opening) would flash out of step with the rest. Pinning every alert
// animation's start to the same moment keeps them all in step.

const SYNCED = new Set(['alertFlash', 'alertLetterPulse']);

function onAnimationStart(e: AnimationEvent) {
  if (!SYNCED.has(e.animationName)) return;
  const el = e.target as Element;
  el.getAnimations?.().forEach((a) => {
    const { animationName } = a as Animation & { animationName?: string };
    if (animationName && SYNCED.has(animationName)) a.startTime = 0;
  });
}

/** Start keeping alert flashes in step; returns a cleanup */
export function syncAlertBlink(): () => void {
  document.addEventListener('animationstart', onAnimationStart);
  return () => document.removeEventListener('animationstart', onAnimationStart);
}

export default syncAlertBlink;
