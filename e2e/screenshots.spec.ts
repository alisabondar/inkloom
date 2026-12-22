import { expect, test } from '@playwright/test';
import { hydrated } from './hydrated';

// Compares public pages with the approved images in __screenshots__. Fonts render differently on each
// system and the approved images come from Linux, so other systems skip this.
// To approve a change, run .github/workflows/update-screenshots.yml, look at the images and commit them.
test.skip(process.platform !== 'linux', 'The approved images are made on Linux');
test.describe.configure({ timeout: 60_000 });

const VIEWPORTS = { desktop: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } };
// Chromium leaves an image blank below this height, so /studio is taken in two parts.
const TALLEST = 16_384;
const PAGES = {
  'studio-1': '/studio',
  'studio-2': '/studio',
  home: '/',
  gallery: '/gallery',
  'gallery-filtered': '/gallery?medium=pencil',
  signin: '/signin',
  signup: '/signup',
  create: '/create',
};

const HIDE: Record<string, string> = {
  'studio-1': 'article:nth-of-type(n + 12), section[aria-labelledby=maintained]',
  'studio-2': 'article:nth-of-type(-n + 11), section:first-of-type, section[aria-labelledby=foundations]',
};

for (const [name, path] of Object.entries(PAGES)) {
  for (const [device, viewport] of Object.entries(VIEWPORTS)) {
    test(`${name} looks as approved on ${device}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      await hydrated(page);
      if (path === '/studio') await expect(page.locator('[data-ready=true]')).toBeVisible();
      if (HIDE[name]) await page.addStyleTag({ content: `:is(${HIDE[name]}) { display: none !important; }` });

      const yearFound = await page.evaluate(async () => {
        // Lazy images only load once they are near the viewport.
        document.querySelectorAll<HTMLImageElement>('img[loading=lazy]').forEach((image) => { image.loading = 'eager'; });
        await document.fonts.ready;
        await Promise.all([...document.images].map((image) => image.complete || new Promise((done) => { image.onload = image.onerror = done; })));
        // The server prints the current year, which would fail every image on 1 January.
        const footer = document.querySelector('footer span');
        const year = /© \d{4}/;
        if (!footer?.textContent || !year.test(footer.textContent)) return false;
        footer.textContent = footer.textContent.replace(year, '© 2026');
        return true;
      });
      expect(yearFound, 'the footer year, which has to be replaced').toBe(true);

      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      expect(height, 'page height, which Chromium can only draw up to a limit').toBeLessThan(TALLEST);

      await expect(page).toHaveScreenshot(`${name}-${device}.png`, {
        fullPage: true,
        animations: 'disabled',
        maxDiffPixels: 100,
        // The default, 0.2, lets one dark blue pass for another.
        threshold: 0.02,
        // /studio is tall, and GitHub's machines need more than the usual 5 seconds for it.
        timeout: 20_000,
      });
    });
  }
}
