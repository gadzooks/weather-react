# Deployment Guide

How weather-react gets from a commit to the live site. Checked against the
workflows, the branches and the live sites on 2026-12-16.

## In short

- **Production deploys from `master`.** The Render static site
  **`prod-weather-react-static`** watches `master` and redeploys on every
  push. Release = push (or merge) to `master`; nothing else is needed.
- **QA** follows `master` too: CI merges `master` into `qa` after each push.
- **Dev** gets PR branches: CI merges an open PR to `master` into `dev`.
- GitHub Actions runs a type check, lint, tests and a build, and its deploy jobs only
  merge into `dev` / `qa`. Render builds each branch itself; CI's build is
  not what gets served.

## Environments

| Env        | Render service              | Branch   | URL                                                                                                                       |
| ---------- | --------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------- |
| Production | `prod-weather-react-static` | `master` | https://weather.weekendwanderings.com (Render URL: https://weather-react-static.onrender.com, from before it was renamed) |
| QA         | QA static site              | `qa`     | https://qa-weather-react.onrender.com                                                                                     |
| Dev        | Dev static site             | `dev`    | https://dev-weather-react.onrender.com                                                                                    |

**Not production:** https://weather-react.onrender.com is an old Create React
App service that no longer updates. The disabled prod jobs in `ci.yml` still
health-check it (see below).

## Releasing to production

```bash
# On the feature branch, with tests passing
git fetch origin
git merge origin/master        # pick up Dependabot bumps etc.
corepack yarn test && corepack yarn build
git push origin <branch>
git push origin <branch>:master   # fast-forward master → Render deploys prod
```

Then:

1. CI runs on the `master` push (`gh run list --branch master`). The
   `deploy-qa` job merges `master` into `qa`, so QA redeploys too.
2. Render builds `master` on `prod-weather-react-static` (a few minutes).
3. Check the live site has the new build: the `/assets/index-*.css` and
   `index-*.js` names in https://weather.weekendwanderings.com's HTML change.

Render starts its build on the push itself; unless the service is set to
wait for CI checks (Render → Settings → Auto-Deploy), it does not wait for
GitHub Actions. Run the tests and build locally before pushing to `master`.

Direct pushes to `master` are allowed (no required PR or approval as of
2026-12-16).

## GitHub Actions

### CI (`.github/workflows/ci.yml`)

Runs on pull requests and pushes to `dev`, `qa` and `master`.

| Job                                                   | Runs when                                                         | Does                                                                                          |
| ----------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Lint, Unit Tests                                      | always                                                            | ESLint, Vitest                                                                                |
| Build                                                 | after Lint and Unit Tests                                         | `yarn build`, uploads the build artifact                                                      |
| E2E Tests                                             | never (`if: false`)                                               | Playwright, disabled                                                                          |
| Deploy to Dev                                         | PR into `master`, not Dependabot, `ENABLE_DEV_DEPLOY=true`        | merges the PR head into `dev` and pushes; Render deploys dev; health check                    |
| Deploy to QA                                          | push to `master`, `ENABLE_QA_DEPLOY=true`                         | merges `master` into `qa` and pushes; Render deploys QA; health check                         |
| Deploy to Production, Deploy to Production (Skip E2E) | push to `master`, `ENABLE_PROD_DEPLOY=true` (not set, so skipped) | only waits and health-checks the old `weather-react.onrender.com`; Render deploys prod anyway |

### Deploy to Production (`.github/workflows/deploy-production.yml`)

Manual (`workflow_dispatch`, type `deploy`). It force-pushes `master` to a
`prod` branch and health-checks https://weather.weekendwanderings.com.
**No Render service builds the `prod` branch**, so this workflow does not
deploy anything; production already follows `master`. The `prod` branch is a
leftover and may lag behind `master`.

### Dependabot (`ci.yml` job `dependabot-merge`)

Squash-merges a Dependabot PR into `master` when lint, tests and the build
passed and every update in it is a minor or patch (from 1.0 up) or fixes a
high or critical advisory; that deploys production like any other push.
Other Dependabot PRs wait for a person. With the `PAT_TOKEN` Dependabot
secret the merge starts CI on `master` (and so `qa`); without it, `qa` picks
it up on the next push.
See [docs/DEPENDABOT.md](docs/DEPENDABOT.md).

### Repository variables

GitHub → Settings → Secrets and variables → Actions → Variables:

| Variable              | Current | Effect                                                  |
| --------------------- | ------- | ------------------------------------------------------- |
| `ENABLE_DEV_DEPLOY`   | `true`  | PRs into `master` are merged into `dev`                 |
| `ENABLE_QA_DEPLOY`    | `true`  | pushes to `master` are merged into `qa`                 |
| `ENABLE_PROD_DEPLOY`  | unset   | the CI prod jobs are skipped (they don't deploy anyway) |
| `SKIP_E2E_FOR_DEPLOY` | unset   | only used by the skipped "Skip E2E" prod job            |

## Render configuration

All three are Render **static sites** with auto-deploy on their branch.

- **Build command:** `./build.sh` (or `corepack yarn install && corepack yarn build`)
- **Publish directory:** `build` (Vite's `outDir` in `vite.config.ts`)
- **Node:** 24.x (`NODE_VERSION`)
- **Yarn:** 4 via Corepack. Call `corepack yarn`; don't run `corepack enable`
  (Render's Node install is read-only: `EROFS ... unlink '/usr/bin/pnpm'`).

`render.yaml` is a blueprint for a single service (`weather-react-cicd`); the
live services are configured in the Render dashboard, not from it. Its
`staticPublishPath: dist` is out of date (the build goes to `build`).

### Environment variables (per service, Render dashboard)

- `VITE_WEATHER_API` – the API base URL (the Cloudflare Worker from
  weather-expressjs; staging is https://staging-weather-api.weekendwanderings.com)
- `VITE_TURNSTILE_SITE_KEY` – the Worker's session auth (`src/api/session.ts`)
- `VITE_GOOGLE_CLIENT_ID` – Google sign-in for members (`src/api/googleSignIn.ts`);
  without it no sign-in shows. The public client id is in `.env.example`.
- `VITE_DATA_SOURCE` – `real` (or `mock`)

No `.env*` file except `.env.example` is in git, so these come only from
the dashboard. Vite bakes them into the build: after changing one, trigger
a new deploy (Render → Manual Deploy).

Features that need the API side: pass conditions need the
`WSDOT_ACCESS_CODE` secret on the Worker for that environment (until it is
set, `/passes` returns 503 and the app shows no pass lines).

## Rollback

- **Fastest:** Render dashboard → `prod-weather-react-static` → Events →
  roll back to the previous deploy. Note the next push to `master` deploys
  again.
- **In git:** `git revert <bad-commit>` and push to `master`; Render deploys
  the revert.

## Troubleshooting

| Problem                             | Check                                                                                                                               |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| CI fails                            | `gh run view <id> --log-failed`; reproduce with `corepack yarn lint`, `test`, `build`                                               |
| Prod didn't change after a push     | Render → `prod-weather-react-static` → Events for a failed build; compare asset names in the live HTML                              |
| Users still see the old version     | The PWA service worker serves the previous build first and updates in the background: reopen the app, or hard refresh (Cmd+Shift+R) |
| Env var change not showing          | Vite bakes env vars at build time: redeploy                                                                                         |
| `yarn lint` changed unrelated files | It is `eslint ./src --fix`; restore files you didn't mean to touch before committing                                                |
