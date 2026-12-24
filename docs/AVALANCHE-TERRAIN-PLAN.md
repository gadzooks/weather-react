# Slope direction and avalanche terrain for each hike

Plan, written 2026-12-24. T1, T2 and T4 are built (weather-expressjs
branch `wta-trails`; T4 has run on staging); T3, T5 and T6 are not
started. The prototype and a matching check are done (below).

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

| What                            | Source                                                                                         | Licence                               | Notes                                                                                                                                                                                                                            |
| ------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Trail lines                     | OpenStreetMap: Overpass API (overpass-api.de) or a Washington extract (Geofabrik)              | ODbL                                  | Credit "© OpenStreetMap contributors" wherever results show. We keep the matched geometry internal (not a published database). Overpass answered 502 a few times in the check; the job retries and can fall back to the extract. |
| Elevation                       | AWS Terrain Tiles (terrarium PNG; in the US from USGS 3DEP, public domain)                     | Open; attribution per the tiles' docs | Zoom 14 for slopes, 12 for matching. No key.                                                                                                                                                                                     |
| Forest (T3, to verify)          | USFS / NLCD Tree Canopy Cover (30 m, public domain) or Meta/WRI canopy height (1 m, CC BY 4.0) | —                                     | Not checked yet.                                                                                                                                                                                                                 |
| Terrain class (T6, to evaluate) | AutoATES v2 (open source research tool: avalanche terrain classes from elevation and forest)   | Check                                 | Python; would run in the job, not the Worker.                                                                                                                                                                                    |
| Hike facts                      | WTA hike pages (already parsed by the Worker)                                                  | —                                     | Add the one-way length (T1).                                                                                                                                                                                                     |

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
3. For a confirmed "good" match: slopes and aspects along the route (T3).
4. Write `wta:terrain:<slug>` (under 1 KB):
   `{ v, matched, osmWays: [ids, names], oneWayMi, steepByAspect: { N: ha, … },
steepByElevationFt, onRoute: { aspect: count }, computedAt }`. An
   unmatched hike is stored as `{ matched: false, reason }` with a 90-day
   expiry, so OSM edits get another try.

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
Ellinor's route uses "Mt. Ellinor winter route" for its upper 0.7 mi;
check that before T5.

### T3. Exposure that tells forest from avalanche paths

Steep cells on and above the route, then forest canopy (open vs. forested)
and run-out reach (how far below a starting zone a slide can travel). Check
against the hand-kept classes: Snow Lake, Granite Mountain (complex) and
Source Lake, Big Four (challenging) must come out clearly above Mount Si,
Rattlesnake Ledge, Little Si. If they don't, ship slope direction only and
leave exposure for T6.

### T4. The job and KV — built (staging)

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

- For now it borrows the qa environment's Worker deploy token, with
  `deployment: false` so it doesn't count as a staging deploy for the prod
  gate. A KV-only token is on TODO.md.
- It runs only once on `master` (GitHub runs schedules from the default
  branch).
- Prod: once the Worker with the WTA binding is deployed there (its KV
  namespace doesn't exist before), add a prod step. The production
  environment has required reviewers, so the job can't use it nightly; the
  KV-only token as a repository or new environment secret avoids that.

### T5. Worker and app

Terrain on trails; the reasons' comparison; help page; credit. Look at it on
dev with real reports before the line itself changes.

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
  T3 gates any "exposure" wording.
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
