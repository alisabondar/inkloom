import { expect, test } from '@playwright/test';

// Compares public pages with the approved images in __screenshots__. Fonts render differently on each
// system and the approved images come from Linux, so other systems skip this.
// To approve a change, run .github/workflows/update-screenshots.yml, look at the images and commit them.
test.skip(process.platform !== 'linux', 'The approved images are made on Linux');
test.describe.configure({ timeout: 60_000 });

const VIEWPORTS = { desktop: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } };
const PAGES = {
  studio: '/studio',
  home: '/',
  gallery: '/gallery',
  'gallery-filtered': '/gallery?medium=pencil',
  signin: '/signin',
  signup: '/signup',
  create: '/create',
};

for (const [name, path] of Object.entries(PAGES)) {
  for (const [device, viewport] of Object.entries(VIEWPORTS)) {
    test(`${name} looks as approved on ${device}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      if (name === 'studio') await expect(page.locator('[data-ready=true]')).toBeVisible();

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

      await expect(page).toHaveScreenshot(`${name}-${device}.png`, {
        fullPage: true,
        animations: 'disabled',
        maxDiffPixels: 100,
        // The default, 0.2, lets one dark blue pass for another.
        threshold: 0.02,
        // /studio is very tall, and GitHub's machines need more than the usual 5 seconds for it.
        timeout: 20_000,
      });
    });
  }
}
