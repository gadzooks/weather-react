# Avalanche danger on trip reports

Plan, written 2026-12-23. **Status (2026-12-26): M1–M5 built and live on
production** (app 8c9affc, PRs #141 and #143: shown only after the user
agrees it is for information only; Worker 98e12c1 with the `WTA` KV
namespace). Still open:

- M4's check with real data: nobody has looked at it on a phone, on dev or
  production.
- M3's staging check (one region's listing loaded three times, WTA
  fetches dropping to the listing alone in the Worker logs).
- M5's entries were merged without the review M5 asks for; trails with no
  source found are listed at the top of `model/avalancheTerrain.ts`.
- M6, April–May 2027.

Built as planned, except:

- The line sits full width under the card's header (the conditions chips sit
  beside the thumbnail, too narrow for it), and starts with the word
  "Avalanche" and ends with the day ("today", "tomorrow", "on Thursday").
- A terrain entry adds "· Challenging terrain" (its ATES class) to the line.
- A challenging or complex trail below every band (Big Four Ice Caves) is
  rated by the lower band: "where avalanche paths cross the trail".
- The estimated trailhead is rounded to 50 ft in the reasons.
- The listing never waits on WTA: it carries only the trails KV already
  has. The app shows the reports, then asks `/api/wta/trails?ids=` (10
  reports a request, two requests at a time) for the rest, with "Checking
  avalanche danger…" and a spinner on those cards meanwhile. The Worker
  reads at most 40 WTA pages a request (Workers Free: 50 subrequests) and
  parses only the few KB of each page it needs (10 ms CPU).
- The explanation for users is a page in the app, `/avalanche-danger`
  (`avalanche/AvalancheHelp`), linked from the reasons. It covers slope
  direction: NWAC's number is per band, whatever way a slope faces; its
  problems name the slopes, which the reasons list. WTA has no slope
  direction for a trail, so the number isn't narrowed to it.
- The danger chips' text is black, not #111: 4.8:1 on the High red.

Builds on the NWAC forecast at the
top of the Trip Reports tab (`avalanche/AvalancheForecast`, `api/avalanche.ts`,
`utils/avalanche.ts`).

## Goal

For any WTA trip report in Washington, during avalanche season, answer one
question on its card: **if I did this hike on the forecast day, what avalanche
danger would it meet, and why?**

> **3 Considerable** on steep open slopes up to 3,900 ft ▾

A tap opens the reasons. Out of season, nothing shows and nothing is fetched.

### Not in scope

- Offline use. Avalanche research is done online, in advance.
- Working out slope direction or steepness along a route. WTA has no route
  lines, and the slopes that matter are often above the trail, not under it.
