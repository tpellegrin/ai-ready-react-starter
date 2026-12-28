import type { Page } from '@playwright/test';

import {
  currentAppPath,
  expect,
  expectFitsSmallScreen,
  expectNoA11yViolations,
  gotoApp,
  test,
} from '../fixtures';

/**
 * The website on a real build. It was built without an API address, and
 * every request that is not for one of its own files fails: static pages
 * must not notice. Add your pages here as the site grows.
 */
let blocked: string[];

test.beforeEach(async ({ page, baseURL }) => {
  blocked = [];
  await page.route('**/*', (route) => {
    const request = route.request();
    const isOwnFile =
      request.url().startsWith(baseURL ?? '') &&
      ['document', 'script', 'stylesheet', 'font', 'image'].includes(
        request.resourceType(),
      );
    if (isOwnFile) return route.continue();
    blocked.push(`${request.method()} ${request.url()}`);
    return route.abort();
  });
});

const heading = (page: Page, name: RegExp | string) =>
  page.getByRole('heading', { level: 1, name });

test('the start page works without any request besides its own files', async ({
  page,
}) => {
  await gotoApp(page);
  await expect(heading(page, /^Welcome to /)).toBeVisible();
  await expectNoA11yViolations(page);
  expect(blocked).toEqual([]);
  expect(
    await page.evaluate(
      async () => (await navigator.serviceWorker.getRegistrations()).length,
    ),
  ).toBe(0);
  await expectFitsSmallScreen(page);
});

test('an unknown address says so and leads back', async ({ page }) => {
  await gotoApp(page, '/does-not-exist');
  await expect(heading(page, 'Page not found')).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('link', { name: 'Go back home' }).click();
  await expect(heading(page, /^Welcome to /)).toBeFocused();
  expect(currentAppPath(page)).toBe('/');
});
