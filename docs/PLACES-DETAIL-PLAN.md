# Phase 2 plan: today in detail, for every place

**Goal:** tap today for any place and get the same forecast as Near me: the
headline, the 24-hour strip, now, tonight, and 48 hours with 15-minute steps.

Status: built 2026-12-18, not deployed yet. The places need a Worker deploy
(staging, then prod). Phase 1 (Near me) is live.
The Scriptable lock-screen widget, earlier called phase 2, becomes phase 3.

## What the user sees

The page is `/location/:slug/:date` when the date is today. All the ways in
already lead there: today's cell on the grid, a row on today's date page,
today's row on the location page, "Today" in the day strip, swiping, and
saved links.

| Part of the page                   | Today                                 | Other days |
| ---------------------------------- | ------------------------------------- | ---------- |
| Place name, ‹ ›, day strip, alerts | As now                                | As now     |
| Elevation, age, Refresh            | New: "4,268 ft", "Updated 4 min ago"  | No         |
| Headline                           | New: "Snow until about 9am Saturday"  | No         |
| Day summary card                   | Replaced by headline, now and tonight | As now     |
| 24-hour strip                      | New                                   | No         |
| Now, Tonight                       | New                                   | No         |
| Hour cards                         | Replaced by the 48-hour table         | As now     |
| Charts ("More details")            | Stay, at the bottom                   | As now     |

Swiping to tomorrow shows today's existing day page, unchanged. 15-minute
data only reaches about 16 hours ahead, so it can't help later days.

**If the detail can't load** (no signal and nothing saved, or the service is
down), today shows the page it has now, with one line: "Couldn't load the
hour-by-hour detail" and Try again. Today must never be worse than it is now.

**"My location"**: today in that row opens Near me, so there is one page for
where you are, not two that could disagree.

## Fix first: where some places are

