import { expect, gotoApp, test } from '../fixtures';
import { fakeSessionApi } from '../session';
import { rows, titleOf, type Row } from '../production/invoices.domain';

/** A record's address, opened directly in a build deployed under /app/. */
test('a record opens from its address under a sub-path, against the API below it', async ({
  page,
}) => {
  await fakeSessionApi(page, { signedIn: true });
  const requested: string[] = [];
  const [row] = rows as [Row];
  await page.route('**/api/invoices/**', (route) => {
    requested.push(new URL(route.request().url()).pathname);
    return route.fulfill({ json: row });
  });
  await gotoApp(page, `/invoices/${row.id}`);
  await expect(
    page.getByRole('heading', { level: 1, name: titleOf(row) }),
  ).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/app/');
  expect(requested).toContain(`/app/api/invoices/${row.id}`);
  expect(requested.filter((url) => !url.startsWith('/app/api/'))).toEqual([]);
});
