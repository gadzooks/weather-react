# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Documentation Index

- **[Trip wires](docs/TRIPWIRES.md)** - Things that have cost time, and what to do instead (read it)
- **[UX Design](docs/UX-DESIGN.md)** - Mobile-first, readable, dense design rules (imported below)
- **[Landing page](docs/LANDING-PAGE.md)** - `/welcome/`, static HTML for first visits; update it with every major UI change
- **[Deployment Guide](DEPLOYMENT.md)** - CI/CD pipeline and deployment workflows
- **[Places detail plan](docs/PLACES-DETAIL-PLAN.md)** - Phase 2 of Near me: today in detail for every place
- **[Avalanche on trip reports](docs/AVALANCHE-TRIP-REPORTS-PLAN.md)** - Plan: NWAC danger for each WTA report's hike, with milestones
- **[Avalanche terrain per hike](docs/AVALANCHE-TERRAIN-PLAN.md)** - Plan: slope direction from OSM trails and elevation data, nightly job; matching check done
- **[Dependabot](docs/DEPENDABOT.md)** - Dependency updates; minor/patch updates and high/critical security fixes merge themselves after CI

## Trip wires

Read [docs/TRIPWIRES.md](docs/TRIPWIRES.md) before running the app, a
headless browser, Prettier or a deploy. When something costs time and the
fix isn't obvious from the code, add it there. Re-check its entries when
its "Last reviewed" date is over a month old or you touch their area, and
fix or delete any that are no longer true.

## Project Overview

Weather forecast visualization app built with React 19.0 + TypeScript 5.x, using Vite as the build tool. Displays weather forecasts in a table format with detailed views and charts drawn in plain SVG (`common/chart/`: shared
colours, `TempGradient`, `useWidth`; no chart library). Mobile-first dark mode design optimized for iPhone.

**Note:** The project was migrated from Create React App to Vite - ignore outdated CRA references in README.md.

## Development Commands

**Package Manager:** This project uses Yarn (Node 24.x required)

```bash
# Development
yarn dev                 # Start dev server on port 3000

# Building
yarn build               # Production build → build/ directory
yarn build:qa            # QA environment build
yarn build:production    # Production environment build
yarn preview             # Preview production build on port 8080

# Testing
yarn test                # Run tests once
yarn test:watch          # Watch mode for tests
yarn test:coverage       # Generate coverage report
yarn test:iphone         # Layout on an iPhone 16 Pro Max home-screen app (Playwright, WebKit)
yarn landing:shots       # Retake the landing page's screenshots (docs/LANDING-PAGE.md)

# Code Quality
yarn typecheck           # TypeScript (neither tests nor the build check types)
yarn lint                # ESLint with auto-fix
yarn prettier            # Check formatting
yarn prettier:fix        # Auto-format code
```

## Environment Setup

**Environment variables**: copy `.env.example` to `.env.development.local`.
It is the only `.env*` file in git (the rest are ignored); Render sets them
per service.

```
VITE_WEATHER_API=https://staging-weather-api.weekendwanderings.com
VITE_DATA_SOURCE=real
# Session auth (Turnstile); without it the Worker answers 401 unless you sign in
VITE_TURNSTILE_SITE_KEY=<site-key>
# Google sign-in (members); the public client id is in .env.example
VITE_GOOGLE_CLIENT_ID=<oauth-client-id>.apps.googleusercontent.com
```

**Other API endpoints:** production `https://weather-api.weekendwanderings.com`;
local Worker (weather-expressjs) `http://localhost:4000`.

**Node version:** 24.x required

## Architecture

### Data Flow

```
API (VITE_WEATHER_API)
  ↓ apiFetch → fetchWithRetries (default 3 retries, 50 s timeout)
App → useForecastLoader (src/app/useForecastLoader.ts)
  ↓ mergeForecast action
Redux Store (forecastSlice: raw inputs)
  ↓ useAppSelector(selectForecast)  (merged, memoized)
Routes (SummaryTableLoader, NearbyPage, DateDetail, LocationDetailWrapper, HourlyForecastPage)
```

Routes (`src/index.tsx`): the grid and Near me, where the app opens, are in
the main bundle; the other pages load with the router's `lazy` (one chunk
each, precached by the service worker, so offline too), and so do the
one-region grid's Cams and Trip Reports tabs (`React.lazy` in
`SummaryTableLoader`). Don't import a helper from a lazy page into eager
code: it pulls the page into the main bundle (TRIPWIRES).

`App` loads the forecast once for every route: Redux → localStorage cache →
API. It renders the loading state (`ui/LoadingSkeleton`, the grid's shape in
placeholder blocks under "Loading forecast…") and the error state itself, so routes can assume
`selectForecast` is set. Routes get `{ showAqi, refreshForecast }`
from `useOutletContext<OutletContextType>()` (exported from `App.tsx`); use
`refreshForecast` for any refresh/retry/pull-to-refresh. The refresh-error
banner also lives in `App`, so it shows on every page. A forecast older than
`AUTO_REFRESH_MS` (1 h) refreshes by itself, without asking, on app open, on
return to the app (`visibilitychange`) and on `online`; the user hears about
it only if it fails. `refreshForecast` is for refreshes the user asked for: it
also confirms success (`UpdateToast`, "Forecast updated").

