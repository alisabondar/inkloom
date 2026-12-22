import { expect, test } from '@playwright/test';
import { scan } from './axe';

const VIEWPORTS = { desktop: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } };

for (const [device, viewport] of Object.entries(VIEWPORTS)) {
  test(`/studio has no accessibility violations on ${device}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/studio');
    await expect(page.locator('[data-ready=true]')).toBeVisible();
    expect(await scan(page)).toEqual({ violations: [], unjudged: [] });
    await expect(page.locator('main')).toHaveCount(1);
  });
}

test('the scan still catches unreadable text on the desk, on paper and in the header', async ({ page }) => {
  await page.goto('/studio');
  await page.evaluate(() => {
    // The body of a sheet of paper is the last thing in it, after its texture and tape.
    for (const place of ['main', ':has(> [data-studio-texture=tooth]) > div:last-child', 'header']) {
      const text = document.createElement('p');
      text.textContent = 'unreadable';
      text.style.color = '#ddd';
      document.querySelector(place)!.append(text);
    }
  });
  const { violations } = await scan(page);
  expect(violations.filter((violation) => violation.startsWith('color-contrast'))).toHaveLength(3);
});
