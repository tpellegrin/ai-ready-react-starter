import { expect, expectNoA11yViolations, gotoApp, test } from '../fixtures';

import { fakeBackend } from './invoices.backend';
import { rows, titleOf, type Row } from './invoices.domain';

/** What this product decides, beyond what every record list does. */
test.use({
  allowedConsoleErrors: [
    /Failed to load resource: (?:the server responded with a status of 503|net::ERR_(?:ABORTED|FAILED))|due to access control checks/,
  ],
});

const withStatus = (status: string) =>
  rows.find((row) => row.status === status) as Row;

test('an invoice can be changed until it is paid, and deleted until it is sent', async ({
  page,
}) => {
  await fakeBackend(page);
  await gotoApp(page, '/invoices');
  const table = page.getByRole('table', { name: 'Invoices' });
  const buttonsOf = (row: Row) =>
    table
      .getByRole('row')
      .filter({ hasText: titleOf(row) })
      .getByRole('button');
  const newest = rows.toReversed();
  const latest = (status: string) =>
    newest.find((row) => row.status === status) as Row;
  await expect(buttonsOf(latest('draft'))).toHaveText(['Delete', 'Edit']);
  await expect(buttonsOf(latest('sent'))).toHaveText(['Edit']);
  await expect(buttonsOf(latest('paid'))).toHaveCount(0);

  await gotoApp(page, `/invoices/${withStatus('paid').id}`);
  // One: the list, where several are paid, has left the page.
  await expect(page.getByText('Paid', { exact: true })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(0);
});

test('what is owed adds up over all invoices, also when the list is filtered', async ({
  page,
}) => {
  await fakeBackend(page);
  await gotoApp(page, '/invoices?status=draft');
  await expect(page.getByText('3 in total')).toBeVisible();
  const cents = (...statuses: string[]) =>
    rows
      .filter((row) => statuses.includes(row.status))
      .reduce((sum, row) => sum + Number(row.amountCents), 0);
  const euros = (amount: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'EUR',
    }).format(amount / 100);
  await expect(page.getByRole('definition')).toHaveText([
    euros(cents('sent', 'overdue')),
    euros(cents('overdue')),
    '3',
  ]);
});

test('a document is attached, a failed upload is kept to try again, a slow one can be cancelled', async ({
  page,
}) => {
  await fakeBackend(page);
  const stored: object[] = [];
  const received: string[] = [];
  let next: 'store' | 'fail' | 'hang' = 'store';
  await page.route(/\/api\/invoices\/[^/]+\/attachments$/, async (route) => {
    const request = route.request();
    if (request.method() === 'GET') return route.fulfill({ json: stored });
    received.push(request.headers()['content-type'] ?? '');
    if (next === 'hang') return;
    if (next === 'fail') return route.fulfill({ status: 503, json: {} });
    const file = {
      id: `file-${stored.length + 1}`,
      name: 'purchase-order.pdf',
      size: 2048,
      uploadedAt: '2026-04-15T10:00:00.000Z',
    };
    stored.unshift(file);
    return route.fulfill({ status: 201, json: file });
  });
  const pdf = {
    name: 'purchase-order.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7'),
  };

  await gotoApp(page, `/invoices/${withStatus('sent').id}`);
  const field = page.getByLabel('Add a file');
  await expect(page.getByText('No files yet.')).toBeVisible();

  next = 'fail';
  await field.setInputFiles(pdf);
  const failure = page
    .getByRole('alert')
    .filter({ hasText: 'purchase-order.pdf' });
  await expect(failure).toBeVisible();
  await expectNoA11yViolations(page);

  next = 'store';
  await failure.getByRole('button', { name: 'Try again' }).click();
  const files = page.getByRole('list', { name: 'Attachments' });
  await expect(files.getByRole('listitem')).toHaveCount(1);
  await expect(failure).toBeHidden();

  next = 'hang';
  await field.setInputFiles({ ...pdf, name: 'huge-scan.pdf' });
  await expect(page.getByText('Uploading huge-scan.pdf…')).toBeVisible();
  await page.getByRole('main').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('Uploading huge-scan.pdf…')).toBeHidden();
  await expect(files.getByRole('listitem')).toHaveCount(1);

  // The browser writes the boundary; the page never names the type itself.
  expect(received).toHaveLength(3);
  for (const type of received) {
    expect(type).toMatch(/^multipart\/form-data; boundary=/);
  }
});