Past days: the API returns a day or two of history. Every view slices dates
and forecasts at `firstUpcomingIndex()` (`src/utils/date.ts`).

### Landing page (`/welcome/`)

Static HTML, not a route: `welcome/index.html` is a second Vite entry
(`src/welcome/welcome.scss`), with no React, forecast or API, precached with
its screenshots. A first visit to `/` leaves for it once, before the app
draws (`utils/launch.ts` `openLaunchPage` returns the address, `index.tsx`
replaces the location; no `welcomeSeen` flag and no cached forecast);
Settings → About links it after that. The screenshots are committed files
(`src/welcome/shots/*.webp`) from `yarn landing:shots`, never the live
forecast. Nothing members-only on it. **A major UI change updates it in the same
commit** (words and screenshots): [docs/LANDING-PAGE.md](docs/LANDING-PAGE.md).

### My location (current position)

Opt-in ("📍 My location" above the grid, or Settings). On every refresh
(app open if older than 15 min, pull to refresh, Refresh) it takes one
coarse, low-power position (`utils/geolocation.ts`: no GPS, 15-min-old fix
OK, rounded to ~1 km) and fetches
`{VITE_WEATHER_API}/forecasts/point/real?lat=&lon=` (`api/pointForecast.ts`,
~12 KB gzipped, alerts included) alongside the main forecast, so it can land
even when the 5 MB main request fails. `app/usePointForecast.ts` runs it;
the forecast slice keeps it in `point` and merges it into `forecast` as the
first region "Near you" with location `my_location` (slug `my-location`) via
`features/forecast/pointForecast.ts`, so every view handles it like any other
location. It is cached in localStorage (`pointForecast`) for offline use and
never written into the main forecast cache. A failed update keeps the last
forecast and shows a Retry line (`my_location/MyLocation.tsx`).

### Near me (next 48 hours, `/near-me`)

A short-range forecast for someone outdoors: 15-minute steps for 24 h, hours
for 48. Shares the "My location" opt-in (`pointEnabled`); turning that off
deletes its data too. `utils/launch.ts` opens the app there (from a plain `/`,
once per session) once it is on. `App` renders it without the 5 MB main
forecast and without its banners.