- Searching or filtering hikes by danger, and notifications. See
  [When to revisit](#when-to-revisit).
- A go / no-go verdict. The line says what NWAC forecasts where the hike goes,
  and links to NWAC.

## Decisions

| Decision                                                                                              | Why                                                                                                                                                                                                       | Rejected                                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The browser keeps calling avalanche.org directly, as it does today                                    | Never stale, no session to wait for, nothing to run. A page of reports spans 1–3 zones: a handful of small requests in parallel, kept in memory for 30 min.                                               | A scheduled Worker job building a snapshot in KV. Its main benefit was offline use, which isn't needed. It adds a job, storage, and data that can go stale without anyone noticing.                    |
| The Worker adds each report's trails (`trails` on every report), stored in **Workers KV**             | WTA can only be read from the server (no CORS). A report's trails never change once posted, so each report page is fetched from WTA once, ever. The lookup is key → value; there are no queries or joins. | **D1**: SQL we don't need. **The edge cache** (what the Worker uses today): per data centre and evicted when read rarely, as most old reports are, so it would keep fetching pages that never changed. |
| The matching runs in the app, in one function in `utils/avalanche.ts`                                 | One place decides, like `dayCondition` and `hikeScore`. Tested with the app's tests. The forecast is already in the browser.                                                                              | Matching in the Worker: a second copy of the logic, away from the app's tests.                                                                                                                         |
| Terrain classes are a hand-kept file in the app (`model/avalancheTerrain.ts`, keyed by WTA hike slug) | Neither WTA nor NWAC publishes them. A few dozen popular winter trails cover most reports. Same pattern as `model/passes.ts` and `model/webcams.ts`.                                                      | A table in a database: nothing else needs one.                                                                                                                                                         |
| Danger is worded as being on slopes ("on steep open slopes up to 3,900 ft"), not on the trail         | NWAC rates avalanche terrain (roughly 30° and steeper, open enough to slide) in each elevation band. A forested trail in a Considerable band is not itself Considerable.                                  | A bare "3 Considerable", which over-warns on forest trails and under-explains ridges.                                                                                                                  |

## Data sources

All checked on 2026-12-23 against live data.

### avalanche.org (public, no key, open to browsers)

| Endpoint                                                                             | What we use                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/v2/public/products/map-layer/NWAC` (already fetched, ~15 KB)                       | Each zone's outline, `danger_level`, `off_season`, `start_date` / `end_date`.                                                                                                                                                                                                                      |
| `/v2/public/avalanche-center/NWAC` (new)                                             | `zones[].config.elevation_band_names`: each zone's bands in feet, as HTML strings, e.g. `"Lower Elevations <br>4500-2500ft"`. Some zones have empty strings (3025, 3026, and 3027, a second Mt Hood entry). Not in the forecast endpoint.                                                          |
| `/v2/public/product?type=forecast&center_id=NWAC&zone_id=…` (already fetched, ~9 KB) | `danger[]` by band (`valid_day`: `current`, `tomorrow`); `forecast_avalanche_problems[]`: `name`, `likelihood`, `size` (e.g. `["1.5", "2.5"]`), `location` (slope direction and band pairs, e.g. `"north upper"`, `"east middle"`); `bottom_line`; `published_time`, `expires_time`, `updated_at`. |

- NWAC publishes once a day, around 6–6:30pm Pacific, and the forecast
  expires the next evening. It's the forecast for the day it ends on.
- The bands are NWAC's "upper", "middle" and "lower" elevations, roughly above,
  near and below treeline. Example, Snoqualmie Pass: lower 2,500–4,000 ft,
  middle 4,000–5,500 ft, upper 5,500–6,500 ft.
- Zone outlines: one map layer covers all US centers
  (`/v2/public/products/map-layer`, 95 zones). In Washington, only NWAC's
  zones cover anything. Points with **no zone**: NE Washington (Salmo-Priest,
  Kettle Crest, Mt Spokane), the Blue Mountains on the Washington side, the
  lowlands and the coast.
- Olympics: in season but often unrated (`danger_level` -1).

### WTA (scraped by the Worker)

- The trip-report listing (`@@search_tripreport_listing`, already scraped)
  names each hike but has **no link to it**.
- Each report page has a **Trails Hiked** section linking one or more
  `/go-hiking/hikes/<slug>` (e.g. the Mailbox Peak report
  `trip_report-2026-12-23.192810312455` links `mailbox-peak-old-trail`). That
  section shows length and gain, but not the high point or coordinates.
- Each hike page has:
  - the trailhead's coordinates, in schema.org data:
    `"geo": {"@type": "GeoCoordinates", "latitude": …, "longitude": …}`;
  - "Highest Point" (e.g. `4,822 feet`) and "Elevation Gain" (`4,000 feet`).
- The trailhead elevation is estimated as highest point minus gain, never
  below 0. It's close for out-and-back hikes, rougher for loops.

## How it works

```
Trip report
  → Trails Hiked: 1 or more hikes                (Worker, KV)
  → each hike: trailhead lat/lon, top, gain      (Worker, KV)
  → zone: the point inside a zone's outline      (browser, map layer)
  → the zone's bands in feet                     (browser, center config)
  → bands the hike reaches (trailhead to top)
  → the forecast day's danger in those bands,
    and the problems listed for those bands      (browser, zone forecast)
  → terrain class, if the hike has one           (app, hand-kept file)
  → one line on the card; tap for the reasons
```

### Worker (weather-expressjs)

**KV namespace** `WTA` (one per environment: local, staging, prod).

| Key               | Value                                       | Expiry  |
| ----------------- | ------------------------------------------- | ------- |
| `wta:report:<id>` | `Trail[]`, `[]` for a report with no trails | None    |
| `wta:hike:<slug>` | One `Trail`                                 | 90 days |

```ts
interface Trail {
  slug: string; // WTA hike slug
  name: string; // as WTA titles it
  lat: number; // trailhead
  lon: number;
  topFt: number; // Highest Point
  gainFt: number; // Elevation Gain
}
```

- Hike facts are copied into each report's entry, so a report takes one read.
  `wta:hike:<slug>` is only there so 30 reports of Mount Si fetch the hike
  page once. It expires so WTA's occasional edits come through for new
  reports.
- A hike page we can't read (missing coordinates or high point) is left out
  of `trails`, and isn't stored, so it's tried again next time.

**Listing request** (`GET /api/wta/reports`):

1. The listing stays in the edge cache for 30 min, as today.
2. Read `wta:report:<id>` for every report on the page, in parallel.
3. For up to 10 reports not stored yet: fetch the report page, read Trails
   Hiked, fill each hike from `wta:hike:<slug>` or WTA, and store both.
4. Fill in the rest in the background (`ctx.waitUntil`), at most a few WTA
   requests at a time.
5. Return every report with `trails`. A report still being filled in has no
   `trails` field, so the app can tell "not yet" from "none".

The first visit to a region fills in over a few loads. After that, a listing
needs no WTA requests beyond the listing itself.

This runs all year, so the cards are ready the day the season opens.

### App (weather-react)

**`api/avalanche.ts`:**

- Also fetch `/v2/public/avalanche-center/NWAC`, once per session, for the
  zone bands. Only fetched when some zone is in season.
- Keep each problem's `location`, `size` and `likelihood`, and both days'
  danger by band (today and tomorrow are already kept).

**`utils/avalanche.ts`**: one function. The card never works anything out on
its own.

```ts
rateHike(trails: Trail[], zones: AvalancheZone[], bands: ZoneBands,
         forecasts: Map<zoneId, AvalancheDetail>, now: Date): HikeRating
```

It returns one of:

| Case                                                 | Card shows                                                         |
| ---------------------------------------------------- | ------------------------------------------------------------------ |
| No trails yet, or no trails                          | Nothing                                                            |
| No zone (NE WA, the Blues, lowlands)                 | Nothing                                                            |
| Zone out of season                                   | Nothing                                                            |
| Zone in season, unrated today (Olympics on weekdays) | "No avalanche rating today · Olympics"                             |
| Zone has no band elevations (empty config)           | The zone's overall danger, without the elevation part              |
| Top of the hike below the zone's lowest band         | Nothing                                                            |
| Reaches one or more bands                            | **Danger** on steep open slopes up to _top_ ft ▾, then the reasons |

- The danger shown is the highest among the bands the hike reaches.
- Reports with more than one trail: each trail is rated, and the card shows
  the worst, naming its trail. The reasons get one block per trail that
  reaches a band.
- The forecast day follows NWAC's 6pm to 6pm cycle, and the line names it
  (`forecastDayWord`: "today", "tomorrow", or the weekday).
- An expired forecast (past `expires_time`) shows "Forecast expired Thu 6pm",
  never an old rating as current.

**The reasons** (Mount Si, the forecast for Thu 2026-12-24):

> **3 Considerable** on steep open slopes up to 3,900 ft ▾
>
> - **Zone:** West Slopes Central · Thursday's forecast
> - **Elevation:** about 750 ft to 3,900 ft, so only the lower band
>   (2,500–4,500 ft)
> - **Danger there:** 3 Considerable (4 High in the upper band, out of reach)
> - **Problem:** wind slab, very likely, size 1.5–2.5, on all slopes
> - **Terrain:** mostly forest; the Haystack is steep and open _(only with a
>   terrain entry)_
> - **Friday:** 2 Moderate at these elevations
> - _Trailhead elevation estimated from WTA's gain._ Full forecast on NWAC ›

- Only problems listed for a band the hike reaches.
- Slope directions in words:
  - all eight: "all slopes";
  - a run of neighbours: a range, "N–E slopes" (wrapping past north, e.g.
    NW–NE);
  - otherwise a list, "N, NE and W slopes".
- The next day only when its danger at these bands differs.
- Higher bands the hike doesn't reach are named only when they are more
  dangerous, so "4 High higher up" isn't mistaken for this hike's rating.

**`TripReportCard`** (in `location_details/TripReports.tsx`):

- The line goes under the conditions chips.
- Only the danger chip is coloured, in the danger scale's colours (dark text;
  white on black). Red stays for weather alerts.
- ▾ is a real `<button>` with `aria-expanded`, a 44 px target, one open at a
  time, like `common/HikeScore`. A tap on the line doesn't also open the
  report.

**Out of season:** if every zone in the map layer is `off_season`, nothing
past the map layer is fetched, and no card shows a line. A hike in an
off-season zone shows nothing, even if other zones are in season.

### Terrain classes (`model/avalancheTerrain.ts`)

ATES (Avalanche Terrain Exposure Scale): Simple, Challenging, Complex, with a
short note.

```ts
export const AVALANCHE_TERRAIN: Record<string, { ates: Ates; note: string }> = {
  'mount-si': {
    ates: 'simple',
    note: 'Mostly forest; the Haystack is steep and open',
  },
};
```

Start with popular winter trails: Mount Si, Mailbox Peak, Lake 22, Heather
Lake, Snow Lake, Source Lake, Granite Mountain, Kendall Katwalk, Big Four Ice
Caves, Mount Pilchuck, Franklin Falls, Gold Creek Pond, Lake Serene.

- Every entry needs a source (a WTA hike page warning, an NWAC note, a
  published ATES rating, or a known avalanche path), in a comment beside it.
- A trail that crosses an avalanche path is at least Challenging, even if it
  stays below every band.
- Without an entry, the line uses the wording for unknown terrain.

## Milestones

Each milestone ships on its own: staging / dev first, then production.

### M1. Forecast data in the app

**Delivers:**

- `api/avalanche.ts` reads zone bands (center config) and each problem's
  slope directions, bands, size and likelihood.
- The types in `utils/avalanche.ts`.

**Validation:**

- Unit tests on fixtures saved from the live API (2026-12-23: Snoqualmie
  Pass, West Slopes Central, the center config), trimmed.
- Band strings parsed in both orders ("4500-2500ft"); empty strings give no
  bands.
- The Trip Reports forecast still shows as before (existing tests pass).
- `yarn typecheck`, `yarn lint`, `yarn test`.

### M2. Matching and reasons

**Delivers:** `rateHike` and the slope-direction words, in
`utils/avalanche.ts`.

**Validation**, table tests, each case from the tables above:

- Mount Si: lower band only, 3 Considerable, wind slab on all slopes, Friday
  differs.
- Mailbox Peak (Snoqualmie Pass, to 4,822 ft): lower and middle bands.
- Bridal Veil Falls (to 1,600 ft): below every band, nothing.
- Salmo-Priest: no zone, nothing.
- An off-season zone; an unrated Olympics day; a zone with empty bands.
- A report with two trails in different zones: the worse wins, both have
  reasons.
- Slope directions: all, a run (N–E), a run past north (NW–NE), a scattered
  set.
- An expired forecast.
- Gain larger than the high point: trailhead at 0, no crash.

### M3. Trails on trip reports (Worker)

**Delivers:**

- The `WTA` KV namespace in `wrangler.toml`, for each environment.
- Parsers for Trails Hiked and hike pages.
- The listing filled in as above (10 per request, the rest in the
  background).
- `trails` on each report, and the `TripReport` type updated in both repos.

**Validation:**

- Parser tests on saved HTML: the Mailbox report, a report with two trails,
  a report with none, the Mount Si and Mailbox hike pages, and a hike page
  without coordinates.
- With fetch mocked: the first listing makes at most 10 report fetches in
  the request; the second makes no WTA fetches; KV is written once per report
  and once per hike.
- A WTA failure leaves the report without `trails` and doesn't fail the
  listing.
- Staging: load one region's listing three times; `trails` fills in, and the
  Worker logs show WTA fetches dropping to the listing alone.

### M4. The line and reasons on the card

**Delivers:** the line and ▾ reasons in `TripReportCard`, hidden out of
season.

**Validation:**

- Component tests:
  - the line shows only for a hike that reaches a band;
  - nothing shows out of season or without `trails`;
  - ▾ has `aria-expanded` and toggles the reasons;
  - a tap on ▾ doesn't open the report.
- With the map layer all off-season: no further avalanche requests (checked
  with a mocked fetch).
- The UX-DESIGN checklist at 390 px, dark and light: no sideways scroll,
  text ≥ 0.85rem, 44 px targets, the danger chips' contrast.
- `yarn test:iphone`.
- On dev, with real data: a Snoqualmie region listing shows lines on its
  mountain hikes and none on its lowland ones.

### M5. Terrain classes

**Delivers:** `model/avalancheTerrain.ts` with the trails above, each with
its source; the wording that uses it.

**Validation:**

- Tests for the line and reasons with and without a terrain entry.
- Every entry's slug resolves on WTA.
- A review of each entry's class and note before merging.

### M6. Season-end check (April–May 2027)

**Delivers:** fixes, if needed, once NWAC's zones go off season.

**Validation:**

- On the live map layer: every card hides its line, and nothing past the map
  layer is fetched.
- Early- and late-season notes without ratings show nothing, rather than "No
  rating today".
- This plan is updated with what was found.

## Risks

| Risk                                                                      | Handling                                                                                                                          |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| WTA changes its HTML                                                      | Parser tests on saved pages. A page that can't be read gives no `trails`, so no line, never a wrong one. Nothing bad is stored.   |
| Load on WTA                                                               | Each report page once, ever; each hike page every 90 days; a few requests at a time.                                              |
| avalanche.org changes its API or stops allowing browsers                  | Contained in `api/avalanche.ts`. Moving to a Worker proxy or snapshot replaces that file only. Until then, the line doesn't show. |
| KV free-plan limits (as understood: 1,000 writes and 100,000 reads a day) | Writes only for reports someone views, a few hundred a day at most. Check usage in the Cloudflare dashboard after M3.             |
| The trailhead elevation is an estimate                                    | Said in the reasons. Bands are 1,000–2,000 ft wide, so the estimate rarely changes the band.                                      |
| A trail crosses an avalanche path below every band                        | The terrain file (M5) for known cases. The wording says "on slopes", not "on the trail".                                          |
| A trailhead in one zone and summit in another                             | Rare; the result would still be close.                                                                                            |
| Read as a go / no-go verdict                                              | Worded as NWAC's forecast for slopes at these elevations, always with "Full forecast on NWAC ›".                                  |

## When to revisit

- **A scheduled Worker snapshot of the forecast**: if avalanche.org stops
  allowing browser requests, its API changes often, or offline use is
  wanted after all.
- **D1 instead of KV**: if we want queries across hikes, like "hikes under
  Moderate this Saturday", or notifications. Moving the data is a short
  script.
