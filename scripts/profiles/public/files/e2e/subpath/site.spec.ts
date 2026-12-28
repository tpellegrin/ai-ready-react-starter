import { expect, gotoApp, test } from '../fixtures';

/** The production build deployed under a sub-path (BASE_PATH=/app/). */
test('the site and all its files load below the base path', async ({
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
  await gotoApp(page);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(new URL(page.url()).pathname).toBe('/app/');
  expect(outside).toEqual([]);
});
