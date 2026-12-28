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
import { DASHBOARD, fakeSessionApi, signInWithForm } from '../session';

/**
 * Public pages beside a protected area, on a real build: they open whatever
 * the session is, and the way in and out leads where people expect.
 */
test.use({
  allowedConsoleErrors: [
    /Failed to load resource: the server responded with a status of (401|503)/,
  ],
});

const home = (page: Page) =>
  page.getByRole('heading', { level: 1, name: /^Welcome to / });
const dashboard = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'Dashboard' });

test('the start page opens signed out, and leads through sign-in to the app and back', async ({
  page,
}) => {
  await fakeSessionApi(page);
  await gotoApp(page);
  await expect(home(page)).toBeVisible();
  await expectNoA11yViolations(page);

  await openMenu(page);
  await page.getByRole('link', { name: 'Sign in' }).click();
  await signInWithForm(page);
  await expect(dashboard(page)).toBeVisible();
  expect(currentAppPath(page)).toBe(DASHBOARD);

  await gotoApp(page);
  await expect(home(page)).toBeVisible();
  await openMenu(page);
  await page.getByRole('link', { name: 'Open the app' }).click();
  await expect(dashboard(page)).toBeVisible();
});

test('the start page does not wait for the session check, nor care if it fails', async ({
  page,
}) => {
  const api = await fakeSessionApi(page, { signedIn: true });
  api.fail('restore', 503);
  await gotoApp(page);
  await expect(home(page)).toBeVisible();

  // The protected area does care, and says so in place.
  await openMenu(page);
  await page.getByRole('link', { name: 'Sign in' }).click();
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: "We couldn't check your session",
    }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(dashboard(page)).toBeVisible();
});

test('a protected address asks to sign in and opens afterwards; signing out keeps public pages open', async ({
  page,
}) => {
  await fakeSessionApi(page);
  await gotoApp(page, DASHBOARD);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Sign in' }),
  ).toBeVisible();
  await expect(dashboard(page)).toBeHidden();
  await signInWithForm(page);
  await expect(dashboard(page)).toBeVisible();
  expect(currentAppPath(page)).toBe(DASHBOARD);

  await openMenu(page);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Sign in' }),
  ).toBeVisible();
  await gotoApp(page);
  await expect(home(page)).toBeVisible();
  await openMenu(page);
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  await expectFitsSmallScreen(page);
});
