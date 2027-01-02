# UX design

How this app should look and behave. Every UI change follows it; CLAUDE.md
imports this file. When code and this document disagree, fix one of them.

## Who it is for

One question: **where and when should I go outside this week?** The app is
read on a phone, often outdoors in sun or at a trailhead, at arm's length, in
a hurry, sometimes offline. Desktop works, but the phone is the design target
(390 × 844, iPhone).

## The three goals

1. **Mobile first.** Design at 390px wide, then let wider screens add
   columns. Thumbs, not cursors: big targets, swipes, nothing on hover.
2. **Easy to read.** Ease of reading always wins over fitting more in. Large
   type, strong contrast, numbers that line up, words instead of icons
   where the meaning isn't obvious.
3. **Dense but not overwhelming.** Show many places and days on one screen,
   but give each cell one answer. Density comes from removing things
   (borders, glow, repeated labels, values that don't matter today), never
   from shrinking the text.

## Hard rules

These apply to every change. A change that breaks one needs a reason written
in the code.

| Area        | Rule                                                                                                                                                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Text size   | Body text and table values ≥ 1rem (16px). Secondary text ≥ 0.85rem. Nothing a user needs to read below 0.8rem. Use rem so the font-size setting scales it.                                                                           |
| Contrast    | WCAG AA: 4.5:1 for text, 3:1 for icons and large text. Muted text no darker than `#b4b9c9` on the dark surfaces. Check the light theme too.                                                                                          |
| Width       | Tables, charts and lists fill the screen on phones (edge to edge is fine). No fixed pixel widths over 360px, no horizontal page scroll. If columns don't fit, combine values or drop the least useful column; don't shrink the text. |
| Tap targets | ≥ 44 × 44px. A whole row or summary line can be the target.                                                                                                                                                                          |
| Disclosure  | The answer first, the detail one tap away. Buttons with `aria-expanded`, not hover.                                                                                                                                                  |
| Semantics   | Real `<button>`s and links, `<th scope>` in tables, words in column headers, `aria-label` on any icon that stands alone.                                                                                                             |
| Numbers     | `font-variant-numeric: tabular-nums`, right-aligned in columns, always with units (°, %, ", mph, mi).                                                                                                                                |
| Motion      | Only to explain a change (a day sliding in, a message fading). Alerts don't move. Respect `prefers-reduced-motion` for all of it.                                                                                                    |
| One truth   | The condition (icon, label) comes from `utils/dayCondition.ts`, the hiking score from `utils/hikeScore.ts`, alert days from `utils/alertDays.ts`. A view never works these out on its own.                                           |

## How to be dense without overwhelming

Tools, roughly in the order to reach for them:

- **Show a value only when it matters.** The grid shows rain chance only from
  30% (`PRECIP_CHANCE_SHOWN`), snow only when it adds up, feels-like only
  when it differs from the temperature. An empty spot reads faster than "0%".
- **A main value with a quieter one under it.** High over low, rain chance
  over cloud cover, condition over cloud %. The main value is 1.05rem
  semibold in the primary text colour; the second is 0.9rem in
  `--color-text-secondary`. One table column then carries two facts.
- **One icon per cell.** The condition icon says snow, rain, showers or sun.
  No extra badges, glows or second icons in the same cell.
- **Drop columns on narrow screens, not text size.** Columns marked
  `.col-wide` (UV, visibility) only show above 480px; the location table's
  moon column (`.col-moon`, an icon header) from 421px, so a Plus or Pro
  Max iPhone has it.
- **Group, don't box.** Region heading rows and thin row dividers
  (`rgba(255,255,255,0.07)`) instead of cards, borders and shadows around
  everything.
- **Colour means something, or it isn't there.** See the colour table below.
  Plain values use the plain text colour.
- **Collapse the long tail.** Many alerts collapse into one "5 weather
  alerts" line; trip reports are a tab.

Signs a screen has become overwhelming: glow or drop shadows on icons, more
than two text colours in one row, ALL-CAPS small labels, badges on badges,
anything animating on its own, a row that needs reading twice.

## Colour

Dark theme first; every colour has a light-theme counterpart.

| Meaning             | Dark                                            | Light                            | Used for                                        |
| ------------------- | ----------------------------------------------- | -------------------------------- | ----------------------------------------------- |
| Text                | `#e8eaf0`                                       | `#1a1a1a`                        | Values, names                                   |
| Muted text          | `#b4b9c9` (darkest allowed)                     | `#555`                           | Second values, labels                           |
| Accent / link       | `#6b9bd1`                                       | `#1976d2`                        | Links, current day chip, header buttons         |
| Rain worth noticing | `#6fb1ff`                                       | `#1565c0`                        | Rain chance ≥ 30%                               |
| Weekend             | `#5fd3e6` (day pages), orange (grid)            | `#00838f`                        | Saturday and Sunday labels                      |
| Alert               | `#ff5a4a`, tint `rgba(255,69,58,.16)`           | `#c62828`, `rgba(229,57,53,.12)` | Alerts, and a pass's restriction. Nothing else. |
| Hike score          | green / amber / red tints                       | darker versions                  | Great / Fair / Poor                             |
| Filter match        | green 1.5px outline                             | darker green                     | Home-grid cells that match the filter           |
| Pass open           | green `#8fd694`                                 | `#2e7d32`                        | "Open" / "No restrictions" on a pass line       |
| Just updated        | green `#8fd694`                                 | `#2e7d32`                        | "✓ Updated just now", "Link copied"             |
| Avalanche danger    | danger scale: green, yellow, orange, red, black | same                             | Danger chips only (dark text; white on black)   |
| Conditions          | `styles/conditions.scss` (`.wi.cond-*`)         | same file                        | Weather icons                                   |

Surfaces: app `#16181f`, page `#1a1d26`, tables and cards `#242831`, table
headers `#2d323d`. Light: white, with neutral grey (`#f0f1f4`) headers and
region rows; orange belongs to weekends only. Tokens live in `src/styles/design-system.scss`.

## Type

- The system font (SF Pro on an iPhone) for all text: it is made for small
  sizes on screens and needs no download. No web fonts, no monospace except a
  commit hash. Numbers are tabular everywhere (`body` sets it).
- Page title 1.2rem bold (wraps, never truncated); subtitle 0.95rem muted.
- Table body 1rem; main values 1.05rem semibold; second values 0.9rem;
  column headers 0.85rem semibold in words ("Rain", "Wind", "Hike").
- Line height 1.15–1.25 in tables, 1.5 in paragraphs (alert text).
- Labels, headers and weekday names in sentence case ("Font size", "Sat"):
  no `text-transform: uppercase`, no letter-spacing. Small capitals are
  harder to read, and they hid labels below the size floor.
- Names in tables and the grid are not underlined: the row is the target,
  and a column of underlines is noise. Underline only links inside running
  text, and a title that is also a link (the location-day page's place).

## Layout and spacing

- Page padding 12px on phones (`0.75rem`); tables run edge to edge below
  480px.
- Row heights: 44px minimum. Dense lists (date page, one row per location)
  aim for two short lines, about 44–52px. Per-day tables (location page)
  use 56px.
- Vertical gaps between page blocks 4–8px; avoid stacked margins of 16px+
  above the first useful content.
- Sticky table headers and, on the grid, sticky location column.
- Mobile shell: `viewport-fit=cover` with safe-area padding, no overscroll
  bounce, no tap flash, no text selection on controls.

## Navigation and gestures

- **Bottom bar** (`common/BottomNav`): Near me · Places · Filter · Settings, always on
  screen, like an app's tab bar. One 44px row, icon beside label, over half
  the home-indicator inset (the indicator only needs the bottom of it). Near me opens the forecast
  where you are; Places opens the full grid (on it already,
  it scrolls to the top); Filter opens the filter sheet in place on the grid
  and the date page (`pageHasFilter`), on the grid from any other page, and
  shows a green dot while a filter is on; Settings opens the
  drawer. The page pads by `--bottom-nav-height` (index.css) so nothing
  ends up behind it, and the grid's own scroll box ends where the bar
  starts (`useGridFitsScreen` in `SummaryTable`). Anything else fixed to
  the bottom (toasts) sits above it. iOS can leave an installed app's
  viewport short, lifting the bar off the bottom; `utils/viewportHeal.ts`
  puts it back.
- **Sheets**: the filter sheet rises from the bottom, the Settings drawer
  from the right; a tap outside, Escape, or Filter / Settings in the bar
  again closes them, and the filter sheet also drags down by its grab bar,
  as on iOS. While one is open the page under it is out of reach (`inert`),
  except the bottom bar. Both clear the insets in landscape too.
- **Page header** (`common/DayNavHeader`): a breadcrumb trail
  (`common/Breadcrumbs`, compact: "⌂ › North Cascades", 0.9rem, every
  crumb a link in semibold accent, separators in muted text, not faded;
  the page itself is the title, not a crumb), then ‹ · title / subtitle ·
  ›, all 44px. Places is always a home icon (`placesCrumb`, labelled
  "Places"). Used by the date, location, location-day and webcams pages.
  The trail's Places works like the bottom bar's (`useGoHome`). The
  location-day page has no separate trail: the trail is its title
  (`trailAsTitle`: "⌂ › Cities" over "Bonney Lake", the place on its own
  line, 1.2rem bold and still a link), with the date under it. A one-region
  grid has the full-size trail ("⌂ / North Cascades") as its title.
- **Day strip** (`common/DayStrip`): every forecast day as a 44px chip; the
  current day is filled with the accent colour and kept centred; alert days
  are tinted red.
- **Swipe** left = next, right = previous, like turning a page: days on the
  day pages, locations (home-grid order) on the location page. The content
  follows the finger and the next page slides in from that side. A swipe
  can start on rows and buttons, but not on things with their own sideways
  movement (a scrolling strip, a chart, a form control). Swipe pages set
  `touch-action: pan-y` and reach down to the bottom bar (`.swipe-page`,
  `useFillScreen`), so the empty space under short content swipes too.
- **History:** stepping (‹ ›, swipe, day strip) replaces the history entry,
  so browser back leaves the page instead of walking back through days.
  Places returns to the grid at its scroll position when you came from the
  full grid; from a one-region grid (`/?region=…`) it opens `/` instead.
- New pages open at the top (`<ScrollRestoration />`); the grid restores its
  own scroll position.
- Don't add swipe where horizontal scrolling already lives (the home grid).

## Alerts

Alerts are the one thing allowed to stand out, but steadily: they are there
to be seen, not to pull the eye. Nothing about them moves. Each view marks
them in the way that fits it:

| View                      | Alert days / rows                                            | Alert text                                           |
| ------------------------- | ------------------------------------------------------------ | ---------------------------------------------------- |
| Home grid                 | Whole cell tinted red; one red bolt per place                | One line after the grid's last row, tap for places   |
| Date page                 | One red bolt per place, in the first column                  | One box at the top; a bolt shows its place's alerts  |
| Location page             | Covered days tinted; one bolt per day in the first column    | One box at the top (what, until when), tap to open   |
| Location-day page         | Day-strip chips tinted                                       | That day's alerts in one box at the top              |
| Near me, today at a place | Strip tinted; red rail on the hours, named where each starts | One line under the headline, full text at the bottom |

- WSDOT pass reports become alerts only for chains required (for cars) or a
  closure now (`utils/passStatus.ts`); they cover today and read "WSDOT
  report 7:09pm" instead of "until …". Traction tires and other
  restrictions turn the pass's status words red, but are no alert; "closed
  for winter" is muted.
- Alert lists sit in one box per list, in the alert red: a thin red
  edge and a soft red wash (`alerts/AlertDetail.scss`). Alerts inside a
  box are rows under thin dividers, never boxes in boxes. Red marks only
  the box, bolts, letters and chevrons; the text keeps the text colours.
  An opened alert labels its parts "What", "Where", "When" (0.85rem
  semibold, not capitals) beside muted text. Older NWS alerts in ALL CAPS
  are lowered (`sentenceCase`, `utils/parseAlertDescription.ts`), keeping
  days, months, time zones and roads ("Until 6 pm PST Saturday", "I-90");
  an all-caps area becomes a title ("Cascades of Pierce County").
- The tint is a soft red over the cell's own background with a thin red
  top edge (inset shadows), so weekends and the current day still read
  through it. The weekend cells' own shadows are more specific, so
  `styles/alerts.scss` names `td.weekend.alert-for-this-day` too.
- The home grid only says that there are alerts, and when: a place has
  one red bolt (`alerts/AlertMark`) instead of a letter per alert, its
  alert days are tinted, and
  the list under the grid is one line, "16 weather alerts · until Sat
  6pm" (one alert: its name). A tap lists the places with alerts, in the
  grid's order and by name (`alerts/GridAlerts`): what each one's alerts
  are, each hazard once by its most serious kind still in effect
  (`alertHazard`, `kindRank`), and "until Sat 11am · 3 alerts". A place,
  tapped there or by its bolt in the grid, shows only its own alerts,
  open in full with only its own area's text, and "All 16 weather alerts"
  to go back (`alerts/PlaceAlerts`). No letters there. A one-region grid
  works the same way.
- The date, location and location-day pages put two or more alerts in
  one box too (`groupAbove={1}`): "3 weather alerts · until Sat 6pm" over
  what they are, each hazard once by its most serious kind still in
  effect ("Winter Storm Warning, High Wind Watch"). A tap lists them.
  One alert shows as itself.
- Tables mark alerts with one bolt per row, never a letter per alert (a
  place in a storm had a column of six letters, rows three times as
  tall). On the date page a place's bolt shows just that place's alerts
  in the box at the top, open, with "All 9 weather alerts" back, as on
  the grid. In the location table a day's bolt opens its alert, or the
  box when the day has several; the tint already shows which days.
- One entry per event and end: NWS issues one alert per group of zones,
  each with its own id and details, and "My location" adds copies. The
  store makes them one alert with one entry per area
  (`features/forecast/groupAlerts.ts`), so it is one alert on every
  page. The same event with another
  end stays separate (the end is what people plan around).
- The list goes watches and warnings first, then advisories and
  statements.
- With a filter on, the full grid lists only alerts of the places it
  still shows.
- Letters (A, B, …) only on Near me and today at a place, where the
  strip and hour rows need to say which alert is which; they come from
  the forecast's full alert list, and the full text at the bottom
  carries them too.
- A one-region grid (`/?region=…`) lists only the alerts of its own
  locations, and has no alerts column when they have none.
- A bolt (or a letter on Near me) jumps to its alerts in place (`utils/alertLink.ts`): no router
  navigation, so the page doesn't re-render.
- An alert that has ended goes at that moment (`useAlertClock`): its
  tint, letter, bolt and summary (`alertsForDate(..., now)`; the lists
  leave it out). Letters still come from the full list, so the others
  keep theirs.
- A filter fades a non-matching cell's contents, not the cell, so an alert
  day keeps its full red tint.
- One-line summary: event name and "until Tue 1pm", then where: "2
  areas: Foothills and Valleys of Pierce and Southern King Counties;
  Central King County" (a shared "… of" said once; too long, "3 areas,
  including …"), or on a place's page just that place's own area. An
  alert with one area names it only when the list has the same event
  twice; a long list of zones ends ", and more". Opened, it shows what,
  where and when (`alertArea`, `parseAlertDescription`; NWS's own
  capitals are kept). Several areas: what they all say alike once, then
  a short section per area with only what differs and its own weather.gov
  link, the place's own area first. Impacts and precautions (mostly stock
  wording) sit behind "More: impacts, what to do" (`aria-expanded`),
  shown once when every area says the same. A bolt links to it
  (`#alert-id`, or the box), opening a collapsed group if needed. The grid's list is inside its scroll box (the grid fills
  the screen, so nothing below it could be reached); there, an open alert and the list end with
  "Back to top".

## The views

**Home grid** (`/`): rows of locations by region, columns of days. On a
phone: high temperature and names 1rem, rain chance 0.8rem, about five days
on screen with the rest a sideways scroll away (phone sizes live in one block
at the end of `DayCell.scss`). Each cell is one answer: condition icon, high temperature, and rain chance or snow only
when it matters. Lows live on the day pages and in the filter. Weekends
tinted. Date headers are plain text, weekday over date (weekends orange,
today in the accent colour), and the whole header cell opens the date. The bottom bar's Filter opens a sheet; non-matching cells fade, and
a one-line summary of the active filter (tap to edit, ✕ to clear) sits above
the grid. With no filter on, nothing sits above the grid but the one-time
"📍 My location" button. Tap a cell for that location's day; a date header
for that date; a location name for the location.

**Near me** (`/near-me`): the next hours where you are, and where the app opens
once "My location" is on. Its first line names the nearest town ("2 mi NE of
North Bend", or just "North Bend" within a mile) and the elevation; the grid's
row says "Near North Bend" instead of "My location". One sentence leads, in the largest type in the app:
"Rain in about 40 min", "Rain for about 90 min", "Dry until about 7pm",
"Rain tonight". It always says "about", gets rounder with distance, and puts
storms first; a quieter line adds until when, how much, or a chance of some
sooner. Then one line for alerts ("Flood Watch · until Thu 6pm", or "2 alerts
until Thu 6pm", the latest end; it jumps to the full alerts at the bottom of
the page), the 24-hour strip (one bar per 15 min, full width, night
shaded, snow paler than rain, faded where estimated, alert hours tinted red; a
scale in words, light, moderate, heavy; left out when dry; a finger on it,
or arrow keys, reads out its 15 minutes above it: rain, temperature, gusts and
any alert, opening on the first rain), now,
tonight (low, rain or snow, strongest gust, freezing level), and 48 hours by
the hour, with a small sunrise or sunset icon and time under the hour it falls
in; tap an hour for its 15-minute steps. An alert's hours have a red rail down
the left, and a tinted red line over the hour it starts in (the first hour, if
it already has) names it and jumps to its full text. Offline it keeps the last
forecast, says so and how old it is, and drops "now" after 3 h. Before opting
in it explains itself in a few lines with one button, and asks for nothing.

**Landing page** (`/welcome/`, static HTML): the first visit to `/` only, once. The
question the app answers as the title ("Where and when to go outside this
week"), one line under it, and two buttons: "See the forecast" (filled) and
"Forecast where I am" (outlined). Then one section per main feature, each a
heading, a sentence, three ✓ points and a real screenshot in a phone-shaped
frame; beside each other from 48rem, alternating sides. Short "little things"
in a grid of cards, the buttons again, then sources and the disclaimer. No
members-only features. A round ✕ floats top right, always on screen (no
bottom bar here): back to the page it was opened from, else the grid. Large type is allowed here (title up to 3.25rem);
everything else follows the hard rules.

**My location**: opt-in, never asked for before the user taps "📍 My
location". It is a normal grid row under "Near you", at the top. It updates
quietly; a status line shows only while finding the position or when an
update fails, and the last forecast stays visible with its age ("Showing the
forecast from 2 h ago").

**Loading**: the first load (no cached forecast) shows the home grid's shape
in soft placeholder blocks, one slow pulse (still with reduced motion), under
"Loading forecast…". No other spinner while it shows.

**Refresh**: a forecast over an hour old refreshes by itself on open, on
return to the app and on coming back online; nothing asks first. Only a
failure shows ("Failed to update forecast", with Retry, stuck to the top of
the screen). "Forecast updated" confirms only a refresh the user asked for.

**Refresh feedback**: a refresh the user asked for answers at once and shows
until it is done, for 0.6 s at least, so a fast one is still seen.

- **Pull to refresh** (`ui/PullToRefresh`; every page with a forecast or cameras):
  the content follows the finger, a ring fills, and the words go from "Pull to
  refresh" to "Release to refresh". Let go and the gap stays open with a
  turning ring and "Updating…", 10 s at most. A sideways move is a swipe. On the
  grid it works once the grid itself is scrolled to its top.
- **Buttons** (`ui/RefreshButton`): disabled, with a spinner and "Updating…",
  at the same width. Refresh forecast in Settings; Try again after a
  failure. Near me and today at a place have no Refresh button: they keep
  themselves fresh, and pull to refresh is there.
- The result: on Near me and today at a place, a passing "✓ Updated just
  now" (`ui/JustUpdated` with `vanish`: green, fades out after 4 s); the age
  stays only when the forecast is old or didn't update. Webcams keep their
  age line, green with a tick for its first minute. Or why it failed, with
  Try again. Pages without an age line show the green "Forecast updated"
  toast. With reduced motion the ring stays still and the message goes
  without fading; the words say it.

**Date page** (`/:date`): one day, every location. Header, day strip, a
sunrise/sunset/moon line, alerts, then a compact table: location, weather
(icon + high over low), rain (chance over cloud), wind, hike score. Tap a row
for that location's day; tap the hike score (▾) for why it scored that way,
in a row under it (`common/HikeScore`, one open at a time). The grid's
filter applies: places that don't match this day are left out (regions with
none left too), and the same one-line summary sits above the table ("High
≥70° · 4 of 23 places", tap to edit, ✕ to clear); with no match, "No places
match these conditions on Thursday" and Clear filter.

**Location page** (`/location/:slug`): header with ‹ › between locations,
alerts first, then Forecast / Cams / Trip Reports tabs (`common/PageTabs`;
a tab shows only where it has something: Cams where the region has cameras,
Trip Reports for members where there is a WTA region; no tab bar when only Forecast is left). Forecast: the chart
(`LocationDetailChart`, plain SVG: one column per day, a high-low bar coloured
by temperature, rain and snow in a panel of their own below, never a second
axis; the chosen day in words above it, not in a floating tooltip; tap, drag
or arrow keys choose a day), then a
table with one row per day (day, condition over cloud, high over low, rain,
hike, with the same ▾ reasons as the date page). Cams (only where the region
has cameras): its webcams. Trip Reports: NWAC's avalanche forecast first
(below), then WTA's reports. Tap a day for the hourly page.

**Avalanche forecast** (`avalanche/AvalancheForecast`, top of the Trip
Reports tab on the location and one-region pages): only for places inside an
NWAC forecast zone (a city has none, so nothing shows), not off season, and
nothing while it loads. "Avalanche forecast · Tomorrow", then one row per
zone: the danger as a chip in the danger scale's colours with its number and
word ("3 Considerable"), the zone's name, and NWAC's travel advice under it
in muted text. A tap opens the forecaster's bottom line, danger above, near
and below treeline for that day and the next (just the number), the
avalanche problems and "Full forecast on NWAC ›". It ends "From the
Northwest Avalanche Center", then "For information only, not a safety tool…
we accept no liability for any harm" in muted text.

**Avalanche danger on a trip report** (`avalanche/HikeAvalanche`, under each
card's header, full width): for a hike that reaches an NWAC band, one line,
"Avalanche [3 Considerable] on steep open slopes up to 3,900 ft today ▾"
(only the chip coloured; "on Lake Valhalla" when the report has several
trails; "· Challenging terrain" with a terrain entry; "where avalanche paths
cross the trail" below every band). The danger is on slopes, never "on the
trail". ▾ opens the reasons under it, one card at a time, without opening the
report: zone and forecast day, elevations and bands, danger there (a more
dangerous band out of reach is named), "Slopes" where the terrain job
matched the route ("Open steep E–SW slopes rise above this route, about
3,550–6,250 ft…"; nothing when it found none, never "low"), problems on
those bands with their slopes (and "open E–SW slopes lie above this route"
when they match), terrain, the next day if it differs, then "Trailhead
elevation estimated", the map data credit when Slopes shows, "For
information only, not a safety tool; we accept no liability for any harm",
and "Full
forecast on NWAC ›". Unrated: "No avalanche rating today
· Olympics" in muted text; an expired forecast says so; out of season, below
every band, or outside every zone: nothing. The reports show first; while a
card's hike and forecast load, it says "Checking avalanche danger…" with a
spinner in that place (not out of season). The reasons end with "How this is
worked out ›": `/avalanche-danger`, the same in plain words (a page of text,
1rem at line height 1.5, numbered steps, the danger scale with its chips).

**Webcams** (`/cams/:region`, and the Cams tab of the location, location-day
and one-region pages): one card
per camera, image edge to edge with its name and source under it, "Updated
8:24 pm · every 5 min" and Reload on top. Images reload every 5 minutes
while on screen, and on a visit or return to the app only once 5 minutes
have passed (paused in the background and offline). Reload answers the tap:
"Reloading…", and each picture dims until its new image is in. A pass road
with many cameras (Snoqualmie, Stevens) is one carousel: swipe or ‹ West /
East › (small, in the link colour), with the camera's name over its road and
milepost ("I-90, milepost 58", semibold) between them, and round ‹ › on the
picture's edges (a dark disc, so they read on snow). On every visit, until
the first step, "‹ Swipe for more cameras ›" sits on the picture. A tap on a
picture asks before leaving the app: "See this camera on WSDOT?" with Cancel
and Open on WSDOT ›, on the picture itself. Images load only when shown; big ones (over
~1 MB) wait for a "Show image · 2 MB" tap. ‹ › and swipe step through
regions with cameras. Reached from 📷 in a grid region heading; a one-region
grid (`/?region=…`) shows the same in its Cams tab. Passes must not push the
cameras down. Above the cameras, one row per mountain pass, in columns like
a table so the statuses line up: the name without "Pass" ("Stevens"), what
it means in a word or two (green "Open"; red for any restriction: "Traction
advised", "Chains" followed by "except AWD/4WD" in plain text when WSDOT says
so, "Closed", "Restrictions"; muted "Closed for winter", one row for all of
them: "Chinook, Cayuse"), and "Details ↓" in the link colour (just ↓ when the word would push any row
wider or onto two lines); a tap jumps to its
report. Below the cameras, "Pass reports": the full name and
status plus temperature,
road condition and report time, or for a pass closed for winter when it
reopens ("Opens Fri, May 22 · in 150 days", or "Usually reopens in late May ·
about 5 months away"), with "WSDOT ›" on the right; a tap opens WSDOT's page.
When WSDOT reports no temperature, this hour's forecast at the pass shows
as "28° forecast".

**Location-day page** (`/location/:slug/:date`): header, day strip, alerts,
a day summary card (the answer: condition, temps, best window, rain
windows), the hour-by-hour chart (`HourChart`: temperature with feels-like
dashed, rain or snow chance as bars, faint under 30%, wind with gusts dashed,
each panel named and on its own scale, night shaded, a gold line at sunrise
and sunset with the time under the hours; the chosen hour in words
above it, noon to start, now today). Today it shows
what Near me does instead of the card and hours: elevation, a passing "Updated",
the headline, strip, now, tonight and 48 hours. If that can't load, the day
view stays, under one line that says so with Try again. Where the region has
cameras, Forecast · Cams tabs sit under the alerts; the tab stays as you step
through days.

**Members**: the Trip Reports tab (WTA's reports, the avalanche forecast and
the danger on each report) is for admins and the Google accounts an admin
listed on `/members`. Anyone may sign in with Google; signed in or not,
anyone else sees no Trip Reports tab at all, and nothing says it exists
(Settings shows only "Signed in as …" and Sign out). Account ends with
"Privacy ›": `/privacy`, a page of plain text like `/avalanche-danger`
(what stays on the device, location, what signing in keeps, which
services see requests). Sign-in lives only in Settings → Account: Google's own "Sign in with
Google" button (its look is Google's to set: pill, full width up to 400px,
dark or outline by theme), or "Signed in as …", what that gives them in muted text, Sign out (outlined)
and, for admins, "Members ›". `/members` is a page of plain rows: email, and
"Added Dec 20, 2026 by …" muted under it; Remove asks once more in place
(Cancel · Remove), never a pop-up. No red anywhere here: errors are words
in the text colour.

**Disclaimer**: Settings → About ends with "For information and fun only…
We accept no liability for any loss, damage or injury from using this app."
Avalanche views repeat it briefly where they are (forecast, reasons, help
page), in muted text, never as a box or a pop-up.

**Avalanche agreement**: no avalanche danger shows until the user agrees it
is for information only, and again every 7 days. Where the forecast would
be, one line: "Avalanche forecast · hidden" over "Shows once you agree it is
for information only ▾" ("A week has passed: agree again to see it" once it
runs out); the tap opens the terms in plain text and one solid button, "I
agree, show avalanche danger". Settings has the same as an "Avalanche
danger" group; once agreed it says until when, with Hide. Places outside
every zone ask nothing. No pop-up: it asks only where the danger would be.

## Light theme

Every rule holds in the light theme. Amber and light blue fail on white, so
use their darker forms (wind amber `#92400e`, rain `#1565c0`). Check both
themes before shipping.

## Before shipping a UI change

- [ ] Look at it at 390px wide, dark and light, with real-looking data
      (long location names, an alert, rain, a weekend).
- [ ] No horizontal page scroll; nothing truncated that a user needs.
- [ ] Text sizes and contrast meet the hard rules.
- [ ] Every target ≥ 44px; every icon-only control has a label.
- [ ] Reduced motion turns animation off.
- [ ] The view uses `dayCondition`, `hikeScore` and `alertDays`, not its own
      logic.
- [ ] A major change (a feature everyone gets, or a new look for the grid,
      Near me, webcams or alerts) updates the landing page: its words and
      `yarn landing:shots` (docs/LANDING-PAGE.md).

## Known gaps

- Weekend colour differs between the grid (orange) and the day pages (cyan).
