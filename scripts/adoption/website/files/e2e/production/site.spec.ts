import type { Page } from '@playwright/test';

import {
  currentAppPath,
  expect,
  expectFitsSmallScreen,
  expectNoA11yViolations,
  gotoApp,
  openMenu,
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

const heading = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name });

test('a visitor finds out what a new seat costs, and nothing leaves the page', async ({
  page,
}) => {
  await gotoApp(page);
  await expect(heading(page, 'Sat right through?')).toBeVisible();
  await expectNoA11yViolations(page);

  await page
    .getByRole('link', { name: 'Ask for a price' })
    .filter({ visible: true })
    .last()
    .click();
  await expect(heading(page, 'What will it cost?')).toBeFocused();
  await page.getByRole('textbox', { name: 'How many holes?' }).fill('84');
  await expect(page.getByRole('status')).toContainText('R$378');
  await expect(page.getByRole('link', { name: 'Write to us' })).toHaveAttribute(
    'href',
    /^mailto:oficina@trama\.example\?subject=.*84/,
  );
  await expectNoA11yViolations(page);

  expect(blocked).toEqual([]);
  expect(
    await page.evaluate(
      async () => (await navigator.serviceWorker.getRegistrations()).length,
    ),
  ).toBe(0);
});

test('Back returns to the same place on a long page', async ({ page }) => {
  await gotoApp(page);
  const closing = page.getByRole('region', { name: 'Count the holes' });
  await closing.getByRole('link', { name: 'Ask for a price' }).click();
  await expect(heading(page, 'What will it cost?')).toBeFocused();

  await page.goBack();
  await expect(closing).toBeInViewport();
  await expect(heading(page, 'Sat right through?')).not.toBeInViewport();
});

test('the navigation leads to the second page', async ({ page }) => {
  await gotoApp(page);
  await openMenu(page);
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'How it is woven' })
    .click();
  await expect(heading(page, 'Six layers, strand by strand')).toBeFocused();
  await expect(
    page.getByRole('list').filter({ hasText: 'Back to front' }).first(),
  ).toBeVisible();
  await expectNoA11yViolations(page);
  expect(blocked).toEqual([]);
});

test('no page is wider than the screen, in any language', async ({ page }) => {
  for (const language of ['English', 'Português', 'Español']) {
    for (const path of ['/', '/how-it-is-woven', '/ask']) {
      // A new document: no page of the last round is still sliding out.
      await page.goto('about:blank');
      await gotoApp(page, path);
      await page
        .getByRole('contentinfo')
        .getByRole('combobox')
        .selectOption({ label: language });
      await expectFitsSmallScreen(page);
    }
  }
});

test('an unknown address says so and leads back', async ({ page }) => {
  await gotoApp(page, '/does-not-exist');
  await expect(heading(page, 'Page not found')).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('link', { name: 'Go back home' }).click();
  await expect(heading(page, 'Sat right through?')).toBeFocused();
  expect(currentAppPath(page)).toBe('/');
});
