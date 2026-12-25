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
//
// SIGNED_IN_NUMBERS=/t/<id> adds a paint-by-number template. The other tests then use your newest template
// that isn't that one, so it should be another medium.
const { SIGNED_IN_URL, SIGNED_IN_CONCEPTS, SIGNED_IN_NUMBERS } = process.env;
test.skip(!SIGNED_IN_URL, 'needs SIGNED_IN_URL');

const PAGES = {
  projects: '/projects',
  settings: '/settings',
  'create-medium': '/create',
  'create-idea': '/create?medium=watercolor&idea=A%20river%20valley',
  ...(SIGNED_IN_CONCEPTS ? { concepts: SIGNED_IN_CONCEPTS } : {}),
};

async function openWorkspace(page: Page, path?: string) {
  let template = path;
  if (!template) {
    await page.goto('/projects');
    template = (await page.locator(`a[href^="/t/"]:not([href="${SIGNED_IN_NUMBERS}"])`).first().getAttribute('href'))!;
  }
  await page.goto(template);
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
      await page.getByRole('radio', { name: /real size/i }).click();
      // Clicking scrolled the page, and axe can't judge what's under the sticky header.
      await page.evaluate(() => window.scrollTo(0, 0));
      // On a phone the layers scroll sideways, and axe can't judge the card cut off by the edge.
      await page.getByRole('button', { name: 'Line art' }).evaluate((card) => { card.parentElement!.style.flexWrap = 'wrap'; });
      await expectAccessible(page);
      await page.getByRole('tab', { name: 'Plan' }).click();
      await expectAccessible(page);
    });

    test('paint by number has no accessibility violations on either tab', async ({ page }) => {
      test.skip(!SIGNED_IN_NUMBERS, 'needs SIGNED_IN_NUMBERS');
      // Turning a layer on saves it. Stop that here, so the template stays as it was.
      await page.route('**/t/*', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
      await openWorkspace(page, SIGNED_IN_NUMBERS);
      await page.getByRole('button', { name: /fine-tune/i }).click();
      await page.getByRole('button', { name: 'Finished look' }).click();
      await expect(page.getByText('counting…')).toHaveCount(0);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.getByRole('button', { name: 'Numbers' }).evaluate((card) => { card.parentElement!.style.flexWrap = 'wrap'; });
      // axe can't judge the contrast of text in a drawing. The numbers are ink with a paper edge, which has plenty.
      const { violations, unjudged } = await scan(page);
      expect(violations).toEqual([]);
      expect(unjudged.filter((item) => !/^color-contrast (.* > )?text\[/.test(item))).toEqual([]);
      await page.getByRole('tab', { name: 'Plan' }).click();
      await expectAccessible(page);
    });
  });
}

// At the very end of the page the sheet's column runs out, so this stops at the last control.
test('the sheet stays in view while you scroll the settings', async ({ page }) => {
  await openWorkspace(page);
  await page.getByRole('button', { name: /fine-tune/i }).click();
  await page.getByTestId('owner-controls').evaluate((controls) => controls.scrollIntoView({ block: 'end' }));
  const sheet = page.getByRole('tabpanel', { name: 'Sheet' }).locator(':scope > div');
  await expect.poll(() => sheet.evaluate((element) => element.getBoundingClientRect().top)).toBe(18);
});

const pdfPages = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length;

test('real-size sheets print at true inches, one to a page, on Letter and A4', async ({ page }) => {
  // Changing the size saves it. Stop that here, so the template stays as it was.
  await page.route('**/t/*', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
  await openWorkspace(page);
  await hydrated(page);
  const print = page.getByRole('button', { name: 'Print pack' });
  const real = page.getByRole('radio', { name: /real size/i });
  const formats = ['Letter', 'A4'] as const;
  await expect(print).toBeEnabled();
  for (const layer of ['Values', 'Color ref']) {
    const button = page.getByRole('button', { name: layer });
    if (await button.getAttribute('aria-pressed') === 'true') await button.click();
  }
  await expect(print).toBeEnabled();
  // The template prints on bare paper, without the cream color the sheet has on screen.
  const corner = await page.getByRole('img', { name: /template$/, includeHidden: true }).evaluate((img: HTMLImageElement) => {
    const ctx = Object.assign(document.createElement('canvas'), { width: 4, height: 4 }).getContext('2d')!;
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 4, 4);
    ctx.drawImage(img, 0, 0);
    return [...ctx.getImageData(1, 1, 1, 1).data];
  });
  expect(corner).toEqual([255, 255, 255, 255]);
  await page.getByRole('button', { name: 'Color ref' }).click();
  await expect(print).toBeEnabled();
  const onePage = await Promise.all(formats.map(async (format) => pdfPages(await page.pdf({ format }))));

  await real.click();
  const size = page.getByRole('group', { name: 'Size' });
  // Down to the smallest size, then up through all of them.
  while (await size.getByRole('button', { name: 'Decrease size' }).isEnabled()) await size.getByRole('button', { name: 'Decrease size' }).click();
  for (;;) {
    await expect(print).toBeEnabled();
    const [, inches, sheets] = (await real.textContent())!.match(/(\d+)″ · (\d+) sheets?/)!.map(Number);
    for (const [i, format] of formats.entries()) {
      // Several sheets come with a map, which takes the place of the one-page template; one sheet is that place.
      const extra = sheets === 1 ? 0 : sheets;
      const pdf = await page.pdf({ format });
      expect(pdfPages(pdf), `${inches}″ on ${format}`).toBe(onePage[i] + extra);
      // A blended layer over the page, like the window light, makes some sheets come out blank.
      expect(pdf.toString('latin1').includes('/SoftLight'), 'blending in the print').toBe(false);
    }
    await page.emulateMedia({ media: 'print' });
    const art = await page.getByTestId('sheet-art').evaluateAll((all) => all.map((el) => el.getBoundingClientRect()).map(({ width, height }) => ({ width: width / 96, height: height / 96 })));
    await page.emulateMedia({ media: null });
    expect(art).toHaveLength(sheets);
    for (const { width, height } of art) {
      expect(width).toBeLessThanOrEqual(7.001);
      expect(height).toBeLessThanOrEqual(9.001);
    }
    if (sheets === 1) expect(Math.max(art[0].width, art[0].height)).toBeCloseTo(inches, 2);
    const larger = size.getByRole('button', { name: 'Increase size' });
    if (!(await larger.isEnabled())) break;
    await larger.click();
  }
});

