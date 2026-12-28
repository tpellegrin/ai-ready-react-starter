import { currentAppPath, expect, gotoApp, test } from '../fixtures';
import { fakeSessionApi, signInWithForm } from '../session';

/**
 * The production build deployed under a sub-path (BASE_PATH=/app/): deep
 * links load, lazy pages find their chunks and requests stay below the
 * base path, also through sign-in.
 */
test.use({
  allowedConsoleErrors: [
    /Failed to load resource: the server responded with a status of 401/,
  ],
});

test('a protected address opens after sign-in, with every request below the base path', async ({
  page,
  baseURL,
}) => {
  const outside: string[] = [];
  page.on('request', (request) => {
    const url = request.url();
    if (/^https?:/.test(url) && !url.startsWith(baseURL ?? '')) {
      outside.push(url);
    }
  });
  await fakeSessionApi(page, { needsOnboarding: true });
  await gotoApp(page, '/flow/onboarding/welcome');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Sign in' }),
  ).toBeVisible();
  await signInWithForm(page);
  await expect(page.getByText('Step 1 of 3')).toBeVisible();
  expect(currentAppPath(page)).toBe('/flow/onboarding/welcome');
  expect(new URL(page.url()).pathname).toBe('/app/');
  expect(outside).toEqual([]);
});
