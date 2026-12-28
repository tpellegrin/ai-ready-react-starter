import { expect, gotoApp, test } from '../fixtures';

/**
 * The Vite dev server runs React's development build, where Strict Mode
 * (src/main.tsx) mounts, unmounts and remounts every effect. Built sites
 * never do that, so this is the only browser-level check that navigation,
 * transitions and focus survive the replay.
 */
test('pages open and Back works under Strict Mode', async ({ page }) => {
  await gotoApp(page);
  const start = page.getByRole('heading', {
    level: 1,
    name: 'Sat right through?',
  });
  await expect(start).toBeVisible();

  await page.evaluate(() => {
    window.location.hash = '#/does-not-exist';
  });
  await expect(
    page.getByRole('heading', { level: 1, name: 'Page not found' }),
  ).toBeVisible();
  await page.goBack();
  await expect(start).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
});
