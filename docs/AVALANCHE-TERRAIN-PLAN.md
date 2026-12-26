# Slope direction and avalanche terrain for each hike

Plan, written 2026-12-24. **Status (2026-12-26): T1–T5 built and live on
production** (Worker 98e12c1, app 8c9affc, PR #142); the job runs nightly on
staging and prod. Production's KV started empty on 2026-12-26 and fills as
trip reports there name hikes. Still open: T5's look at real reports
before the line itself uses terrain (below), and T6, not started. The prototype and a matching check are done (below).

## Goal

NWAC's danger number covers a whole elevation band, whichever way a slope
faces; its avalanche problems name the slopes ("wind slab on N–E slopes,
upper and middle"). WTA doesn't say which way a trail's slopes face, so
today the reasons list the problems' slopes and leave the comparison to the
reader. This plan works out, once per hike and from open data, which way the
steep slopes on and above the route face, and at what heights. The reasons
can then compare: "Today's wind slab is on N–E slopes. This route's steep
slopes face S–SE, 2,000–4,000 ft."

Later (T3, T6): whether those slopes are open or forested and how far a
slide could run, to tell a forest trail (Mount Si) from one under avalanche
paths (Snow Lake), and possibly a terrain class per hike in place of the
hand-kept list (`model/avalancheTerrain.ts`).

### Not in scope

- Changing the danger number. It stays NWAC's, per band.
- Saying a route is safe. The words only say where the forecast's problems
  are and where the route's steep slopes face.
- Routes past WTA's high point (scrambles), GPX downloads, maps.

## What we found (2026-12-24)

Prototype code and results: weather-expressjs `scripts/terrain-prototype/`.

### Steep slopes along a route

Trail line from OpenStreetMap, elevation from AWS Terrain Tiles at zoom 14
(about 6.5 m a pixel here). Slopes of 30–50° (where avalanches start) on the
trail or within 250 m above it, by the way they face:

|                                    | Mount Si                                  | Snow Lake               |
| ---------------------------------- | ----------------------------------------- | ----------------------- |
| Route found                        | 3.8 mi one way (WTA: 8 mi round trip)     | 3.3 mi                  |
| Steep slopes on or above it        | 55 ha                                     | 54 ha                   |
| Mostly facing                      | S, SE                                     | S, SW                   |
| Trail itself crosses steep, facing | SE, S, E                                  | S, SW, N                |
| Download / CPU / total time        | 0.6 MB / 0.5 s / ~55 s (Overpass waiting) | 1.3 MB / 0.5 s / ~1 min |

- Slope direction works: Mount Si's trail does climb the south face.
- Steepness alone can't tell the two hikes apart. Forest holds snow in place,
  and the elevation data doesn't know where the trees are. Snow Lake's slides
  start high on Chair Peak and run down onto the trail, beyond 250 m. Both
  need modelling before a "how exposed" answer means anything (T3).

### Matching check: 39 WTA hikes to OSM routes

The hard part is finding the right OSM trail for a WTA hike. 15 hikes from
staging's KV plus 24 popular ones (Cascades, Olympics, Rainier, Baker). The
matcher starts at the paths within 300 m of WTA's trailhead and searches
OSM's path network for the route that best fits WTA's one-way length and
high point (elevation from z12 tiles). It counts as "good" within 250 m of
the trailhead, 300 ft of the high point and 25% of the length. Each run was
judged by the trail names along the route:

| Pass | Rule added                                                                                                                                     | Right | Wrong but passed                                                                  | Not matched           |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----- | --------------------------------------------------------------------------------- | --------------------- |
| 1    | Shape only (length, high point)                                                                                                                | 26    | 9 (Mount Si via Teneriffe, Annette Lake via Pratt Lake, Tolmie via Spray Park, …) | 3                     |
| 2    | The route must use a trail named with a distinctive word of the hike's name ("Si", "Annette"; not "lake", "peak"); if none exists, unconfirmed | 33    | 1 (Mount Si: shortest path, touching Mount Si Trail only near the top)            | 3 unconfirmed, 2 fair |
| 3    | The search prefers those named trails (half the cost); "22" = "twenty two"                                                                     | 35    | 0                                                                                 | 2 unconfirmed, 2 fair |

After pass 3, hikes would not be used if their match is:

- **Unconfirmed:** Kendall Katwalk (no OSM trail named "Kendall"; it's on the
  PCT) and Mount Washington.
- **Fair:** Mailbox Peak (takes the old trail: "Mailbox Peak Old Trail"
  shares the word) and Tolmie Peak (right, but shorter than WTA's length).

Those keep today's line. One "good" match is unsure: Snow Lake (snowshoe)
follows the summer trail, and WTA's winter route may not.

## Data sources

| What                            | Source                                                                                                                              | Licence                               | Notes                                                                                                                                                                                                                            |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Trail lines                     | OpenStreetMap: Overpass API (overpass-api.de) or a Washington extract (Geofabrik)                                                   | ODbL                                  | Credit "© OpenStreetMap contributors" wherever results show. We keep the matched geometry internal (not a published database). Overpass answered 502 a few times in the check; the job retries and can fall back to the extract. |
| Elevation                       | AWS Terrain Tiles (terrarium PNG; in the US from USGS 3DEP, public domain)                                                          | Open; attribution per the tiles' docs | Zoom 14 for slopes, 12 for matching. No key.                                                                                                                                                                                     |
| Forest                          | USDA Forest Service Tree Canopy Cover, NLCD version (30 m, 1985–2025), from the GeoPlatform image service `USFS_EDW_NLCD_TCC_CONUS` | CC BY 4.0 (data.gov)                  | Credit the USDA Forest Service. One `exportImage` per hike: 8-bit grey PNG of percent cover, 254/255 = no data. The Forest Service's own server (apps.fs.usda.gov) answered 403. No key.                                         |
| Terrain class (T6, to evaluate) | AutoATES v2 (open source research tool: avalanche terrain classes from elevation and forest)                                        | Check                                 | Python; would run in the job, not the Worker.                                                                                                                                                                                    |
| Hike facts                      | WTA hike pages (already parsed by the Worker)                                                                                       | —                                     | Add the one-way length (T1).                                                                                                                                                                                                     |

## How it works

### The job (weather-expressjs)

Terrain doesn't change, so each hike is worked out once. The Worker can't do
it (Workers Free: 10 ms CPU a request; one Overpass query took ~50 s), so a
**nightly GitHub Actions workflow** (`terrain.yml`, also run by hand) does:

1. List `wta:hike:<slug>` in KV with no `wta:terrain:<slug>`. These are only
   hikes that have appeared in trip reports, so the job only computes what's
   needed.
2. Match each hike (`matchHike`, T2). Overpass a few hikes a
   request, one request at a time.
3. For a confirmed "good" match: the route's exposure (T3).
4. Write `wta:terrain:<slug>` (under 1 KB; `src/terrain/entry.ts`). Any
   verdict but good expires in 90 days, so OSM edits get another try.

The first run covers the hikes already in KV (about 15 on staging today)
in a few minutes; after that, a few new hikes a night. It needs a Cloudflare
token with Workers KV write, as a secret of the workflow's environment.
Prototype pace: ~1 min per 5 hikes, mostly Overpass.

Pushing `scripts/**` to master starts a staging deploy (`deploy-worker.yml`
paths); put the job under `scripts/terrain/` anyway, or leave that path out.

### Worker

`/api/wta/reports` and `/api/wta/trails` add `terrain` to each trail from
`wta:terrain:<slug>` (one KV read per distinct hike; the reports' stored
trails are copies, so terrain is read at request time, not stored in them).

### App

- `Trail.terrain?: RouteTerrain` (`interfaces/TripReportInterface.ts`).
- `utils/avalanche.ts` `rateTrail` compares the route's steep aspects at the
  reached bands with each problem's slopes: overlap, or not. `hikeReasons`
  adds "Slopes on this route: steep slopes face S–SE, 2,000–4,000 ft
  (measured along Mount Si Trail)" and, per problem, "on N–E slopes; this
  route's steep slopes face other ways" or "…; this route crosses N–E steep
  slopes". The trail names let a reader spot a wrong match.
- The line itself changes only after T5's review: perhaps "· crosses N–E
  slopes" when a problem's slopes overlap the route's.
- `/avalanche-danger`: update "Which way the slopes face".
- Credit: "Trail lines © OpenStreetMap contributors" in the reasons' foot
  when terrain is used.

## Milestones

### T1. One-way length on hikes (Worker) — built

`parseHikePage` reads WTA's "Length" into `Trail.oneWayMi` (`oneWayMiles`:
half of "8.0 miles, roundtrip", all of "one-way", nothing for an area's
"miles of trails"). Hikes stored in KV before this have none until they
expire (90 days); the job (T4) reads the length from WTA for those.

### T2. Matching, with tests — built

`src/terrain/` in weather-expressjs (typechecked, linted and covered with
the shared core; not part of the Worker): `match.ts` (`matchHike`),
`names.ts` (`nameFit`), `terrarium.ts` (elevation tiles), `overpass.ts`.
The search is a shortest-path search where a trail named for the hike costs
half and another branch of it ("Mailbox Peak Old Trail" for "Mailbox Peak")
half again more; the route must use a trail named for the hike. Also added:

- A named trail that ends at WTA's high point (±150 ft) passes with its
  length up to 40% off (Tolmie Peak: WTA 3.75 mi, OSM 2.75 mi).
- Winter routes (WTA's snowshoe and winter pages) are held back (`winter`)
  unless a way is named or tagged for winter: the summer trail may not be
  the way in snow.

Tests: each rule on a made-up mountain, and the 39 hikes as a regression
(`src/terrain/__fixtures__/hikes.json.gz`, 0.8 MB: the OSM ways each
search reaches and their elevations, built by
`scripts/terrain/makeFixtures.ts`): each hike's verdict and main trail, and
at least 85% matched. Result: **35 of 39 good, none wrong**; Mailbox Peak
now takes the new trail. Held back: the two winter pages, Kendall Katwalk
and Mount Washington (unconfirmed).

Not done: accepting a named destination near the route's end (an OSM peak,
lake or pass named "Kendall …") when no trail carries the name. Mount
Ellinor's route took "Mt. Ellinor winter route" for its upper 0.7 mi:
fixed, a way named for winter now costs as much as another branch's trail
on a page that isn't a winter page (by name only: ski tags are on summer
trails near ski areas, Kendall Katwalk). It now follows Mount Ellinor Trail
#812, 3.0 mi (WTA: 3.1).

### T3. Exposure that tells forest from avalanche paths — built

`src/terrain/` (weather-expressjs): `grid.ts` (zoom-14 elevation tiles around
the route plus 1.5 km, ~6.5 m cells, at most 64 tiles), `canopy.ts` (tree
cover for the same area), `exposure.ts` (`routeExposure`, pure):

- **Start zones:** patches of touching cells 30–55° steep with under 30%
  tree cover, at least 0.2 ha (a lone steep cell is a rock band or a gap in
  the trees, not a path). Over 50° was first left out as cliff; Big Four's
  faces shed onto the route, so up to 55°.
- **Reach:** a slide reaches a route point downhill of it, in the way the
  slope faces (±60°), at least 22° below the horizontal from the start
  (alpha angle), and within 4 × √(the patch's area) (bigger start zones run
  further; 0.2 ha → 180 m, 14 ha and up → 1.5 km). A route across a start
  zone crosses it.
- **Stored** (`exposure` in the entry, with `canopyYear`; `TERRAIN_VERSION`
  2): exposed miles and share of the route, miles across start zones, start
  zone hectares in total and by the 8 directions they face, and their
  elevation range. A route too big for 64 tiles is stored without it.

The check (`scripts/terrain/exposureCheck.ts`: the 35 good routes from the
test fixtures, live tiles and 2025 canopy):

| Hike               | Hand class  | Route exposed | Start zones (ha) | Mostly facing |
| ------------------ | ----------- | ------------- | ---------------- | ------------- |
| Source Lake        | challenging | 100%          | 60               | E, S, SE      |
| Granite Mountain   | complex     | 91%           | 43               | S, SW         |
| Franklin Falls     | challenging | 89%           | 9                | SE            |
| Snow Lake          | complex     | 74%           | 41               | S, SW, E      |
| Big Four Ice Caves | challenging | 51%           | 26               | NE, N         |
| Heather Lake       | challenging | 48%           | 20               | N, NE         |
| Iron Goat Trail    | challenging | 33%           | 4                | S, SW         |
| Mount Si           | (low)       | 19%           | 0.5              | —             |
| Little Si          | (low)       | 18%           | 0.6              | —             |
| Mailbox Peak (old) | challenging | 18%           | 1.1              | SW            |
| Lake 22            | challenging | 3%            | 0.2              | —             |
| Rattlesnake Ledge  | (low)       | 0%            | 0                | —             |
| Mount Dickerman    | —           | 0%            | 0                | —             |

Unclassed hikes with big start zones: Colchuck Lake (153 ha), Lake Ingalls
(221), Heliotrope Ridge (18), Chain Lakes (27), Mount Ellinor (14).

- **Gate passed** for the four the plan named (Snow Lake, Granite, Source
  Lake, Big Four: 26–60 ha of open start zones, 51–100% of the route)
  against Mount Si, Rattlesnake Ledge, Little Si (0–0.6 ha, 0–19%).
- **It misses some:** Lake 22 (3%), Mailbox old trail (18%), Mount
  Dickerman (0%) come out low, though Lake 22 and Mailbox are hand-classed
  challenging and Dickerman's upper slopes are open. The canopy data may
  count sparse or young trees, slide alder or talus as forest, and the
  model sees no gullies under ~6.5 m.
- **So, for T5:** state what the model found ("open slopes above this
  route face S–SW, 3,500–6,200 ft"), never what it didn't: no "low
  exposure", no "no avalanche terrain". A route with no start zones says
  nothing about terrain. Hand-kept classes still win where they exist.
- Per hike: under 1 s of CPU and 1–3 MB of tiles (35 hikes: 391 tiles,
  42 MB); the 15 staging hikes took 2 min, mostly Overpass.

### T4. The job and KV — built (staging and prod)

`scripts/terrain/run.ts` (weather-expressjs), run nightly by
`.github/workflows/terrain.yml` (10:23 UTC, or by hand with a limit and a
dry run): lists `wta:hike:*` without a current `wta:terrain:*`, reads WTA's
length for hikes stored before T1, matches 5 hikes per Overpass request and
writes `wta:terrain:<slug>` (`src/terrain/entry.ts`: verdict, lengths, top,
trail names, OSM way ids; metadata `{ v }`). A good match is kept until
`TERRAIN_VERSION` changes; any other verdict expires in 90 days. KV goes
through wrangler, so it runs with CI's token or a local login.

First run, 2026-12-24 on staging's 15 hikes: 11 good, 2 winter, 2
unconfirmed, the same as the tests; 2 min 15 s. A second run had nothing to
do.

- It runs nightly on staging, then prod (weather-expressjs
  `.github/workflows/terrain.yml`, in the qa and production environments
  with `deployment: false`, so it never counts as a deploy for the prod
  gate). Each uses its `CLOUDFLARE_KV_TOKEN` if set, else its deploy token;
  both deploy tokens have KV Edit since 2026-12-26. One with no KV access
  skips with a notice (weather-expressjs docs/CI-CD.md).
- It runs only on `master` (GitHub runs schedules from the default branch).
- Prod since 2026-12-26: the Worker with the WTA binding is deployed there,
  and the production environment no longer has a required reviewer (it
  accepts only `master`). Its KV started empty: the job works out hikes as
  trip reports there name them.

### T5. Worker and app — built, live 2026-12-26

- **Worker** (`src/worker/wtaTrails.ts`): both `/api/wta/reports` and
  `/api/wta/trails` add `terrain` to each trail as the response is built,
  from `wta:terrain:<slug>`: one KV read per hike, a good match only, as
  `{ lengthMi, along (named trails ≥ 0.1 mi, at most 3), exposure }`. Never
  stored in `wta:report:*`, so a hike worked out later shows on old reports.
- **App** (`utils/avalanche.ts`): `routeSlopes` takes the directions with
  ≥ 1 ha and ≥ 10% of the start zone area (Snow Lake: E, SE, S, SW; Mount
  Si: none). The reasons add "Slopes: Open steep E–SW slopes rise above
  this route, about 3,550–6,250 ft; the trail crosses them for about 0.1
  mi. Worked out from maps along Snow Lake Trail, Rock Creek Trail (3.6
  mi); it can miss some.", and a problem on any of those directions ends
  "; open E–SW slopes lie above this route". Nothing is said when none
  were found or a problem's slopes don't match (T3 misses some terrain).
  The credit ("map data © OpenStreetMap contributors and USDA Forest
  Service tree cover") shows in the reasons with Slopes; links and sources
  are on `/avalanche-danger`, whose slopes step now explains the method and
  its limits.
- **Unchanged:** the danger, the one line, and which hikes get one. Look at
  it on dev with real reports before the line itself uses terrain (perhaps
  "· open slopes face N–E" when a problem matches).

### T6. AutoATES (evaluate)

Run AutoATES v2 on the hikes' areas in the job; compare its classes with
`model/avalancheTerrain.ts` and its sources. Use it for hikes without a
hand-kept entry if it agrees with them.

## Risks

- **A wrong match gives wrong slopes.** Only confirmed "good" matches are
  used, the regression set guards the matcher, and the reasons name the
  trails measured.
- **False reassurance.** "Your slopes face away from the problem" must never
  read as "safe": slopes the route doesn't touch can still run onto it, and
  NWAC's number still applies. The words state facts; the help page says
  this outright.
- **Steepness alone over-warns forest trails** (Mount Si = Snow Lake above).
  T3's open start zones separate them; but T3 also under-warns some
  (Lake 22), so the app says only what it found, never "low".
- **Overpass availability.** Retries, one request at a time; the Geofabrik
  extract as fallback.
- **OSM licence.** Credit where results show; don't publish the matched
  geometry as a dataset.
- **WTA page changes** break the length parse: covered by the Worker's
  fixtures, as with the other stats.

## When to revisit

- When T2's regression set falls below 85% matched or lets a wrong match
  through.
- Each April–May with the trip reports plan's season-end check (M6).
