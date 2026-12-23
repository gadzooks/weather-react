// iphone-16-pro-max.spec.ts
// The app installed to the home screen of an iPhone 16 Pro Max (440 × 956
// points). Its status bar is translucent, so the page runs under the status
// bar and Dynamic Island (62pt) and the home indicator (34pt). A headless
// browser has no notch: env(safe-area-inset-*) is 0, so the test sets the
// --safe-top / --safe-bottom variables (src/index.css) that the app reads
// them through. Anything you can tap must stay clear of both.

import { expect, test, type Page } from '@playwright/test';
// @ts-expect-error: plain JS, shared with scripts/seededScreenshot.mjs
import {
  isoDay,
  seedCache,
  testForecast,
} from '../../scripts/testForecast.mjs';

const WIDTH = 440;
const HEIGHT = 956;
const SAFE_TOP = 62;
const SAFE_BOTTOM = 34;

const PAGES = {
  'home grid': '/',
  'date page': `/${isoDay(0)}`,
  'location page': '/location/bonney-lake',
  'location-day page': `/location/bonney-lake/${isoDay(1)}`,
};

async function open(page: Page, path: string) {
  await page.addInitScript(seedCache, testForecast());
  await page.goto(path);
  await page.addStyleTag({
    content: `:root { --safe-top: ${SAFE_TOP}px !important;
      --safe-bottom: ${SAFE_BOTTOM}px !important; }
      /* iOS scrollbars float over the page; desktop WebKit's take 6px */
      ::-webkit-scrollbar { display: none; }`,
  });
  await expect(page.locator('.bottom-nav')).toBeVisible();
}

/** Buttons and links on screen that show in the given band. Their visible
 * part: some have a 44px tap target from padding cancelled by a negative
 * margin, which can reach a few px further without showing. */
function tappablesIn(page: Page, band: { top: number; bottom: number }) {
  return page.evaluate(
    ({ top, bottom, width }) =>
      [...document.querySelectorAll('button, a, [role="button"]')]
        .filter((el) => el.checkVisibility({ visibilityProperty: true }))
        .map((el) => {
          const box = el.getBoundingClientRect();
          const css = getComputedStyle(el);
          return {
            el,
            r: {
              left: box.left,
              right: box.right,
              width: box.width,
              top: box.top + parseFloat(css.paddingTop),
              bottom: box.bottom - parseFloat(css.paddingBottom),
            },
          };
        })
        .filter(
          ({ r }) =>
            r.width > 0 &&
            r.right > 0 &&
            r.left < width &&
            r.top < bottom &&
            r.bottom > top,
        )
        .map(
          ({ el, r }) =>
            `${el.tagName} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}" at ${Math.round(r.top)}–${Math.round(r.bottom)}`,
        ),
    { ...band, width: WIDTH },
  );
}

test.describe('iPhone 16 Pro Max, home-screen app', () => {
  for (const [name, path] of Object.entries(PAGES)) {
    test(`${name}: nothing to tap under the status bar, no sideways scroll`, async ({
      page,
    }) => {
      await open(page, path);
      expect(await tappablesIn(page, { top: 0, bottom: SAFE_TOP })).toEqual([]);
      const scrollWidth = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(scrollWidth).toBeLessThanOrEqual(WIDTH);
    });
  }

  test('bottom bar sits on the bottom edge, its buttons above the home indicator', async ({
    page,
  }) => {
    await open(page, '/');
    const bar = await page.locator('.bottom-nav').boundingBox();
    expect(bar && Math.round(bar.y + bar.height)).toBe(HEIGHT);
    for (const item of await page.locator('.bottom-nav__item').all()) {
      const box = await item.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      // The bar pads by half the inset: the indicator only needs that much
      expect(box!.y + box!.height).toBeLessThanOrEqual(
        HEIGHT - SAFE_BOTTOM / 2 + 0.5,
      );
    }
  });

  test('Settings: share and ✕ show below the status bar', async ({ page }) => {
    await open(page, '/');
    await page.getByRole('button', { name: 'Settings' }).click();
    const drawer = page.getByRole('dialog', { name: 'Settings' });
    await expect(drawer).toBeInViewport({ ratio: 1 });
    for (const name of ['Share this page', 'Close settings']) {
      const button = drawer.getByRole('button', { name });
      await expect(button).toBeInViewport({ ratio: 1 });
      const box = await button.boundingBox();
      expect(box!.y).toBeGreaterThanOrEqual(SAFE_TOP);
      expect(box!.width).toBeGreaterThanOrEqual(44);
    }
    // The drawer's last setting scrolls clear of the home indicator
    const content = await drawer.locator('.settings-content').boundingBox();
    expect(content!.y + content!.height).toBeLessThanOrEqual(
      HEIGHT - SAFE_BOTTOM + 0.5,
    );
  });
});
