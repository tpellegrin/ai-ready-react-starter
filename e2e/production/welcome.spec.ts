import {
  currentAppPath,
  expect,
  expectFitsSmallScreen,
  expectNoA11yViolations,
  gotoApp,
  longestMotion,
  test,
} from '../fixtures';
import { fakeSessionApi } from '../session';

/** The start page of signed-out visitors on a real build. */
test.use({
  allowedConsoleErrors: [
    /Failed to load resource: the server responded with a status of 401/,
  ],
});

test.beforeEach(async ({ page }) => {
  await fakeSessionApi(page);
});

test('guests start on Welcome; no demo hub and no mock service worker', async ({
  page,
}) => {
  await gotoApp(page);
  await expect(
    page.getByRole('heading', { level: 1, name: /^Welcome to / }),
  ).toBeVisible();
  await expect(page.getByText('Starter overview')).toBeHidden();
  expect(currentAppPath(page)).toBe('/');
  expect(
    await page.evaluate(
      async () => (await navigator.serviceWorker.getRegistrations()).length,
    ),
  ).toBe(0);
  await expectNoA11yViolations(page);
  await expectFitsSmallScreen(page);
});

test('reveals its content, or shows it at once with reduced motion', async ({
  page,
}) => {
  await gotoApp(page);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await page.evaluate(longestMotion)).toBeGreaterThan(0.1);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await page.evaluate(longestMotion)).toBeLessThanOrEqual(0.1);
});