- **Data**: `api/nearbyForecast.ts` calls **Open-Meteo directly from the
  browser** (~3 KB, no key, non-commercial, 10,000 calls/day; the page must
  credit it), not our Worker, so there is no session to wait for. Amounts and
  gusts are for the period _before_ each timestamp; the mapper moves them to
  the step they fall in. `api/nwsAlerts.ts` gets current alerts from
  api.weather.gov (a failure falls back to the point forecast's alerts).
  `api/nwsPlace.ts` gets the nearest town from api.weather.gov `/points`
  (only after a move of ~400 m; kept as `place` in the cached forecast):
  the page says "2 mi NE of North Bend", the grid's "My location" row
  "Near North Bend" (`PointName` in `Location`).
- **Refresh** (`app/useNearby.ts`): on open, return, `online`, and every
  10 min on screen, if older than 10 min; low-power position. Pull to
  refresh and Try again (shown only after a failure; there is no Refresh
  button) always fetch, with GPS. A new update says "✓ Updated just now"
  for 4 s, then the line goes. Position is rounded to 3 decimals
  (~110 m) here, since elevation matters. Cached in localStorage
  (`nearbyForecast`) and in the `nearby` slice.
- **Words** (`utils/nowcast.ts`): the headline ("Rain in about 40 min"),
  "Tonight" and step labels, all from the forecast and the current time, so
  they stay right offline. Less exact further out; no minutes once the
  forecast is over 3 h old. Storms come first (weather code, or rain with
  CAPE ≥ 800).
- **Alerts** (`nearby/ForecastAlerts`, `utils/alertDays.ts` `alertSpans`):
  one line under the headline (until the latest end), the strip tints their
  hours and reads them out under a finger, the hour rows get a red rail and a
  line where each starts, and the full text is at the bottom
  (`#forecast-alerts`). Today at a place shows the day's alerts there, not
  at the top (only on the Forecast tab, while the detail shows).
- Page: `nearby/NearbyPage`, `PrecipStrip`, `HourTable`. The grid's
  "Near you" heading links there with the headline (`NearbyHeadline`). The
  grid row itself still comes from our API, so numbers can differ a little.

### Today at a place (`/location/:slug/<today>`)

The same detail as Near me, for the place's own coordinates (no opt-in, never
the user's position). `app/usePlaceDetail.ts` fetches it only when that page is
open, then keeps it fresh (`app/useAutoUpdate.ts`, shared with Near me). State:
`placeDetail` slice, by location name; the last 8 places are saved in
localStorage (`features/placeDetail/savedPlaces.ts`) and are dropped first when
storage is full. `nearby/ForecastDetail` draws it, on both pages. If it can't
load, the page shows `DayHours` (summary card and hour chart), as on other
days. `utils/mergeAlerts.ts` updates the place's alerts with current NWS ones.
"My location" today redirects to `/near-me`.

### State Management

**Redux Store** (`src/app/store.ts`):

- `forecast`: ForecastResponseStatus: what came in, as it came
  (`apiForecast`, `point`, `passes`, load flags). Views read
  `selectForecast` (`features/forecast/selectors.ts`), the memoized merge
  of those (My location first, pass alerts, alerts grouped). Reducers only
  store; never merge inside them. Select single fields, not the whole slice.
- `nearby`: the "Near me" forecast (`features/nearby/nearbySlice.ts`)
- `placeDetail`: today's detail per place (`features/placeDetail/placeDetailSlice.ts`)

**Custom hooks** (`src/app/hooks.ts`):

- `useAppDispatch`: Typed dispatch hook
- `useAppSelector`: Typed selector hook

**Sheets** (`FilterSheet`, `SettingsDrawer`) are modal through
`utils/useModal.ts`: the rest of the page is `inert`, focus moves in and
back, Escape closes. The bottom bar stays live (`data-modal-keep`), and the
drawer pads by `--bottom-nav-height` so the bar doesn't cover its end. The
filter sheet drags down by its grab bar and title to close
(`utils/useDragToDismiss.ts`).

**Local state**: Used for UI interactions. The home-grid weather filter
(`WeatherCriteria`) is stored in localStorage under `weatherCriteria`.

### Data Normalization

Forecast data is normalized with `byId` + `allIds` pattern for efficient updates:

```typescript
ForecastResponse {
  dates: string[]                    // ["2024-01-01", "2024-01-02", ...]
  regions: { byId: {}, allIds: [] }  // Normalized regions
  locations: { byId: {}, allIds: [] }
  forecasts: { byId: {} }            // Keyed by location name
  alertsById: {}                     // Weather alerts by ID
  allAlertIds: string[]
}
```

### Component Hierarchy

```
App (loads forecast, banners, settings)
├── /                          SummaryTableLoader (region filter, filter criteria)
│   ├── PageTabs               (/?region=…: Forecast, Cams, Trip Reports)
│   └── SummaryTable           (FilterBar + FilterSheet, weather grid)
│       ├── Region             (one per region)
│       │   └── Location       (row: alert bolt + name, one DayCell per day)
│       └── GridAlerts         (inside the grid's scroll box, after the rows)
├── /near-me                   NearbyPage (next 48 h where the user is)
├── /:date                     DateDetail (all locations for one day)
├── /location/:slug            LocationDetailWrapper → LocationDetail (+ chart)
├── /location/:slug/:date      HourlyForecastPage (today: ForecastDetail; other
│                              days: DayHours: summary card, HourChart, hour
│                              cards)
├── /cams/:regionSlug          RegionWebcamsPage (📷 in a grid region heading)
└── /privacy                   PrivacyPage (static; Google's sign-in setup links it)
```

Webcams: `src/model/webcams.ts` lists live WSDOT/NPS camera images per region
(keyed by region name). `webcams/Webcams` shows them on `/cams/:regionSlug`
and in the Cams tab of the location page, the location-day page and the
one-region page. The tabs are `common/PageTabs` everywhere: Cams only where the
region has cameras, Trip Reports only for members and where there is a WTA
region (`wtaRegionKey`, region `search_key`; the day page has none), and no tab bar
at all when only Forecast is left (`shownTab` falls back to it). Cameras with the same `carousel` title (Snoqualmie,
Stevens) show as one `WebcamCarousel`, west to east, opening at the `start`
one; it loads only the current camera and its neighbours. Round ‹ › on the
picture's edges show it swipes, and "Swipe for more cameras" sits on the
picture on every visit until the first step in that carousel. Tapping a
picture asks first ("See this camera on WSDOT?" with Cancel / Open on WSDOT ›,
over the picture, in `WebcamPicture`); stepping away cancels it.
Images are plain `<img>`s with a `?t=` stamp, loaded lazily; ones over ~1 MB
(`tapToLoad`) wait for a tap. `useWebcamStamp` reloads them every
`WEBCAM_REFRESH_MS` (5 min) while visible, and on a revisit or return to the
app only if the last load is that old. Reload shows "Reloading…" until the
first new image settles; automatic reloads are quiet. They are not cached for offline use.

Accounts (members only): the Trip Reports tab, with the avalanche forecast
and the danger on each report, is for members. "Sign in with Google"
(`api/googleSignIn.ts`: Google Identity Services, loaded only when a button
shows; `VITE_GOOGLE_CLIENT_ID`) gives an ID token, and
`sessionManager.signInWithGoogle` (`api/session.ts`) swaps it at the
Worker's `/auth/google` for the usual API session plus the user (`email`,
`role`: `admin`, `user` on the allow-list, or `none`) and a refresh token,
all kept in the same localStorage entry. An expired session renews at
`/auth/refresh` (no Turnstile; the role is read again), so a removed member
loses access within the session's life (1 h on prod). `utils/useAccount.ts`
(`can('tripReports')`, `isAdmin`) is the one place a view asks. Four kinds
of people: admins, people an admin added (they get the features), anyone
else signed in with Google (the rest of the app; nothing hints at trip
reports), and visitors. Features go by role today (`FEATURE_ROLE`); when
they are given one by one, `can` reads a per-user list and no view changes.
Without access there is no Trip Reports tab (a `?tab=trip-reports` link opens the forecast), so no
`TripReports` or `AvalancheForecast` renders and nothing is fetched, and
Settings hides the avalanche agreement. Sign-in is only in Settings.
`/privacy` (`privacy/PrivacyPage`, lazy, standalone) says what is kept and
sent; Google's OAuth consent screen links it, which publishing the Google
app requires. Change it in the same commit as anything new kept or sent. Settings → Account (`account/AccountSetting`): sign in,
or who and what, Sign out, and for admins "Members ›" to `/members`
(`account/MembersPage`, lazy, standalone like Near me): add or remove
allow-listed emails (`api/members.ts`, Worker `/admin/users`). The Worker
enforces the roles (`TRIP_REPORTS_ROLE`); the app only decides what to draw.

