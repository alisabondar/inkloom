import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { hydrated } from './hydrated';

const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * Runs axe on the page. Axe can't work out a background color through a texture or gradient, and
 * then reports unreadable text as "incomplete" instead of failing. So this takes the marked textures
 * away first, and also returns any text axe still couldn't judge.
 */
export async function scan(page: Page): Promise<{ violations: string[]; unjudged: string[] }> {
  await hydrated(page);
  await page.addStyleTag({
    content: `
      *, *::before, *::after { animation: none !important; transition: none !important; }
      [data-studio-texture=grain] { background-image: none !important; }
      [data-studio-texture=fade] { background: var(--studio-desk) !important; }
      [data-studio-texture=light], [data-studio-texture=tooth] { display: none !important; }
    `,
  });
  const results = await new AxeBuilder({ page })
    .withTags(RULES)
    .exclude('nextjs-portal') // the dev server's badge
    .analyze();
  const list = (rules: typeof results.violations) => rules.flatMap((rule) => rule.nodes.map((node) => ({ rule: rule.id, selector: node.target.join(' '), reason: node.any[0]?.data?.messageKey as string | undefined })));

  const unjudged: string[] = [];
  for (const { rule, selector, reason } of list(results.incomplete)) {
    // "nonBmp" is axe's name for symbols on their own, such as − and ✓. It never judges those.
    if (rule !== 'color-contrast' || reason === 'nonBmp') continue;
    // Text axe can't judge, with colors the contrast test covers: on the mint button and the paint tin,
    // which are gradients, and in the home page's artwork, where sheets of paper overlap.
    const known = await page.locator(selector).first().evaluate((element) => Boolean(element.closest('[data-studio-gradient], [data-studio-overlap]')));
    if (!known) unjudged.push(`${rule} ${selector}`);
  }
  return { violations: list(results.violations).map(({ rule, selector }) => `${rule} ${selector}`), unjudged };
}
