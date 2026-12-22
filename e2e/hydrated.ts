import type { Page } from '@playwright/test';

/** Waits until React has taken over the page. Before that, it can undo a change a test makes to it. */
export async function hydrated(page: Page) {
  await page.waitForFunction(() => {
    const footer = document.querySelector('footer');
    return footer !== null && Object.keys(footer).some((key) => key.startsWith('__react'));
  });
}
