// The landing page's path and its "seen" flag, kept apart from the lazy
// page so eager code (launch, App, Settings) can use them without pulling
// the page into the main bundle (TRIPWIRES).

export const WELCOME_PATH = '/welcome';
/** localStorage: set once the landing page has opened by itself */
export const WELCOME_SEEN_KEY = 'welcomeSeen';