Avalanche forecast: the Trip Reports tab (location page, one-region grid)
starts with NWAC's forecast (`avalanche/AvalancheForecast`).
`api/avalanche.ts` calls avalanche.org's public API **directly from the
browser** (no key, CORS open), in memory for 30 min: the NWAC map layer
(every zone's shape, danger and travel advice, ~15 KB) and, when a zone is
opened, its forecast (bottom line, danger by elevation today and tomorrow,
problems, ~9 KB). `utils/avalanche.ts` finds a place's zone by its
coordinates inside the zone's polygon, so there is no table to keep; places
outside every zone (cities, the coast) and off-season zones show nothing.
Avalanche danger is hidden until the user agrees it is for information only
(`utils/avalancheConsent.ts`: the time of agreeing in localStorage
`avalancheConsent`, good for `CONSENT_DAYS` (7), then it hides and asks
again). `avalanche/AvalancheConsent`: `AvalancheConsentPrompt` stands in for
the forecast where a zone would show, `AvalancheConsentSetting` is the
Settings group (agree, or until when and Hide). Every view that shows
avalanche danger goes by `useAvalancheConsent`; before agreeing,
`TripReports` gives `useHikeRatings` no reports, so no hike is looked up or
rated.
The map layer's times have no "Z" but are UTC (`parseApiTime`).

Avalanche danger on each trip report ([plan](docs/AVALANCHE-TRIP-REPORTS-PLAN.md)):
the reports show first; the listing carries `trails` (WTA's "Trails Hiked":
slug, trailhead, high point, gain; kept in Workers KV) for reports the Worker
has looked up, and `api/wtaTrails.ts` asks `/api/wta/trails?ids=` for the
rest, 10 at a time, in the background (no field = not looked up yet). `utils/avalanche.ts` `rateHike` is the one place that decides: the
trail's zone (trailhead in a polygon), the NWAC bands it reaches (trailhead =
high point − gain; bands in feet from `/avalanche-center/NWAC`,
`fetchZoneBands`), the highest danger there, the problems listed for those
bands, the next day if it differs; `hikeLineWords` / `hikeReasons` word it.
`avalanche/useHikeRatings` loads only what the cards need (nothing past the
map layer out of season) and gives `{ kind: 'checking' }` until a card's
data is in; `avalanche/HikeAvalanche` draws "Checking avalanche danger…"
with a spinner, then the line and ▾ reasons under the card's header.
`/avalanche-danger` (`avalanche/AvalancheHelp`, linked from the reasons and
the forecast's credit line) explains it all in plain words; keep it in step
with `rateHike`. `App` renders it without the main forecast, like Near me. `model/avalancheTerrain.ts`: ATES class per
WTA slug, each with its source; challenging or complex trails below every
band are rated by the lower band. A trail may carry `terrain` from the
Worker's nightly job (its OSM route and the open steep slopes above it):
`routeSlopes` keeps the directions with ≥ 1 ha and ≥ 10% of the area, and
the reasons get a "Slopes" line, and "open E–SW slopes lie above this route"
on problems facing those ways. Only what was found (the model misses some):
never "none" or "low", and it changes neither the danger nor the line. The
reasons then credit OpenStreetMap and the USDA Forest Service.

Pass conditions: `app/passConditions.ts` fetches
`{VITE_WEATHER_API}/passes` (WSDOT, via the worker) on app open and every
refresh, in memory only. `utils/passStatus.ts` is the one place that reads a
report (seasonal / closed / chains / traction / clear / open; truck-only chains don't
count; chains with an AWD/4WD exception in every direction add the note
"except AWD/4WD"). `model/passes.ts` maps WSDOT pass ids to regions and locations.
Closed and chains-required become alerts (`features/forecast/passAlerts.ts`,
ids `wsdot:<id>`, merged into the forecast like "My location", today only).
Wherever there are cameras, `webcams/CamsWithPasses` puts one short line per
pass above them (`PassConditions variant='summary'`: columns of name without
"Pass", a short status from `passShortLabel` ("Open", "Traction advised",
"Chains") and "Details ↓", just ↓ when the word would not fit every row
(`useMoreWord`), which jumps down; passes closed for winter share one row;
any restriction in red) and the full
reports ("Pass reports": temperature, road condition, report time, or when it
reopens; a tap opens WSDOT's page) below them, so passes don't push the
cameras down. A pass location's page shows its own pass in full above the tabs.
Reopening (`passReopening`): a date WSDOT's text names ("Opens Fri, May 22 ·
in 150 days"), else the usual month (`PASS_USUAL_REOPENING` in
`model/passes.ts`; the WSDOT API has no reopening field).
WSDOT often has no temperature: the line then shows this hour's forecast at
the pass (`PASS_FORECAST_LOCATION`, `utils/hourNow.ts`), marked "forecast".
The Cams tab goes by the region that lists the location in `regions.byId`
(as the grid's 📷 does), not the location's own `region` field.

### API Integration

**Endpoint:** `{VITE_WEATHER_API}/forecasts/{dataSource}`

- `dataSource`: 'mock' or 'real'
- **Auth:** a session token (Turnstile at `/auth/session`, or Google
  sign-in) sent as a Bearer token (`api/session.ts`, `api/apiFetch.ts`)
- **Retry logic:** `fetchWithRetries` defaults to 3 retries and a 50 s
  timeout; most calls pass their own `timeout` and `maxRetries`
- **Implementation:** `src/api/retry.ts` - Promise.race pattern for timeout

**Settings** has a share icon beside ✕ (`common/ShareButton`,
`utils/sharePage.ts`: the share sheet, else it copies the link and says "Link
copied"). It shares the URL and `document.title`, so both name the page:
the Forecast / Cams / Trip Reports tab is in the URL (`?tab=cams`,
`?tab=trip-reports`; `utils/usePageTab.ts`, forecast never written, switching
replaces the history entry, stepping locations keeps it), and every route
sets its title with `utils/usePageTitle.ts` ("Bonney Lake · Cams · Weather"). **Settings → About** shows how long ago the app and the Worker were deployed,
the app's commit and last 5 changes (`scripts/buildInfo.ts`, baked in by `vite.config.ts` as
`__BUILD_INFO__`); the Worker's time is from `GET /health` → `build` (written at
deploy time by weather-expressjs `scripts/write-build-info.mjs`). It also
shows how fresh the data is: `forecast.fetchedAt`, set by the Worker's full
build to when the oldest location was fetched from Visual Crossing (kept in
the cached body, so it doesn't reset on a cache hit). It ends with the
app's disclaimer (`DISCLAIMER` in `AboutSection.tsx`: for information and fun
only, no liability); the avalanche forecast, the avalanche reasons and
`/avalanche-danger` each say it again in their own words.

### Key Directories

- `src/components/weather/forecast_summary/`: Main table view (SummaryTable, Region, Location)
- `src/components/weather/location_details/`: Detailed charts and location info
- `src/components/weather/alerts/`: Alert display components
- `src/interfaces/`: TypeScript interfaces (12 files - normalized data structures)
- `src/features/forecast/`: Redux slice for forecast state
- `src/api/`: Fetch utilities with retry/timeout logic
- `src/utils/`: Date calculations, string utils, icon mappings, localStorage hooks

### Styling

**Dark mode mobile-first design** (optimized for iPhone):

- SCSS per component (no CSS-in-JS)
- Design tokens (CSS custom properties, dark and light) only in
  `src/styles/design-system.scss`; components use `var(--…)` and never
  define `:root` tokens themselves
- The system font, no web fonts (no Google Fonts request, works offline)
- Weather icons: the weather-icons font, woff2 only (`src/css/weather-icons.css`)
- Weekends tinted: orange on the grid, cyan on the day pages
- Weather icons without glow or drop shadows (`styles/conditions.scss`)
- Sticky headers and columns for scrolling
- Touch targets meet iOS 44x44px minimum

**Global styles:** `src/index.css` (dark mode base, scrollbar, iOS-specific fixes)

### UX design (required for every UI change)

Mobile first, easy to read, dense but not overwhelming. The rules, colours,
navigation, alert treatment per view and a pre-ship checklist are in
docs/UX-DESIGN.md, imported here:

@docs/UX-DESIGN.md

## Testing

- **Framework:** Vitest 4.x with jsdom
- **Location:** Tests co-located with components in `src/components/weather/` and `src/utils/`
- **Testing Library:** React Testing Library 16.x for component tests
- **Coverage:** V8 coverage tool (run `yarn test:coverage`)
- **iPhone layout:** `yarn test:iphone` (`playwright.iphone.config.ts`,
  `e2e/iphone/`): WebKit at 440 × 956 with the iPhone 16 Pro Max's insets
  (62pt status bar and Dynamic Island, 34pt home indicator). Nothing to tap
  under the status bar, no sideways scroll, the bottom bar and the Settings
  header in place. It uses the dev server and a seeded forecast
  (`scripts/testForecast.mjs`), no API. Not in the pre-commit hook or CI.
  Safe-area insets go through `--safe-top` / `--safe-bottom` (`index.css`),
  never `env()` directly, so the test can set them. Anything fixed or sticky
  at the top uses `top: var(--safe-top)`. It also checks landscape (956 ×
  440, 62pt side insets through `--safe-left` / `--safe-right`): the bottom
  bar, the Settings header and the filter sheet's buttons clear them, and
  focus moves into the filter sheet and back.

## Important Implementation Details

### Retry Logic Pattern

API calls go through `apiFetch` (auth) and `fetchWithRetries` (timeout and
retries); pass values that fit the call:

```typescript
apiFetch(url, {
  timeout: 10000, // default 50000
  maxRetries: 1, // default 3
});
```

### Normalized State Updates

When updating forecast data, maintain the normalized structure with `byId` + `allIds`. See Redux best practices: https://redux.js.org/usage/structuring-reducers/normalizing-state-shape

### Weekend Calculation

Weekends are pre-calculated in `utils/date.ts` using `calculateWeekends()` and passed as boolean array to child components for performance.

### Weather Conditions, Filter and Hiking Score

- **`src/utils/dayCondition.ts`** – the only place that decides what the
  weather is (snow, rain, showers, sunny, …) for a day or an hour. It works
  from the numbers (precip chance and amount, snow inches, precip type,
  temperature, cloud cover), not the provider's `icon` field, which often
  disagrees with them. `classify()` returns the icon class, label and short
  label; thresholds are named constants at the top. Use it for every icon.
  Colors per condition are in `src/styles/conditions.scss` (`.wi.cond-*`).
- **`src/utils/weatherFilter.ts`** – `WeatherCriteria` (high/low temp range,
  max precip chance and amount), presets, `matchesCriteria` and
  `computeMatches` for the home-grid filter.
- **`src/utils/hikeScore.ts`** – the one hiking score (0–100, Great/Fair/Poor
  with reasons), used by the location and date pages. Tapping the score
  opens its reasons in a row underneath (`common/HikeScore`); the rest of
  the row still opens the day. Rain/snow penalties
  reuse `dayCondition`, so the score never disagrees with the icon.
- **`src/utils/feelsLike.ts`** – the day's feels-like high (warmest daytime
  hourly `feelslike`), shown only when 5°+ off the high (`FEELS_LIKE_SHOWN`).
  The hike score uses it for cold/heat, so wind chill and heat index count;
  the location-day summary card shows it under the temps.
