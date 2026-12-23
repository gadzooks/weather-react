// seededScreenshot.mjs
// Look at a page in a headless browser without the API. The API sits behind
// Cloudflare Turnstile, which a headless browser can't pass (401), so this
// seeds the forecast cache in localStorage with test data and loads the page
// from that. See docs/TRIPWIRES.md.
//
// With the dev server running (yarn dev) and the browser-automation skill:
//   SEED_PATH=/location/bonney-lake/<date> SHOT=/path/out.png \
//     node ~/.claude/skills/browser-automation/browser.mjs \
//     http://localhost:3000/ --script scripts/seededScreenshot.mjs
//
// Env: SEED_PATH page to open (default "/"), SHOT png path (default none),
// THEME dark|light (default dark), HEIGHT clip height in px (default the
// whole viewport). Viewport is 390 × 844 (iPhone). {today} in SEED_PATH
// becomes today's date. Returns the page's text, so a crash shows.
//
// Data (scripts/testForecast.mjs, shared with the iPhone test in e2e/iphone):
// region "Cities" with Bonney Lake and a long name ("Mount Rainier
// Paradise Visitor Center", slug mount-rainier-paradise-visitor-center),
// 10 days from today with rain and 24 hours each (the location-day page
// needs hours), and one alert on Bonney Lake for today and tomorrow.

import { isoDay, seedCache, testForecast } from './testForecast.mjs';

export default async function run(page) {
  const path = (process.env.SEED_PATH || '/').replace('{today}', isoDay(0));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(seedCache, testForecast());
  await page.goto(new URL(path, page.url()).href);
  await page.waitForTimeout(2500);
  await page.evaluate(
    (theme) => document.documentElement.setAttribute('data-theme', theme),
    process.env.THEME || 'dark',
  );
  await page.waitForTimeout(200);
  if (process.env.SHOT) {
    const height = Number(process.env.HEIGHT) || 844;
    await page.screenshot({
      path: process.env.SHOT,
      clip: { x: 0, y: 0, width: 390, height },
    });
  }
  return {
    url: page.url(),
    scrollWidth: await page.evaluate(
      () => document.documentElement.scrollWidth,
    ),
    text: await page.evaluate(() => document.body.innerText.slice(0, 400)),
  };
}
