# TODO

- Fixed fonts
- fix left column for mobile
- Cloudflare token for the terrain job: the nightly job
  (weather-expressjs `.github/workflows/terrain.yml`) borrows the Worker deploy
  token for now. Make a KV-only one: dash.cloudflare.com/profile/api-tokens →
  Create Token → Custom token → Account · Workers KV Storage · Edit, your
  account → copy it. Then github.com/gadzooks/weather-expressjs/settings/environments
  → qa → Add environment secret `CLOUDFLARE_KV_TOKEN` (on iPhone: Safari,
  aA → Request Desktop Website). Then ask Claude to switch the workflow to it.
