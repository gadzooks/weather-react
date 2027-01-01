// landingScreenshots.mjs
// Takes the screenshots on the landing page (welcome/index.html, served at
// /welcome/) from the real app:
//   yarn landing:shots
// Starts its own Vite dev server, seeds the forecast cache with
// scripts/landingForecast.mjs (the API needs Turnstile, which a headless
// browser can't pass; docs/TRIPWIRES.md), opens each page at 440 × 956 (an
// iPhone 16 Pro Max, as yarn test:iphone) in
// dark mode at 2× and writes WebP files into src/welcome/shots/, which are
// committed: the page is static and never draws the live forecast. Today's detail (Open-Meteo) and
// the webcams (WSDOT) load live, so those two need the network.
//
// To add a shot: add an entry to SHOTS and an <img> in welcome/index.html.
// Look at every file before committing: a page that failed to load still
// makes a picture. See docs/LANDING-PAGE.md.

import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { isoDay, seedCache } from './testForecast.mjs';
import { landingForecast } from './landingForecast.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = new URL('../src/welcome/shots/', import.meta.url);
const PORT = 3179;
const WIDTH = 440;
const HEIGHT = 956;

/** name → page to open, what to wait for, and what to do before the shot */
const SHOTS = [
  {
    name: 'grid',
    path: '/',
    ready: (page) => page.getByText('Chinook Pass').first().waitFor(),
  },
  {
    // Today at a place: the same detail as Near me, from Open-Meteo
    name: 'today',
    path: `/location/north-bend/${isoDay(0)}`,
    ready: (page) => page.locator('.nearby-headline').first().waitFor(),
  },
  {
    // Two cameras (Stevens carousel, Snoqualmie summit) fill the screen;
    // pass reports need the API, so they don't show
    name: 'cams',
    path: '/cams/central-cascades',
    ready: (page) =>
      page.waitForFunction(() => {
        const cams = [...document.images].filter((i) =>
          i.src.includes('wsdot'),
        );
        return cams.length > 0 && cams.every((i) => i.complete);
      }),
  },
  {
    name: 'alerts',
    path: '/location/stevens-west',
    ready: async (page) => {
      // Open the alert so What / Where / When show
      await page
        .getByRole('button', { name: /Winter Storm Warning/ })
        .first()
        .click();
      await page.getByText('Where').first().waitFor();
    },
  },
];

/** PNG → WebP with the browser's own encoder (no image tool to install) */
async function toWebp(page, png) {
  const base64 = await page.evaluate(async (src) => {
    const img = new Image();
    img.src = `data:image/png;base64,${src}`;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    canvas.getContext('2d').drawImage(img, 0, 0);
    return canvas.toDataURL('image/webp', 0.82).split(',')[1];
  }, png.toString('base64'));
  return Buffer.from(base64, 'base64');
}

const server = await createServer({
  root: ROOT,
  logLevel: 'silent',
  server: { port: PORT, strictPort: true },
});
await server.listen();
const base = `http://localhost:${PORT}`;
const browser = await chromium.launch();
let failed = false;

try {
  await mkdir(OUT, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 2,
    colorScheme: 'dark',
    serviceWorkers: 'block',
  });
  // Seed before any page script runs, on every page: the forecast, dark
  // theme, and "seen the welcome page" so / stays on the grid
  await context.addInitScript({
    content: `(${seedCache})(${JSON.stringify(landingForecast())});
      localStorage.setItem('themePreference', '"dark"');
      localStorage.setItem('welcomeSeen', '1');
      sessionStorage.setItem('launched', '1');`,
  });

  for (const shot of SHOTS) {
    const page = await context.newPage();
    // The first page waits while Vite optimizes dependencies (~20 s)
    page.setDefaultTimeout(60000);
    try {
      await page.goto(base + shot.path);
      await shot.ready(page);
      // Hide desktop scrollbars (a phone has none) and let things settle
      await page.addStyleTag({
        content: '::-webkit-scrollbar { display: none !important; }',
      });
      await page.waitForTimeout(1500);
      const png = await page.screenshot({
        clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT },
      });
      const file = new URL(`${shot.name}.webp`, OUT);
      const webp = await toWebp(page, png);
      await writeFile(file, webp);
      console.log(`✓ ${shot.name}.webp  ${Math.round(webp.length / 1024)} KB`);
    } catch (e) {
      failed = true;
      console.error(`✗ ${shot.name} (${shot.path}): ${e.message}`);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