- `src/utils/icon.ts` only holds `moonPhaseIcon`; alert icons are in
  `src/model/alert.ts`.
- **`src/utils/alertDays.ts`** – which days an alert covers (today through
  its end day, even if it starts later: it reads "until Wed 6pm") and `locationAlertIds`: the API puts a
  location's `alertIds` on the location entries inside `regions`, not on
  `locations.byId`. Covered days get the global `.alert-for-this-day`
  steady soft red tint (`src/styles/alerts.scss`; nothing flashes) on grid
  cells, location-table cells and day-strip chips. Rows with alerts get
  one red bolt (`alerts/AlertMark`, `.alert-mark`): a place on the grid
  and the date page, a day in the location table. Letters (A, B, …) are
  only on Near me's strip and hours. The store keeps one alert per event and end
  (`features/forecast/groupAlerts.ts`, run by `selectForecast` on the
  API forecast with My location and passes merged in): the copies NWS issues per group of zones, and "My
  location"'s, become the first one, with `areas` (each area's own text,
  link and locations) when their texts differ; every location points at it,
  so it is one alert everywhere. Advisories and statements go after watches and
  warnings in `allAlertIds` and in each location's `alertIds`.
  `AlertDetail` shows the areas (`place`: a place's own area first). The
  home grid only says that there are alerts: one bolt per place
  (`AlertMark`), tinted days, and one "N weather alerts · until …" line
  that lists the places with alerts in grid order (`alerts/GridAlerts`);
  a place, from there or its bolt, shows only its own alerts, in full,
  with just its own area (`alerts/PlaceAlerts`).
  The location, location-day and date pages put two or more alerts in
  one box too ("3 weather alerts · until …" over what they are); a day's
  bolt in the location table opens it (`PAGE_ALERTS_ID`), and a place's
  bolt on the date page shows that place's alerts as the grid does
  (`AlertDetail` `places`). Ended alerts are hidden everywhere: tint, letters,
  bolt and lists (`alertsForDate(..., now)`, `alertDayFlags(..., now)`;
  `useAlertClock` re-renders when the next one ends).

### Day and location page navigation

`/:date` and `/location/:slug/:date` step through days, `/location/:slug`
through locations in home-grid order (`usePageNavigation` and `usePageSwipe`
in `src/utils/useDayNavigation.ts`, header in `common/DayNavHeader`). Swipe
left = next, right = previous; a swipe may start on rows and buttons, but not
on a strip that scrolls sideways, a chart or a form control
(`useSwipeNavigation`). Swipe pages put `usePageSwipe`'s `pageRef` and
`.swipe-page` on the element with the touch handlers (whose own CSS sets
`touch-action: pan-y pinch-zoom`): it reaches down to the bottom bar
(`utils/useFillScreen.ts`), so empty space below short content swipes too.
The header shows a compact breadcrumb
trail (⌂ › region; Places is always a home icon, `placesCrumb`; `trail`
prop, region from `utils/region.ts`) above ‹ title ›; on the location-day
page the trail is the title (`trailAsTitle`), above the date. A step
(arrows, swipe, day strip) uses `navigate(..., { replace: true })`, so browser
back leaves the page instead of stepping through days. Links from the full
home grid pass `state: { from: 'home' }` (`useFromHomeState`; not from a
one-region grid); Places in the bottom bar (`common/BottomNav`, `useGoHome`)
then calls `navigate(-1)`, so the grid comes back at its scroll position
(saved in sessionStorage by `SummaryTable`).

The bottom bar (Near me · Places · Filter · Settings; Places is the home grid) is fixed; `App` owns the filter
criteria and whether the sheet is open, and passes them to the grid and the
date page (`/:date`, which leaves out places that don't match that day)
through the outlet context. Filter opens the sheet in place on those two
(`pageHasFilter` in `utils/weatherFilter.ts`) and on the grid elsewhere. `<ScrollRestoration />` in `App` opens new
pages at the top.

## Code Quality

**ESLint:** flat config (`eslint.config.js`) with the TypeScript, React,
React hooks, jsx-a11y and import plugins

- Single quotes required
- JSX prop spreading allowed
- No extension required for imports

**Pre-commit:** Husky runs `yarn typecheck`, `yarn lint` and `yarn test`; CI
runs the same. Render deploys `master` without waiting for CI, so the hook is
the check that counts.

## Deployment

Full guide: [DEPLOYMENT.md](DEPLOYMENT.md).

- **Production is Render static site `prod-weather-react-static`**, serving
  https://weather.weekendwanderings.com (Render URL
  `weather-react-static.onrender.com`, from before a rename). It
  auto-deploys every push to **`master`**: to release, push or fast-forward
  `master`. Render doesn't wait for GitHub CI, so test and build first.
- QA (`qa` branch, qa-weather-react.onrender.com) and dev (`dev`,
  dev-weather-react.onrender.com): `ci.yml` merges `master` into `qa` on
  each master push, and open PRs into `dev`.
- Not production: `weather-react.onrender.com` (old CRA service), the `prod`
  branch and the manual "Deploy to Production" workflow (it pushes `prod`,
  which nothing builds). CI's prod jobs are skipped (`ENABLE_PROD_DEPLOY`
  unset).