test('Print waits while the sheet is redrawn, so it never prints the old picture', async ({ page }) => {
  await page.route('**/t/*', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
  await openWorkspace(page);
  await hydrated(page);
  const print = page.getByRole('button', { name: 'Print pack' });
  await expect(print).toBeEnabled();
  const other = page.getByRole('group', { name: 'Starting point' }).getByRole('button', { pressed: false }).first();
  const during = await other.evaluate(async (button: HTMLButtonElement) => {
    button.click();
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const printButton = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Print pack')!;
    return { redrawing: document.body.innerText.includes('redrawing…'), printDisabled: printButton.disabled };
  });
  expect(during).toEqual({ redrawing: true, printDisabled: true });
  await expect(print).toBeEnabled();
});

test('paint by number prints its key, map, numbered sheets and plan', async ({ page }) => {
  test.skip(!SIGNED_IN_NUMBERS, 'needs SIGNED_IN_NUMBERS');
  await page.route('**/t/*', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
  await openWorkspace(page, SIGNED_IN_NUMBERS);
  await hydrated(page);
  const print = page.getByRole('button', { name: 'Print pack' });
  const real = page.getByRole('radio', { name: /real size/i });
  await expect(real).toBeChecked();
  const formats = ['Letter', 'A4'] as const;
  for (const level of [/fewer areas/i, /more areas/i]) {
    await page.getByRole('button', { name: level }).click();
    await expect(print).toBeEnabled();
    const sheets = Number((await real.textContent())!.match(/(\d+) sheets/)![1]);
    for (const format of formats) {
      const pdf = await page.pdf({ format });
      // One page each for the key, the map and the plan.
      expect(pdfPages(pdf), `${level} on ${format}`).toBe(3 + sheets);
      expect(pdf.toString('latin1').includes('/SoftLight'), 'blending in the print').toBe(false);
    }
    await page.emulateMedia({ media: 'print' });
    const drawn = await page.getByTestId('sheet-art').evaluateAll((all) => all.map((art) => {
      const { width, height } = art.getBoundingClientRect();
      const points = (width / (art as unknown as SVGSVGElement).viewBox.baseVal.width) * 0.75;
      return { width: width / 96, height: height / 96, fonts: [...art.querySelectorAll('text')].map((text) => Number(text.getAttribute('font-size')) * points) };
    }));
    await page.emulateMedia({ media: null });
    expect(drawn).toHaveLength(sheets);
    for (const { width, height, fonts } of drawn) {
      expect(width).toBeLessThanOrEqual(7.001);
      expect(height).toBeLessThanOrEqual(9.001);
      expect(fonts.length).toBeGreaterThan(0);
      // Sizes are rounded to a tenth of a pixel, so allow for that.
      expect(Math.min(...fonts)).toBeGreaterThanOrEqual(5.4);
      expect(Math.max(...fonts)).toBeLessThanOrEqual(9.1);
    }
  }
  await page.getByRole('radio', { name: /one page/i }).click();
  // The key is at its longest here, with 24 colors. Make its title wrap too, and it still fits one page.
  await page.getByTestId('number-key').locator('h1').evaluate((title) => { title.textContent = 'A very long title '.repeat(7); });
  for (const format of formats) expect(pdfPages(await page.pdf({ format })), `one page on ${format}`).toBe(3);
});

// These restyle a studio button, so they depend on winning over its own styles.
test('Sign out and Copy plan keep their own padding', async ({ page }) => {
  await openWorkspace(page);
  await hydrated(page);
  await page.getByRole('tab', { name: 'Plan' }).click();
  await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCSS('padding', '6px 8px');
  await expect(page.getByRole('button', { name: 'Copy plan as text' })).toHaveCSS('padding', '8px 12px');
});
