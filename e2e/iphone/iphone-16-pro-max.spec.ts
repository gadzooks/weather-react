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

const PORTRAIT = { top: SAFE_TOP, bottom: SAFE_BOTTOM, left: 0, right: 0 };

async function open(page: Page, path: string, insets = PORTRAIT) {
  await page.addInitScript(seedCache, testForecast());
  await page.goto(path);
  await page.addStyleTag({
    content: `:root { --safe-top: ${insets.top}px !important;
      --safe-bottom: ${insets.bottom}px !important;
      --safe-left: ${insets.left}px !important;
      --safe-right: ${insets.right}px !important; }
      /* iOS scrollbars float over the page; desktop WebKit's take 6px */
      ::-webkit-scrollbar { display: none; }`,
  });
  await expect(page.locator('.bottom-nav')).toBeVisible();
}

/** Wait for a sheet or drawer to finish sliding in */
async function settled(page: Page, selector: string) {
  await page.waitForFunction((sel) => {
    const el = document.querySelector(sel);
    return !!el && el.getAnimations({ subtree: true }).length === 0;
  }, selector);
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
    // The drawer's last setting scrolls clear of the bottom bar, which
    // stays over it
    const content = await drawer.locator('.settings-content').boundingBox();
    const bar = await page.locator('.bottom-nav').boundingBox();
    expect(content!.y + content!.height).toBeLessThanOrEqual(bar!.y + 0.5);
  });

  test('Filter sheet: focus moves in, its buttons clear the home indicator', async ({
    page,
  }) => {
    await open(page, '/');
    const filter = page.getByRole('button', { name: 'Filter' });
    // From the keyboard: Safari doesn't focus a tapped button, so there is
    // nothing to give focus back to then
    await filter.focus();
    await page.keyboard.press('Enter');
    const sheet = page.getByRole('dialog', { name: 'Filter by weather' });
    await expect(sheet).toBeFocused();
    // The page under it is out of reach for VoiceOver and the keyboard
    await expect(page.locator('#root')).toHaveAttribute('inert', '');
    await settled(page, '.filter-sheet');
    for (const name of ['Reset', /^Show/]) {
      const box = await sheet.getByRole('button', { name }).boundingBox();
      expect(box!.y + box!.height).toBeLessThanOrEqual(HEIGHT - SAFE_BOTTOM);
    }
    await page.keyboard.press('Escape');
    await expect(filter).toBeFocused();
    await expect(page.locator('#root')).not.toHaveAttribute('inert');
  });
});

// Turned to landscape: 956 × 440, the Dynamic Island on one side (62pt
// insets on both sides), a 21pt home indicator, no status bar
const LANDSCAPE = { width: HEIGHT, height: WIDTH };
const SIDE = 62;
const LANDSCAPE_INSETS = { top: 0, bottom: 21, left: SIDE, right: SIDE };

test.describe('iPhone 16 Pro Max, landscape', () => {
  test.use({ viewport: LANDSCAPE });

  /** Every button and link inside `scope` is clear of the side insets and
   * the home indicator (the bottom bar's need clear only half of it) */
  async function expectClear(page: Page, scope: string, bottomInset: number) {
    const boxes = await page
      .locator(`${scope} button:visible, ${scope} a:visible`)
      .evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return {
            name: (el.getAttribute('aria-label') || el.textContent || '')
              .trim()
              .slice(0, 20),
            left: r.left,
            right: r.right,
            bottom: r.bottom,
          };
        }),
      );
    expect(boxes.length).toBeGreaterThan(0);
    const blocked = boxes.filter(
      (b) =>
        b.left < SIDE - 0.5 ||
        b.right > LANDSCAPE.width - SIDE + 0.5 ||
        b.bottom > LANDSCAPE.height - bottomInset + 0.5,
    );
    expect(blocked).toEqual([]);
  }

  test('bottom bar buttons clear the side insets', async ({ page }) => {
    await open(page, '/', LANDSCAPE_INSETS);
    await expectClear(page, '.bottom-nav', LANDSCAPE_INSETS.bottom / 2);
  });

  test('Settings drawer clears the Dynamic Island', async ({ page }) => {
    await open(page, '/', LANDSCAPE_INSETS);
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
    await settled(page, '.settings-drawer');
    await expectClear(page, '.settings-header', LANDSCAPE_INSETS.bottom);
  });

  test('Filter sheet: its buttons clear the insets', async ({ page }) => {
    await open(page, '/', LANDSCAPE_INSETS);
    await page.getByRole('button', { name: 'Filter' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Filter by weather' }),
    ).toBeVisible();
    await settled(page, '.filter-sheet');
    await expectClear(page, '.filter-sheet__footer', LANDSCAPE_INSETS.bottom);
  });
});