- Backend API: the Cloudflare Worker in weather-expressjs. The zone's WAF
  rules, edge rate limit, Bot Fight Mode and Turnstile widgets are Terraform
  in weather-expressjs `infra/cloudflare`; change them there, not in the
  dashboard.

**Render build settings:** `./build.sh` (`corepack yarn install && corepack
yarn build`), publish directory **`build`** (Vite `outDir`), Node 24.x. Env
vars per service: `VITE_WEATHER_API`, `VITE_TURNSTILE_SITE_KEY` (Worker
API), `VITE_DATA_SOURCE`, `VITE_GOOGLE_CLIENT_ID` (sign-in; Google Cloud
project `weekend-wanderings-weather`; without it no sign-in shows). No
`.env*` file but `.env.example` is in git, so Render's dashboard is the only
source; Vite bakes them in at build time.

**Why Corepack?** The `packageManager` field in `package.json` indicates this project requires Corepack (included with Node.js 16.9+). Corepack ensures the correct Yarn version (4.12.0) is used. Plain `yarn` on Render is the global Yarn 1.x, so call Yarn as `corepack yarn`. Don't use `corepack enable`: Render's Node install is read-only and it fails with `EROFS: read-only file system, unlink '/usr/bin/pnpm'`.

## PWA & Offline Support

