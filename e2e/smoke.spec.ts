import { expect, test } from '@playwright/test';

test('home shows the pitch, the idea prompt and every medium', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('From idea to');
  await expect(page.getByLabel('Your idea')).toBeVisible();
  for (const medium of ['Pencil', 'Watercolor', 'Acrylic', 'Paint by number', 'Embroidery', 'Tattoo flash']) {
    await expect(page.getByRole('link', { name: medium, exact: true })).toBeVisible();
  }
});

test('an idea from the home page asks a signed-out visitor to sign in, then comes back', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Your idea').fill('A fox in a teacup');
  await page.getByRole('button', { name: 'Start a piece →' }).click();

  await expect(page).toHaveURL(/\/create\?idea=A\+fox\+in\+a\+teacup/);
  await expect(page.getByRole('heading', { name: 'Sign in to start creating' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in', exact: true }).last()).toHaveAttribute('href', '/signin?next=%2Fcreate%3Fidea%3DA%2Bfox%2Bin%2Ba%2Bteacup');
});

test('the terms and privacy pages open from sign-up and point to each other', async ({ page }) => {
  await page.goto('/signup');
  await page.getByRole('main').getByRole('link', { name: 'Terms' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Terms of use' })).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Privacy' }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible();
});

test('my projects is private: signed-out visitors go to sign in and return afterwards', async ({ page }) => {
  await page.goto('/projects');
  await expect(page).toHaveURL(/\/signin\?next=%2Fprojects|\/signin\?next=\/projects/);
  await expect(page.getByLabel('Email or username')).toBeVisible();
  await expect(page.getByLabel('Password')).toBeVisible();
});

test('a template that does not exist is a 404, not a crash', async ({ page }) => {
  const response = await page.goto('/t/00000000-0000-4000-8000-000000000000');
  expect(response?.status()).toBe(404);
});

test('fonts come from Inkloom itself, not from Google', async ({ page }) => {
  const google: string[] = [];
  page.on('request', (request) => {
    if (/fonts\.(googleapis|gstatic)\.com/.test(request.url())) google.push(request.url());
  });
  await page.goto('/');
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((font) => font.status === 'loaded').map((font) => font.family).join(' ');
  });
  for (const family of ['Fraunces', 'Inter', 'Caveat']) expect(loaded).toContain(family);
  expect(google).toEqual([]);
  // Next's resized stand-ins would replace our own fallbacks for letters a font lacks, like Cyrillic in Fraunces.
  const families = await page.evaluate(() => [...document.fonts].map((font) => font.family));
  expect(families.filter((family) => family.includes('Fallback'))).toEqual([]);
});

test('the design system page works on a phone, with live components', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/studio');
  await expect(page.getByRole('heading', { level: 1, name: 'Studio Table' })).toBeVisible();
  await expect(page.locator('meta[name=robots]')).toHaveCount(0);
  await expect(page.locator('[data-ready=true]')).toBeVisible();
  // Read from the live tokens, so it only appears once the page is running in the browser.
  await expect(page.getByText('5.0:1 on desk')).toBeVisible();

  const stepper = page.locator('#c-stepper');
  await stepper.getByRole('button', { name: 'Increase grid' }).click();
  await expect(stepper.getByRole('group', { name: 'Grid' })).toContainText('3×3');

  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sideways).toBe(0);
});

test('option cards in a row line up, even when one has more text', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/studio');
  const cards = page.getByRole('group', { name: 'Starting point' }).getByRole('button');
  const tops = await cards.evaluateAll((buttons) => buttons.map((button) => {
    const title = [...button.querySelectorAll('span')].find((span) => /^(Simple|Balanced|Detailed)$/.test(span.textContent ?? ''))!;
    return Math.round(title.getBoundingClientRect().top);
  }));
  expect(tops).toHaveLength(3);
  expect(new Set(tops).size, `title tops: ${tops}`).toBe(1);
});

test('the footer leads to the design system page, and fits a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sideways).toBe(0);
  await page.getByRole('contentinfo').getByRole('link', { name: 'Design system' }).click();
  await expect(page).toHaveURL(/\/studio$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Studio Table' })).toBeVisible();
});
