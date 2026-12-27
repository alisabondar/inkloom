import { expect, test } from '@playwright/test';
import { scan } from './axe';
import { hydrated } from './hydrated';
import { PUBLIC_PAGES, VIEWPORTS } from './pages';

for (const [name, path] of Object.entries({ ...PUBLIC_PAGES, reset: '/reset', 'create-concepts': '/create/concepts' })) {
  for (const [device, viewport] of Object.entries(VIEWPORTS)) {
    test(`${name} has no accessibility violations on ${device}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(path);
      if (name === 'studio') await expect(page.locator('[data-ready=true]')).toBeVisible();
      expect(await scan(page)).toEqual({ violations: [], unjudged: [] });
      await expect(page.locator('main')).toHaveCount(1);
    });
  }
}

test('gallery filters say which one is current', async ({ page }) => {
  await page.goto('/gallery?medium=pencil&difficulty=beginner');
  const filters = page.getByRole('navigation', { name: 'Filter templates' });
  await expect(filters.locator('[aria-current=true]')).toHaveText(['Pencil', 'beginner']);
  await expect(filters.locator('[aria-pressed]')).toHaveCount(0);
});

test('the scan still catches unreadable text on the desk, on paper and in the header', async ({ page }) => {
  await page.goto('/studio');
  await hydrated(page);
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

test('the selected tab, chip and card stand out in Windows high contrast', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/studio');
  // Ignores transparency: here it's white on white, so it can't be seen.
  const look = (demo: string, name: string) => page.locator(demo).getByText(name, { exact: true }).first().evaluate((text) => {
    const style = getComputedStyle(text.closest('button, a')!);
    return { background: style.backgroundColor.match(/\d+/g)!.slice(0, 3).join(), border: style.borderTopWidth };
  });
  expect(await look('#c-tabs', 'Sheet'), 'tab').not.toEqual(await look('#c-tabs', 'Plan'));
  expect(await look('#c-chip', 'All mediums'), 'chip').not.toEqual(await look('#c-chip', 'Watercolor'));
  expect(await look('#c-optiongroup', 'Balanced'), 'card').not.toEqual(await look('#c-optiongroup', 'Simple'));
});

test('/studio fits a phone with text at twice the size', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS.phone);
  await page.goto('/studio');
  await hydrated(page);
  await page.addStyleTag({ content: 'html { font-size: 200%; }' });
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sideways).toBe(0);
});

test('a /studio jump link on a phone stops below the header', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS.phone);
  await page.goto('/studio');
  await hydrated(page);
  await page.getByRole('navigation', { name: 'Components' }).getByRole('link', { name: 'Stepper' }).click();
  await expect(page).toHaveURL(/#c-stepper$/);
  const top = (selector: string) => page.locator(selector).evaluate((element) => element.getBoundingClientRect());
  await expect.poll(async () => (await top('#c-stepper')).top).toBeLessThan(400);
  expect((await top('#c-stepper')).top).toBeGreaterThanOrEqual((await top('header')).bottom);
});

test('the numbers on /studio fit inside their colors', async ({ page }) => {
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/studio');
    const pans = page.getByRole('img', { name: /^numbered: / }).locator('span');
    await expect(pans).toHaveCount(6);
    for (const box of await pans.evaluateAll((all) => all.map((pan) => pan.getBoundingClientRect().width))) expect(box).toBeGreaterThan(24);
  }
});
