// The landing page's address and its "seen" flag. The page itself is static
// HTML (welcome/index.html, its own Vite entry), not a route of the app.

/** With the slash: the directory's index.html, on Render and in the service
 * worker's precache alike */
export const WELCOME_PATH = '/welcome/';
/** localStorage: set once the landing page has been seen (the page sets it
 * too, so / doesn't send someone straight back) */
export const WELCOME_SEEN_KEY = 'welcomeSeen';