This app is a Progressive Web App (PWA) with full offline support using `vite-plugin-pwa`.

### How It Works

```
┌─────────────────────────────────────────────────────────────────┐
│                        ONLINE MODE                               │
│  User loads app → SW precaches all assets → API fetches data    │
│                  → Data saved to localStorage                    │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                       OFFLINE MODE                               │
│  User refreshes → SW serves cached assets → App loads cached    │
│                   data from localStorage → Shows offline banner │
└─────────────────────────────────────────────────────────────────┘
```

### Key Files

| File                                         | Purpose                                      |
| -------------------------------------------- | -------------------------------------------- |
| `vite.config.ts`                             | VitePWA plugin configuration                 |
| `src/utils/serviceWorkerRegistration.ts`     | SW registration using `virtual:pwa-register` |
| `src/utils/forecastCache.ts`                 | localStorage caching for forecast data       |
| `src/components/.../OfflineStatusBanner.tsx` | UI banner showing offline/cached status      |

### vite-plugin-pwa Configuration

Located in `vite.config.ts`:

```typescript
VitePWA({
  registerType: 'autoUpdate',  // Auto-update SW when new version available
  includeAssets: [...],        // Additional assets to precache
  manifest: {...},             // Web app manifest (name, icons, theme)
  workbox: {
    globPatterns: [...],       // File patterns to precache
    runtimeCaching: [...]      // Runtime caching strategies
  }
})
```

