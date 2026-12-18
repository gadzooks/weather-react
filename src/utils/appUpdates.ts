// appUpdates.ts

/** At most one check for a new app version per this long */
export const UPDATE_CHECK_MS = 60 * 60 * 1000;

/**
 * Look for a new app version when the user returns to the app. The browser
 * only checks on page load, and an iPhone keeps an installed app in memory
 * for days, so it would go on running an old version. When one is found,
 * `autoUpdate` installs it and reloads the page.
 */
export function checkForUpdatesOnReturn(
  registration: Pick<ServiceWorkerRegistration, 'update'>,
) {
  let lastCheck = Date.now(); // registering just checked
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !navigator.onLine) return;
    if (Date.now() - lastCheck < UPDATE_CHECK_MS) return;
    lastCheck = Date.now();
    registration.update().catch((error) => {
      console.warn('[SW] Update check failed:', error);
    });
  });
}
