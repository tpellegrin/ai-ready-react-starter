import {
  currentAppPath,
  expect,
  expectFitsSmallScreen,
  expectNoA11yViolations,
  gotoApp,
  test,
} from '../fixtures';
import { DASHBOARD, fakeSessionApi } from '../session';

/**
 * A real build (VITE_AUTH_PROVIDER=session, no demo, no mocks) talking to a
 * fake backend at /api through page.route. Proves the production wiring:
 * cookie-session adapter and its failure handling.
 */
test.use({
  // Signed-out session checks answer 401, and failure tests answer 5xx.
  allowedConsoleErrors: [
    /Failed to load resource: the server responded with a status of (401|503)/,
  ],
});

// The reference feature's journeys are in resources.spec.ts (removed with
// it on adoption).

test('protected pages ask guests to sign in first', async ({ page }) => {
  await fakeSessionApi(page);
  await gotoApp(page, '/flow/onboarding/welcome');

  await expect(
    page.getByRole('heading', { level: 1, name: 'Sign in' }),
  ).toBeVisible();
  expect(currentAppPath(page)).toMatch(/^\/sign-in\?returnTo=/);
  await expect(page.getByText('Step 1 of 3')).toBeHidden();
});

test('an unreachable session check is recoverable in place', async ({
  page,
}) => {
  const api = await fakeSessionApi(page, { signedIn: true });
  api.fail('restore', 503);
  await gotoApp(page, DASHBOARD);

  await expect(
    page.getByRole('heading', {
      level: 1,
      name: "We couldn't check your session",
    }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Dashboard' }),
  ).toBeVisible();
});

test('a page stays where it is when its transition ends', async ({ page }) => {
  await fakeSessionApi(page);
  await gotoApp(page, '/sign-in');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Sign in' }),
  ).toBeVisible();

  // As a product may write it: a percentage needs an outlet that has the same
  // height during the transition and after it.
  await page.addStyleTag({
    content: '[data-app-scroller="shell"] { height: 100% !important; }',
  });

  // Frame by frame, from the first one to a few after the transition.
  const places = await page.evaluate(async () => {
    const seen = new Set<string>();
    window.location.hash = '#/does-not-exist';
    for (let settled = 0; settled < 10; ) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const heading = Array.from(document.querySelectorAll('h1')).find(
        (h1) => h1.textContent === 'Page not found',
      );
      const outlet = heading?.closest('.transition-status');
      if (!heading || !outlet) continue;
      seen.add(`${Math.round(heading.getBoundingClientRect().top)} px`);
      settled = outlet.matches('[class*="enter-active"]') ? 0 : settled + 1;
    }
    return [...seen];
  });
  expect(places).toHaveLength(1);
});

test.describe('a page whose files cannot be loaded', () => {
  test.use({
    allowedConsoleErrors: [
      // The second is what an error-reporting service would get.
      /Failed to load resource|^\[unexpected\] TypeError: .*module/,
    ],
  });

  test('waits for the connection, and opens after a reload', async ({
    page,
    context,
  }) => {
    await fakeSessionApi(page);
    await gotoApp(page, '/does-not-exist');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Page not found' }),
    ).toBeVisible();

    await context.setOffline(true);
    await page.evaluate(() => {
      window.location.hash = '#/sign-in';
    });
    await expect(
      page.getByRole('heading', { name: 'This page could not be loaded' }),
    ).toBeVisible();

    // Still no connection: the app stays instead of the browser's own page.
    const reload = page.getByRole('button', { name: 'Reload page' });
    const topOf = async () => Math.round((await reload.boundingBox())?.y ?? -1);
    const before = await topOf();
    await reload.click();
    await expect(page.getByText("We couldn't reach the server")).toBeVisible();
    // A second tap must not hit something else.
    expect(await topOf()).toBe(before);
    await expectNoA11yViolations(page);
    await expectFitsSmallScreen(page);

    // Safari remembers scripts that failed, also after a reload.
    await context.setOffline(false);
    await reload.click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Sign in' }),
    ).toBeVisible();
  });
});
