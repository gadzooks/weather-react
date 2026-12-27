# Trip wires

Things that have cost time in this repo, and what to do instead. CLAUDE.md
links here.

**Last reviewed: 2026-12-25**

- **Add one** when something surprises you and the fix is not obvious from
  the code: what happened, then what to do. Keep it to a few lines.
- **Review** when the date above is over a month old, or when you touch the
  area an entry is about: check that each entry is still true (run the
  command, read the file it names), fix or delete it, and update the date.
  A wrong trip wire is worse than none.

## Looking at the app

- **A headless browser can't load the API.** The Worker API is behind
  Cloudflare Turnstile; a headless browser gets 401 on `/forecasts/real` and
  `/passes`, and the page stays on "Weather loading…". Don't retry it: seed
  the forecast cache instead with `scripts/seededScreenshot.mjs` (usage in
  its header). It writes `weatherForecastCache` in localStorage
  (`{ forecast, timestamp, dataSource, version: '1.0' }`, version =
  `CACHE_VERSION` in `src/utils/forecastCache.ts`), opens the page at
  390 × 844 and screenshots it. Open-Meteo (Near me, today at a place) and
  NWS alerts need no auth, so today's detail loads for real.
- **Slugs come from a location's `description`, not its `name`**
  (`utils/slug.ts`): "Mount Rainier Paradise Visitor Center" →
  `mount-rainier-paradise-visitor-center`. A wrong slug shows "Location not
  found".
- **The location-day page needs hourly data.** A day with no `hours` shows
  "No hourly data available for <date>" instead of the page.
- **A headless browser has no notch.** `env(safe-area-inset-*)` is always 0
  there, which is how the Settings header ended up under the Dynamic Island
  unseen. Use `--safe-top` / `--safe-bottom` / `--safe-left` /
  `--safe-right` (src/index.css) instead of `env()`; `yarn test:iphone` sets
  them to an iPhone 16 Pro Max's, upright and turned to landscape. Its WebKit
  needs `yarn playwright install webkit` after a Playwright upgrade, and
  desktop WebKit draws the app's 12px scrollbars (iOS doesn't), so the test
  hides them.
- **First load on the dev server is slow** (~20 s while Vite optimizes
  dependencies). Wait for content, or pass `--timeout 60000`.

- **iOS home-screen app: the bottom bar floats ~60pt up** over an empty
  band. An iOS bug (WebKit 313800), not our CSS: after the keyboard closes,
  an app switch or a rotation, the viewport stays shorter than the screen
  and `bottom: 0` follows it. CSS (`100dvh`, `-webkit-fill-available`,
  `position: fixed` on html) doesn't fix it. `utils/viewportHeal.ts` hides
  `#root` for one reflow, which makes WebKit measure again; it only runs in
  an iOS standalone app and can only be checked on a phone.

- **Measure a sheet only once it has slid in.** The filter sheet and the
  Settings drawer animate for 250 ms, so a test that measures right after
  the tap sees them half off screen (a drawer at x = 1100 on a 956-wide
  page looks like sideways overflow). `e2e/iphone` waits with `settled()`
  (no running animations).
- **Safari doesn't focus a button you tap**, so a test of "focus goes back
  to the opener" must open it from the keyboard (`focus()` then Enter).
- **`focus()` does nothing on an element that is still `visibility:
hidden`**, which is what a `visibility` transition gives on its first
  frame. The sheets' backdrops show at once on open and hide only after the
  fade (`visibility 0s 250ms`), so `useModal` can move focus in.

- **Members-only views need a signed-in user.** The Trip Reports tab shows
  the sign-in prompt in a headless browser. To see it as a member, seed
  localStorage `weather-api-session` with `{ token, expiresAt, refreshToken,
  user: { email, role: 'user' } }` before loading; API calls still 401
  (the token is fake), but the tab draws. Google's button renders with any
  client id (`VITE_GOOGLE_CLIENT_ID=x.apps.googleusercontent.com yarn
  dev`); signing in needs the real one and an authorized origin.

## Code splitting

- **Importing anything from a lazy page puts the page in the main bundle.**
  `Region.tsx` once imported `webcamsPath` from `RegionWebcamsPage`, so the
  "lazy" webcams page and all the camera code loaded with the grid. Keep
  helpers that eager code needs in `model/` or `utils/`
  (`model/webcams.ts` `webcamsPath`, `webcams/reloadWebcams.ts`), and after
  a change check `yarn build` still lists the page as its own chunk.
- **A lazy page's CSS loads last, so its global selectors win.** With one
  CSS file, `LocationDetail.scss`'s stray `td.weekend` (5% blue) came after
  the grid's 55% orange and quietly overrode it; split out, the orange
  showed. Scope rules to the component's own class. To list selectors that
  a chunk shares with the main CSS, compare `build/assets/*.css` with
  `index-*.css` after `yarn build`.

## Formatting and checks

- **Don't run `yarn prettier:fix`.** About 19 files under `src` were never
  formatted, and it rewrites all of them. Format only what you changed:
  `npx prettier --write <files>`. (`yarn lint` doesn't touch unrelated files.)
- **Tests and the build don't type-check.** Run `yarn typecheck` too (the
  pre-commit hook does).
- **A `:root` token outside `styles/design-system.scss` wins over it** if its
  file loads later, without any warning: `SummaryTable.scss` once made muted
  text `#9fa5b8`, under the contrast rule. Define tokens only there, and
  check the built CSS (`grep -o -- '--color-text-secondary:[^;}]*'
build/assets/index-*.css`) when touching them.

## Deploying

- **"Push to dev"**: commit on the feature branch and push it, then merge
  it into `dev` and push that. Render builds `dev` to
  dev-weather-react.onrender.com. Production is `master` (DEPLOYMENT.md).

  ```bash
  git push origin <branch>
  git checkout dev && git pull && git merge --no-ff <branch>
  git push origin dev && git checkout <branch>
  ```
