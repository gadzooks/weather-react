# Weekend Wanderings Weather

[![CI](https://github.com/gadzooks/weather-react/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/gadzooks/weather-react/actions/workflows/ci.yml)

A mobile-first weather app for planning time outdoors in the Pacific
Northwest. It answers one question: **where and when should I go outside
this week?**

**Live:** https://weather.weekendwanderings.com

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Deployment](#deployment)
- [Dependency updates](#dependency-updates)
- [Documentation](#documentation)
- [Data sources](#data-sources)

## Features

- **Forecast grid**: every place, grouped by region, across the coming days.
  Each cell shows one answer: condition, high, and rain or snow when it
  matters. Weekends are tinted, and a filter (temperature, rain) highlights
  the days that fit.
- **Near me**: the next 48 hours where you are, in 15-minute steps, with a
  plain-language headline ("Rain in about 40 min").
- **Day and place pages**: hour-by-hour charts, a 0–100 hiking score with
  its reasons, sunrise, sunset and moon. Swipe between days and places.
- **Weather alerts**: NWS alerts merged into one entry per event, marked
  steadily on every view.
- **Mountain passes and webcams**: WSDOT pass conditions and live cameras
  per region.
- **Trip reports and avalanche danger** (members): WTA trip reports, each
  with NWAC's avalanche danger for the hike's elevations.
- **Landing page**: first-time visitors see what the app does, with real
  screenshots, before the grid.
- **Works offline**: an installable PWA. The app shell is precached and the
  last forecast is kept on the device.

## Tech stack

| Area           | Choice                                                   |
| -------------- | -------------------------------------------------------- |
| UI             | React 19, TypeScript 5, SCSS (no CSS-in-JS)              |
| State          | Redux Toolkit, normalized (`byId` / `allIds`)            |
| Routing        | React Router 7, with lazy-loaded pages                   |
| Charts         | Plain SVG, no chart library                              |
| Build          | Vite, with `vite-plugin-pwa` (Workbox)                   |
| Tests          | Vitest, React Testing Library, Playwright (iPhone layout) |
| Code quality   | ESLint (flat config), Prettier, Husky pre-commit hook    |
| API            | Cloudflare Worker (the weather-expressjs repo)           |
| Hosting        | Render static site                                       |

## Getting started

### Prerequisites

- **Node.js 24.x**
- **Yarn 4.12** through Corepack, which ships with Node. The version is
  pinned by `packageManager` in `package.json`.

### Install

```bash
git clone https://github.com/gadzooks/weather-react.git
cd weather-react
corepack enable
yarn install
```

### Configure

```bash
cp .env.example .env.development.local
```

| Variable                  | Required | Purpose                                                               |
| ------------------------- | -------- | --------------------------------------------------------------------- |
| `VITE_WEATHER_API`        | Yes      | API base URL: staging, production, or `http://localhost:4000` (local) |
| `VITE_DATA_SOURCE`        | No       | `real` (default) or `mock`                                            |
| `VITE_TURNSTILE_SITE_KEY` | Yes\*    | Cloudflare Turnstile site key for API sessions                        |
| `VITE_GOOGLE_CLIENT_ID`   | No       | Google sign-in for members; without it, no sign-in shows              |

\* Without a Turnstile key the API answers 401 unless you sign in with
Google. For local work, the test key `1x00000000000000000000AA` always passes.

`.env.example` is the only env file in git. The others are ignored, so keep
your values in `.env.development.local` or `.env.local`. Vite bakes `VITE_*`
values into the build at build time.

### Run

```bash
yarn dev
```

Open http://localhost:3000.

## Scripts

| Command                 | Description                                           |
| ----------------------- | ----------------------------------------------------- |
| `yarn dev`              | Dev server on port 3000                               |
| `yarn build`            | Production build to `build/`                          |
| `yarn build:qa`         | Build in QA mode                                      |
| `yarn preview`          | Serve the production build on port 8080               |
| `yarn test`             | Run unit tests once                                   |
| `yarn test:watch`       | Unit tests in watch mode                              |
| `yarn test:coverage`    | Unit tests with a V8 coverage report                  |
| `yarn test:iphone`      | iPhone layout tests (Playwright, WebKit)              |
| `yarn landing:shots`    | Retake the landing page's screenshots                 |
| `yarn typecheck`        | TypeScript check (tests and the build don't check types) |
| `yarn lint`             | ESLint with auto-fix                                  |
| `yarn prettier`         | Check formatting                                      |
| `yarn prettier:fix`     | Format the code                                       |

## Testing

- **Unit and component tests**: Vitest with jsdom and React Testing Library,
  next to the code they test (`*.test.ts(x)`).
- **iPhone layout**: `yarn test:iphone` runs WebKit at iPhone 16 Pro Max
  size, with its safe-area insets, in portrait and landscape. It uses a
  seeded forecast, not the API.
- **Pre-commit**: Husky runs `yarn typecheck`, `yarn lint` and `yarn test`,
  and CI runs the same. Production deploys from `master` without waiting for
  CI, so treat the hook as the gate.

To check offline support, run `yarn build && yarn preview`. Load the page
once, then switch DevTools → Network to Offline and reload. The service
worker runs only in production builds.

## Project structure

```
src/
├── api/          API clients: fetch with retries, session, Open-Meteo, NWS, avalanche
├── app/          Store, typed hooks, data loaders
├── components/   Views, grouped by feature
├── features/     Redux slices and selectors
├── interfaces/   TypeScript types for the normalized forecast
├── model/        Static data: regions, passes, webcams, alerts
├── styles/       Design tokens (design-system.scss) and shared styles
└── utils/        Conditions, hiking score, alert days, dates, hooks
e2e/iphone/       Playwright layout tests
scripts/          Build info and test-forecast helpers
docs/             Design rules, plans and runbooks
```

The architecture, data flow and conventions are described in
[CLAUDE.md](CLAUDE.md).

## Deployment

| Environment | Branch   | URL                                     |
| ----------- | -------- | --------------------------------------- |
| Production  | `master` | https://weather.weekendwanderings.com   |
| QA          | `qa`     | https://qa-weather-react.onrender.com   |
| Dev         | `dev`    | https://dev-weather-react.onrender.com  |

Each environment is a Render static site that builds its branch on every
push. Pushing to `master` releases to production. CI merges `master` into
`qa`, and open pull requests into `dev`.

Render build settings: build command `./build.sh`, publish directory
`build`, Node 24.x, and the `VITE_*` variables above set per service. Render
calls Yarn as `corepack yarn`, because `corepack enable` fails on its
read-only Node install.

See [DEPLOYMENT.md](DEPLOYMENT.md) for the full pipeline, rollback and
troubleshooting.

## Dependency updates

Dependabot opens weekly update pull requests and security fixes. Minor and
patch updates, and fixes for a **high or critical** advisory, merge
themselves once lint, types, tests and the build pass. Every other update
waits for review. See
[docs/DEPENDABOT.md](docs/DEPENDABOT.md).

## Documentation

| Document                                     | About                                               |
| -------------------------------------------- | --------------------------------------------------- |
| [CLAUDE.md](CLAUDE.md)                       | Architecture, data flow and conventions             |
| [docs/UX-DESIGN.md](docs/UX-DESIGN.md)       | Design rules every UI change follows                |
| [docs/TRIPWIRES.md](docs/TRIPWIRES.md)       | Known pitfalls and what to do instead               |
| [docs/LANDING-PAGE.md](docs/LANDING-PAGE.md) | The first-visit landing page and keeping it current |
| [DEPLOYMENT.md](DEPLOYMENT.md)               | Environments, CI/CD, releasing and rollback         |
| [docs/DEPENDABOT.md](docs/DEPENDABOT.md)     | Dependency updates and auto-merge                   |

## Data sources

Forecasts come from Visual Crossing, through the API, and from
[Open-Meteo](https://open-meteo.com/) (Near me). Alerts and place names come
from the [National Weather Service](https://www.weather.gov/). Pass reports
and cameras come from [WSDOT](https://wsdot.wa.gov/). Avalanche forecasts
come from the [Northwest Avalanche Center](https://nwac.us/) through
avalanche.org. Trip reports come from the
[Washington Trails Association](https://www.wta.org/). Trail terrain uses
[OpenStreetMap](https://www.openstreetmap.org/copyright) and the USDA Forest
Service.

The forecasts are for information only. They are not a safety tool.
