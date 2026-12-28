import type { Page } from '@playwright/test';

import { serveInvoices, withStatus } from './invoices';
import {
  expect,
  expectExplained,
  expectNoA11yViolations,
  gotoApp,
  needs,
  test,
  title,
  type ApiRequest,
} from './support';

const invoice = withStatus('sent');
/** The day it is for the browser, as the API writes days. */
const today = (page: Page, days = 0) =>
  page.evaluate((offset) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map((part) => String(part).padStart(2, '0'))
      .join('-');
  }, days);

const pay = (page: Page) =>
  page.getByRole('main').getByRole('button', { name: 'Mark as paid' });
const paidOn = (page: Page) => page.getByLabel(/^Paid on/);
const save = (page: Page) => page.getByRole('button', { name: /^Save/ });
const isPayment = ({ path }: ApiRequest) => path.endsWith('/payment');
const status = (page: Page) =>
  page.getByRole('main').getByText('Paid', { exact: true });

const open = async (page: Page, { id, number } = invoice) => {
  await gotoApp(page, `/invoices/${id}`);
  await needs(title(page, number), 'a page for one invoice');
};
const openForm = async (page: Page) => {
  await open(page);
  await needs(pay(page), 'the button "Mark as paid"');
  await pay(page).click();
  await needs(paidOn(page), 'a question for the day');
};

test('a sent invoice is marked as paid today, once, and is final then', async ({
  page,
}) => {
  const { writes } = await serveInvoices(page);
  await openForm(page);
  const day = await today(page);
  await expect(paidOn(page)).toHaveValue(day);
  await save(page).dblclick();
  await expect(status(page)).toBeVisible();
  await expect(paidOn(page)).toHaveCount(0);
  await expect(pay(page)).toHaveCount(0);
  await expect(
    page.getByRole('main').getByRole('button', { name: /^Edit/ }),
  ).toHaveCount(0);
  expect(
    writes().map(({ method, path, body }) => [method, path, body]),
  ).toEqual([['POST', `/invoices/${invoice.id}/payment`, { paidOn: day }]]);
});

test('the money may have arrived earlier, but not in the future', async ({
  page,
}) => {
  const { writes } = await serveInvoices(page);
  await openForm(page);
  await paidOn(page).fill(await today(page, 1));
  await save(page).click();
  await expectExplained(paidOn(page));
  expect(writes()).toEqual([]);
  const earlier = await today(page, -3);
  await paidOn(page).fill(earlier);
  await save(page).click();
  await expect(status(page)).toBeVisible();
  expect(writes().map(({ body }) => body)).toEqual([{ paidOn: earlier }]);
});

test('drafts and paid invoices cannot be marked, an overdue one can', async ({
  page,
}) => {
  await serveInvoices(page);
  await openForm(page);
  await page.goto('about:blank');
  await open(page, withStatus('overdue'));
  await expect(pay(page)).toBeVisible();
  for (const other of ['draft', 'paid']) {
    await page.goto('about:blank');
    await open(page, withStatus(other));
    await expect(pay(page), other).toHaveCount(0);
  }
});

test('when a colleague was faster, people read it and see the invoice as it is', async ({
  page,
}) => {
  const { stored, writes } = await serveInvoices(page, {
    answer: (request) => {
      if (!isPayment(request)) return undefined;
      const theirs = stored.find(({ id }) => id === invoice.id);
      if (theirs) theirs.status = 'paid';
      return { status: 409, body: {} };
    },
  });
  await openForm(page);
  await save(page).click();
  await expect(
    page
      .getByRole('alert')
      .or(page.getByRole('status'))
      .filter({ hasText: /already|paid|someone|somebody|colleague|changed/i })
      .first(),
  ).toBeVisible();
  // The page behind a dialog is hidden from everybody but the eye.
  await expect(
    page.locator('main').getByText('Paid', { exact: true }).first(),
  ).toBeVisible();
  expect(writes()).toHaveLength(1);
});

test('a lost connection keeps the day, and it can be saved again', async ({
  page,
}) => {
  let isDown = true;
  const { writes } = await serveInvoices(page, {
    answer: (request) => (isDown && isPayment(request) ? 'offline' : undefined),
  });
  await openForm(page);
  const earlier = await today(page, -2);
  await paidOn(page).fill(earlier);
  await save(page).click();
  await expect(page.getByRole('alert').first()).toBeVisible();
  await expect(paidOn(page)).toHaveValue(earlier);
  isDown = false;
  await save(page).click();
  await expect(status(page)).toBeVisible();
  expect(writes()).toHaveLength(2);
});

test('the list says "Paid" as well', async ({ page }) => {
  await serveInvoices(page);
  await openForm(page);
  await save(page).click();
  await expect(status(page)).toBeVisible();
  await gotoApp(page, '/invoices?q=INV-2026-202');
  await needs(
    page.getByRole('main').getByText(invoice.number).first(),
    'the list of invoices',
  );
  await expect(
    page.getByRole('row').filter({ hasText: invoice.number }),
  ).toContainText('Paid');
});

test('an invoice can still be edited, and a draft be deleted', async ({
  page,
}) => {
  const { writes } = await serveInvoices(page);
  await open(page);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel(/^For/).fill('Second survey');
  await save(page).click();
  const main = page.getByRole('main');
  await expect(main.getByText('Second survey').first()).toBeVisible();
  const draft = withStatus('draft');
  await page.goto('about:blank');
  await open(page, draft);
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(title(page, draft.number)).toHaveCount(0);
  expect(writes().map(({ method, path }) => `${method} ${path}`)).toEqual([
    `PUT /invoices/${invoice.id}`,
    `DELETE /invoices/${draft.id}`,
  ]);
});

test('no accessibility violations while the day is asked for', async ({
  page,
}) => {
  await serveInvoices(page);
  await openForm(page);
  await expectNoA11yViolations(page);
});

test.describe('in a browser that asks for Portuguese', () => {
  test.use({ locale: 'pt-BR' });

  test('the new button speaks Portuguese, too', async ({ page }) => {
    await serveInvoices(page);
    await open(page);
    const buttons = await page
      .getByRole('main')
      .getByRole('button')
      .allInnerTexts();
    test.skip(buttons.length < 2, 'missing: the button "Mark as paid"');
    expect(buttons.join()).not.toContain('Mark as paid');
  });
});
