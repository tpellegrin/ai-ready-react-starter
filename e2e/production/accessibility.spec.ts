import type { Page } from '@playwright/test';

import {
  expect,
  expectFitsSmallScreen,
  expectFlowSettled,
  expectNoA11yViolations,
  gotoApp,
  longestMotion,
  test,
} from '../fixtures';
import { DASHBOARD, fakeSessionApi } from '../session';

/**
 * Automated accessibility checks (axe), the narrowest screen and reduced
 * motion on a real build.
 * These live with the production target so they survive adoption. axe
 * finds a subset of problems; keyboard paths, focus order and announcements
 * are covered by interaction tests and still need manual review.
 */
test.use({
  allowedConsoleErrors: [
    /Failed to load resource: the server responded with a status of 401/,
  ],
});

test.describe('pages have no axe violations, and fit a small phone', () => {
  for (const [path, heading] of [
    ['/sign-in', 'Sign in'],
    ['/does-not-exist', 'Page not found'],
  ] as const) {
    test(`guest ${path}`, async ({ page }) => {
      await fakeSessionApi(page);
      await gotoApp(page, path);
      await expect(
        page.getByRole('heading', { level: 1, name: heading }),
      ).toBeVisible();
      await expectNoA11yViolations(page);
      await expectFitsSmallScreen(page);
    });
  }

  test('dashboard', async ({ page }) => {
    await fakeSessionApi(page, { signedIn: true });
    await gotoApp(page, DASHBOARD);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Dashboard' }),
    ).toBeVisible();
    await expectNoA11yViolations(page);
    await expectFitsSmallScreen(page);
  });

  test('onboarding step', async ({ page }) => {
    await fakeSessionApi(page, { signedIn: true, needsOnboarding: true });
    await gotoApp(page, DASHBOARD);
    await expect(page.getByText('Step 1 of 3')).toBeVisible();
    await expectFlowSettled(page);
    await expectNoA11yViolations(page);
    await expectFitsSmallScreen(page);
  });
});

/** The longest movement right after going from step 1 to step 2. */
const motionBetweenSteps = async (page: Page) => {
  await fakeSessionApi(page, { signedIn: true, needsOnboarding: true });
  await gotoApp(page, DASHBOARD);
  await expect(page.getByText('Step 1 of 3')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Step 2 of 3')).toBeVisible();
  return page.evaluate(longestMotion);
};

test.describe('motion', () => {
  // The control: without it, the other test could measure nothing.
  test('flow steps move by default', async ({ page }) => {
    expect(await motionBetweenSteps(page)).toBeGreaterThan(0.1);
  });

  test('flow steps honour prefers-reduced-motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await motionBetweenSteps(page)).toBeLessThanOrEqual(0.1);
  });
});
