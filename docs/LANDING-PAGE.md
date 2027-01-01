# Landing page

`/welcome/` introduces the app to someone who has never been here. It is
**static HTML**: `welcome/index.html` (a second Vite entry in
`vite.config.ts`), styled by `src/welcome/welcome.scss`, with screenshots
committed in `src/welcome/shots/`. No React, no forecast, no API: it shows
at once, and the service worker precaches it and its pictures, so it works
offline too. Last updated 2026-12-31.

## When it shows

- **By itself, once:** a first visit to the plain `/` address leaves for it
  before the app draws anything or fetches the forecast (`utils/launch.ts`
  `openLaunchPage` returns the address; `index.tsx` does
  `location.replace`). "First" means no `welcomeSeen` flag and no cached
  forecast in localStorage, so people who used the app before the page
  existed never see it.
- `welcomeSeen` is set on the way there and again by the page itself, so
  the buttons' `/` never sends someone straight back, even if they opened
  `/welcome/` directly.
- **Never** on a shared link to any other page, with My location on (that
  opens Near me), or on a reload later in the session.
- **On request:** Settings → About → "What this app does ›" (a plain link:
  it is not a route of the app).
- `/welcome` without the slash (the old route) gets the app's index.html
  from Render and the service worker; `openLaunchPage` sends it on to
  `/welcome/`.

A floating ✕ (top right, always on screen) is the way out: an installed app
has no back button and the page has no bottom bar. Opened from a page of the
app it goes back there; from `/` (a first visit, or the grid) it opens the
grid in its place.

"See the forecast" and "Forecast where I am" replace the history entry (the
page's one small script), so back from the grid leaves the app. A small
script in the head sets the theme chosen in Settings (`themePreference`,
else dark) before the first paint.

## What it shows

Only what everyone gets. **Never members-only features** (trip reports,
avalanche danger): anyone else must not learn they exist (UX-DESIGN.md,
Members). `src/welcome/welcome.test.ts` fails if either word appears, and
checks every `<img>` points at a committed screenshot.

1. Hero: the question the app answers, and both start buttons.
2. Four features, each with a screenshot: the grid, the next 24 hours
   (today at a place), webcams and pass reports, weather alerts.
3. "And the little things": six short cards.
4. The start buttons again, data sources, the disclaimer and Privacy.

## Keep it current

**Update the landing page in the same change as any major UI change**:
a new feature everyone gets, a feature removed, or a redesign of the grid,
Near me / today at a place, webcams or alerts.

1. **Words**: edit `welcome/index.html`. Describe only what the app does
   today, in the app's plain style (UX-DESIGN.md). Update each screenshot's
   `alt` to match what it shows.
2. **Screenshots**: `yarn landing:shots` rewrites `src/welcome/shots/*.webp`
   from the real app (it starts its own dev server and seeds a sample
   forecast; no API needed). Today's detail (Open-Meteo) and the cameras
   (WSDOT) load live, so it needs the network. Commit the new files.
3. **Look at every picture** before committing: a page that failed to load
   still makes one. Open them, or `yarn dev` and go to `/welcome/`.
4. **Check the page** at 390px and desktop width, dark and light (the
   UX-DESIGN.md checklist), and run `yarn test`.

### Changing what the screenshots show

- **Data**: `scripts/landingForecast.mjs`, a believable winter week (storm,
  then a sunny spell) with real places from the API's `locations.yml` and a
  Winter Storm Warning on the passes. The grid breaks long words mid-word,
  so it uses places whose names fit (no Leavenworth, no Snoqualmie Pass).
- **Pages and actions**: `SHOTS` in `scripts/landingScreenshots.mjs` (path,
  what to wait for, what to tap first). Shots are 440 × 956 (iPhone 16 Pro
  Max) at 2×, dark theme, WebP from the browser's own encoder.
- **A new shot**: add it to `SHOTS`, add a feature section with its `<img>`
  (`src="/src/welcome/shots/<name>.webp"`, width 440, height 956,
  `loading="lazy"`) to `welcome/index.html`, and to the test's list.

The pictures are files, never drawn from the live forecast. The service
worker precaches them (`webp` in `globPatterns`, about 390 KB) with the page
(`navigateFallbackDenylist` keeps `/welcome/` from getting the app's
index.html). Before it did, they downloaded alongside a forecast refresh on
a slow connection and the frames stayed empty. On a first visit, before the
service worker is installed, the first picture loads at high priority and
the rest lazily.
