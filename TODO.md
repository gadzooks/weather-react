# TODO

- Fixed fonts
- fix left column for mobile
- **Needed before the terrain job can run:** a Cloudflare token with KV
  access (the Worker deploy token has none; the job skips nightly without
  it). dash.cloudflare.com/profile/api-tokens → Create Token → Custom token
  → Account · Workers KV Storage · Edit, your account → copy it. Then
  github.com/gadzooks/weather-expressjs-api/settings/environments → qa → Add
  environment secret `CLOUDFLARE_KV_TOKEN` (on iPhone: Safari, aA → Request
  Desktop Website). Nothing else to change: the next nightly run (or Actions
  → Terrain per hike → Run workflow) uses it.