The detail is for the exact point and its elevation, so a wrong point changes
the answer. Changed in weather-expressjs, `src/config/locations.yml` (this
moves the grid's own forecast too):

| Place (key)                       | Was                          | Now                                    |
| --------------------------------- | ---------------------------- | -------------------------------------- |
| Mt. Baker (`mt_baker`)            | Summit, 10,689 ft            | Heather Meadows, 4,416 ft              |
| Mowich (`carbon_river`)           | Below the lake, 3,018 ft     | Mowich Lake, 4,944 ft                  |
| Mt. Loop Hwy (`mt_loop_hwy`)      | Lowlands, 463 ft             | Big Four Ice Caves trailhead, 1,798 ft |
| San Juan (`san juan islands`)     | In the water                 | Friday Harbor                          |
| Hood Canal (`hood_canal`)         | In the water                 | Dosewallips State Park                 |
| Snowqualmie (`snowqualmie_pass`)  | Below the pass, 2,690 ft     | The pass summit, 3,035 ft              |
| Stevens Canyon (`cayuse pass`)    | Point at Cayuse Pass         | Renamed Cayuse Pass; same point        |
| Northern Coast (`northern_coast`) | Point in the hills, 5,016 ft | Renamed Hurricane Ridge; same point    |
| Issaquah (`issaquah`)             | On a hill, 1,696 ft          | Unchanged: fine for the hikes          |

Keys didn't change (`model/passes.ts` uses them). Links with the two old names
still work (`RENAMED` in `utils/slug.ts`). `CACHE_VERSION` went to v2, so no
old point's forecast is served.

How much it matters, from the same model at the same moment on 2026-12-18:

| Point                  | Temperature | Headline                                            |
| ---------------------- | ----------- | --------------------------------------------------- |
| Mt. Baker summit (now) | 5°          | Snow until about 12pm Saturday, around 7 inches     |
| Heather Meadows        | 27°         | Snow until about 3am, around 4 inches               |
| Mowich, current point  | 36°         | Rain and snow for 24 hours, around 4 inches of snow |
| Mowich Lake            | 30°         | Snow for 24 hours, around 17 inches                 |

## How it works

### Data: nothing new to build on the server

`fetchNearbyForecast(coords)` already takes any coordinates, and every place
has them in `locations.byId`. The phone calls Open-Meteo directly, as Near me
does.

| Cost per place opened | Amount                                 |
| --------------------- | -------------------------------------- |
| Download              | About 3 KB                             |
| Cloudflare Worker     | None                                   |
| Open-Meteo            | About 2 of its 10,000 free calls a day |
| Storage on the phone  | About 20 KB                            |

Fetch only when the page is opened. No prefetching for all 32 places: that
would cost about 65 calls each time for pages most people won't open.

### State: `features/placeDetail/placeDetailSlice.ts`

```ts
interface PlaceDetailState {
  byLocation: Record<
    string,
    {
      forecast: NearbyForecast | null;
      status: PointStatus;
      error: string | null;
    }
  >;
}
```

It is separate from `nearby` for two reasons: turning off My location must
delete Near me's data and leave places alone, and these need no permission.

`app/usePlaceDetail.ts`: `usePlaceDetail(location, isToday)`

- Shows the saved copy at once, then updates it if it is older than 10
  minutes. Same rule on return to the app, on coming back online, and every
  10 minutes while the page is on screen.
- One request at a time **per place**, so swiping doesn't block the next
  one. An answer is filed under the place it was asked for, never under the
  place now on screen.
- Uses the place's own coordinates. Never asks for the user's position.
- Saved in localStorage for offline use, keeping the 8 places opened last
  (about 160 KB). If storage is full, drop the oldest and try once more. It
  must never push out the main forecast or Near me.

The refresh timing is the same as `useNearbyUpdates`; move it into one shared
hook (`useAutoUpdate(updateIfOld)`) instead of copying it.

### Page: share Near me's body, don't copy it

Split `nearby/NearbyPage.tsx`:

```
NearbyPage (opt-in, offline line, title row)        HourlyForecastPage
        │                                            (header, day strip, alerts)
        │                                                     │ if today
        └──────────────► ForecastDetail ◄────────── PlaceToday ┘
                         headline, strip, now,       (loading, fallback,
                         tonight, hours, credit       elevation, refresh)
```

- `nearby/ForecastDetail.tsx`: takes `{ forecast, now, alerts }`, where
  `alerts` is a slot drawn under the headline on Near me and left out on a
  place's page, which already shows its alerts at the top.
- `hourly_page/PlaceToday.tsx`: decides between loading, detail and fallback.
- `hourly_page/HourlyForecastPage.tsx`: is already about 600 lines. Move the summary
  card and hour cards into `DayHours.tsx`, used for other days and as today's
  fallback. No change in behaviour.
- `nowcast.ts`, `PrecipStrip` and `HourTable` need no change.

Details to get right:

- **No jump.** With nothing saved, show "Getting the next hours…" under the
  day strip, then the detail. Show the fallback only once the request has
  failed, not while waiting. Allow 8 seconds and one retry.
- **Pull to refresh** on this page reloads the whole forecast. For today it
  should refresh the detail (3 KB), and the main forecast only if over an
  hour old.
- **Swipe.** Swiping a row of the hour table must still change the day. The
  sticky table header must work inside `.day-content`, which moves during a
  swipe.
- **Midnight.** If the page is open past midnight, "today" becomes a past
  day: go to the new today.
- **Pass pages.** The WSDOT pass line stays on the location page, as now.

### Alerts

Keep the alerts and letters the page has, including WSDOT ones. Then add
short-lived warnings: the National Weather Service list (`fetchNwsAlerts`),
because ours can be hours old. Before building, check whether the ids match
between the two sources. If they don't, match on event and end time so one
warning doesn't show twice.

### Two forecasts on one screen

The grid uses Visual Crossing; this page uses NOAA's model through
Open-Meteo. They will sometimes disagree: the grid may say 60% when the
headline says dry. Two things keep it honest:

- The headline already mentions a fair chance the model doesn't show.
- The credit line says "Today's detail comes from a different forecast than
  the grid, so numbers can differ."

Changing the grid to match is a separate, larger project and not proposed.

## About: when was this deployed?

Settings → About says how long ago each part was deployed: "Last deployed 3
days ago", in months after a month.

- **App:** that line, with the version and latest changes as before. The time
  is when Render built it (`__BUILD_INFO__.builtAt`).
- **Forecast service:** only that line, from `GET /health` → `build.builtAt`;
  no version or list of changes. "Unknown" until the Worker in use reports its
  build (production doesn't yet).
- How old the weather data is stays, as a line of its own.

## Order of work

Each step can ship alone.

1. **Places.** Agree the points above, change `locations.yml`, deploy the
   Worker to staging, compare, then production.
2. **Refactor, nothing visible.** `ForecastDetail`, `DayHours`,
   `useAutoUpdate`. Existing tests pass untouched.
3. **Data.** Slice, saved copies, `usePlaceDetail`, with tests.
4. **Page.** `PlaceToday`, fallback, refresh, My location's link to Near me.
5. **Alerts.** Merge in current NWS warnings.
6. **Docs.** `CLAUDE.md` and the Location-day section of `UX-DESIGN.md`.

## Tests

- **Page:** today shows the detail; tomorrow doesn't and makes no request; a
  failed request shows the existing page with Try again.
- **Data:** swiping quickly between places never shows one under another's
  name; a saved copy shows offline; the ninth place drops the oldest; full
  storage leaves the main forecast alone.
- **Privacy:** opening a place never asks for the position, and turning off
  My location leaves saved places.
- **Alerts:** the same warning from both sources shows once.
- **In the browser**, 390px, dark and light, 15px and 28px type: Seattle,
  Snoqualmie, Mt. Baker, Tri-cities. Offline through `yarn preview`.

## Done when

- Today's detail shows in about a second on a good connection, and at once
  for a place opened before.
- With Open-Meteo blocked, today's page is no worse than now.
- Every place's elevation looks right to someone who knows it.
- No sideways scroll; type check, lint, tests and build pass.

## Decided

- Points: as in the table above.
- Today has no day summary card: the headline, now and tonight cover it. Its
  "Driest" hours and UV stay on other days and in the charts.
- 48 hours, the same as Near me. "My location" today opens Near me.

## Not included

- Detail for tomorrow and later (the data doesn't exist).
- Changing the grid's weather source.
- The lock-screen widget (now phase 3) and storm notifications.

## Risks

| Risk                                         | What limits it                                              |
| -------------------------------------------- | ----------------------------------------------------------- |
| Open-Meteo is down or changes its free terms | Today falls back to the existing page; one file to swap     |
| The app earns money one day                  | The free tier is non-commercial only: a paid plan is needed |
| Phone storage is full                        | 8 places at most, dropped before anything else              |
| Amounts wrong in steep terrain               | "About" wording, elevation shown, correct points (step 1)   |
