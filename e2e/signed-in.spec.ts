import { expect, test, type Page } from '@playwright/test';
import { scan } from './axe';
import { hydrated } from './hydrated';
import { VIEWPORTS } from './pages';

// The screens you need an account for. CI has no backend, so these only run when you point them at one.
// They open pages and never save anything.
//
//   1. Start Supabase with at least one saved template on the dev account.
//   2. DEV_AUTH_BYPASS=true npm run dev
//   3. SIGNED_IN_URL=http://localhost:3000 npx playwright test signed-in
//
// SIGNED_IN_CONCEPTS=<path> adds a concepts page, which needs real generation ids:
//   SIGNED_IN_CONCEPTS="/create/concepts?batch=<id>&ids=<id>,<id>"
const { SIGNED_IN_URL, SIGNED_IN_CONCEPTS } = process.env;
test.skip(!SIGNED_IN_URL, 'needs SIGNED_IN_URL');

const PAGES = {
  projects: '/projects',
  settings: '/settings',
  'create-medium': '/create',
  'create-idea': '/create?medium=watercolor&idea=A%20river%20valley',
  ...(SIGNED_IN_CONCEPTS ? { concepts: SIGNED_IN_CONCEPTS } : {}),
};

async function openWorkspace(page: Page) {
  await page.goto('/projects');
  const template = await page.locator('a[href^="/t/"]').first().getAttribute('href');
  await page.goto(template!);
  // Ready once the sheet has been drawn from the concept image.
  await page.getByRole('button', { name: 'Download PNG', disabled: false }).waitFor();
  await page.getByText('redrawing…').waitFor({ state: 'detached' });
}

async function expectAccessible(page: Page) {
  expect(await scan(page)).toEqual({ violations: [], unjudged: [] });
  await expect(page.locator('main')).toHaveCount(1);
}

for (const [device, viewport] of Object.entries(VIEWPORTS)) {
  test.describe(device, () => {
    test.use({ viewport });

    for (const [name, path] of Object.entries(PAGES)) {
      test(`${name} has no accessibility violations`, async ({ page }) => {
        await page.goto(path);
        if (name === 'concepts') await page.locator('li[data-status=succeeded]').first().waitFor();
        await expectAccessible(page);
      });
    }

    test('the workspace has no accessibility violations on either tab', async ({ page }) => {
      await openWorkspace(page);
      await page.getByRole('button', { name: /fine-tune/i }).click();
      // On a phone the layers scroll sideways, and axe can't judge the card cut off by the edge.
      await page.getByRole('button', { name: 'Line art' }).evaluate((card) => { card.parentElement!.style.flexWrap = 'wrap'; });
      await expectAccessible(page);
      await page.getByRole('tab', { name: 'Plan' }).click();
      await expectAccessible(page);
    });
  });
}

test('the sheet stays in view while you scroll the settings', async ({ page }) => {
  await openWorkspace(page);
  await page.getByRole('button', { name: /fine-tune/i }).click();
  await page.getByTestId('owner-controls').evaluate((controls) => controls.scrollIntoView({ block: 'end' }));
  await page.mouse.wheel(0, 200);
  const sheet = page.getByRole('tabpanel', { name: 'Sheet' }).locator(':scope > div');
  await expect.poll(() => sheet.evaluate((element) => element.getBoundingClientRect().top)).toBe(18);
});

// These restyle a studio button, so they depend on winning over its own styles.
test('Sign out and Copy plan keep their own padding', async ({ page }) => {
  await openWorkspace(page);
  await hydrated(page);
  await page.getByRole('tab', { name: 'Plan' }).click();
  await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCSS('padding', '6px 8px');
  await expect(page.getByRole('button', { name: 'Copy plan as text' })).toHaveCSS('padding', '8px 12px');
});
