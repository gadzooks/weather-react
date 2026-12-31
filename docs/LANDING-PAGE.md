# Landing page

`/welcome` (`src/components/weather/welcome/WelcomePage.tsx`) introduces the
app to someone who has never been here. Last updated 2026-12-31.

## When it shows

- **By itself, once:** a first visit to the plain `/` address opens it
  (`utils/launch.ts` `openLaunchPage`). "First" means no `welcomeSeen` flag
  and no cached forecast in localStorage, so people who used the app before
  the page existed never see it. The flag is set as it opens, so it shows
  once even if they leave right away.
- **Never** on a shared link to any other page, with My location on (that
  opens Near me), or on a reload later in the session.
- **On request:** Settings → About → "What this app does ›".

`App` renders it without the forecast (like `/privacy`), so it shows at
once while the forecast loads behind it. "See the forecast" and "Forecast
where I am" replace the history entry, so back from the grid leaves the app.

## What it shows

Only what everyone gets. **Never members-only features** (trip reports,
avalanche danger): anyone else must not learn they exist (UX-DESIGN.md,
Members). `WelcomePage.test.tsx` fails if either word appears.

1. Hero: the question the app answers, and both start buttons.
2. Four features, each with a screenshot: the grid, the next 24 hours
   (today at a place), webcams and pass reports, weather alerts.
3. "And the little things": short lines (`MORE`).
4. The start buttons again, data sources, the disclaimer and Privacy.

## Keep it current

**Update the landing page in the same change as any major UI change**:
a new feature everyone gets, a feature removed, or a redesign of the grid,
Near me / today at a place, webcams or alerts.

1. **Words**: edit `FEATURES` and `MORE` in `WelcomePage.tsx`. Describe only
   what the app does today, in the app's plain style (UX-DESIGN.md). Update
   each screenshot's `alt` to match what it shows.
2. **Screenshots**: `yarn landing:shots` rewrites
   `src/components/weather/welcome/shots/*.webp` from the real app (it starts
   its own dev server; no API needed). Today's detail (Open-Meteo) and the
   cameras (WSDOT) load live, so it needs the network.
3. **Look at every picture** before committing: a page that failed to load
   still makes one. Open them, or `yarn dev` and go to `/welcome`.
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
- **A new shot**: add it to `SHOTS`, import it in `WelcomePage.tsx`, and add a
  feature for it.

The screenshots aren't precached for offline (WebP isn't in the service
worker's `globPatterns`), so they cost nothing for people who never open the
page. Below the first, they load lazily.