Dark is the default theme, whatever the system's; light only when chosen
in Settings (`useTheme`, and the inline scripts in `index.html` and
`welcome/index.html`). The browser's bar and status bar take the page
colour (`theme-color`: `#1a1d26` dark, `#ffffff` light, in `index.html` and
the manifest);
`utils/useTheme.ts` keeps the meta tags on the theme chosen in Settings.

### App updates

`checkForUpdatesOnReturn` (`src/utils/appUpdates.ts`) looks for a new
version when the user returns to the app, at most once an hour: an iPhone keeps
an installed app in memory for days, and the browser itself only checks on page
load. `autoUpdate` then installs it and reloads the page.

### Caching Strategies

| Resource                      | Strategy        | Reason                       |
| ----------------------------- | --------------- | ---------------------------- |
| Static assets (JS, CSS, HTML) | **Precache**    | Cached at SW install time    |
| Images, fonts                 | **Precache**    | Part of app shell            |
| API `/forecasts/*`            | **NetworkOnly** | App handles via localStorage |

### Workbox Strategies Explained

- **Precache**: Assets are fetched and cached during service worker installation. Guaranteed to be available offline.
- **CacheFirst**: Check cache first, fall back to network. Best for assets that rarely change.
- **NetworkFirst**: Try network first, fall back to cache. Best for dynamic content.
- **NetworkOnly**: Never cache, always fetch from network. Used for API calls we handle ourselves.
- **StaleWhileRevalidate**: Serve from cache immediately, update cache in background.

### Offline Data Flow

1. **First load**: `useForecastLoader` shows the localStorage cache if there is one (`loadForecastFromCache()`), and refreshes it in the background if older than `AUTO_REFRESH_MS` (1 h, when online); otherwise fetches from the API and saves via `saveForecastToCache()`
2. **Refresh**: `refreshForecast` fetches, saves to the cache, and keeps showing the old data with an error banner if the request fails
3. **Banner display**: `OfflineStatusBanner` shows when `!navigator.onLine` or `isFromCache`

### Testing Offline Mode

```bash
# Build production version (SW only works in production)
yarn build

# Serve locally
yarn preview

# Then in Chrome DevTools:
# 1. Load page (online) - SW installs and precaches
# 2. Application tab → Service Workers → verify "activated"
# 3. Network tab → check "Offline"
# 4. Refresh page - should work with offline banner
```

### Debugging Service Worker

In Chrome DevTools:

- **Application → Service Workers**: See SW status, force update, unregister
- **Application → Cache Storage**: Inspect cached assets (`workbox-precache-*`)
- **Console**: Look for `[SW]` prefixed logs

### Common Issues

| Issue              | Solution                                                     |
| ------------------ | ------------------------------------------------------------ |
| SW not updating    | Hard refresh (Cmd+Shift+R) or "Update on reload" in DevTools |
| Assets not cached  | Check `globPatterns` in vite.config.ts                       |
| Blank page offline | Check Console for missing assets, verify precache list       |
| Old version stuck  | Unregister SW in DevTools, clear cache, reload               |

### References

- [vite-plugin-pwa docs](https://vite-pwa-org.netlify.app/)
- [Workbox docs](https://developer.chrome.com/docs/workbox/)
- [Service Worker API](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)
