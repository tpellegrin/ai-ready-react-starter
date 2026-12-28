import type { Page } from '@playwright/test';

import {
  isGenerated,
  nameOf,
  refused,
  serveInvoices,
  withStatus,
  words,
} from './invoices';
import {
  currentAppPath,
  expect,
  expectExplained,
  expectFitsSmallScreen,
  expectNoA11yViolations,
  gotoApp,
  needs,
  signInWithForm,
  test,
  title,
  type ApiRequest,
} from './support';

const invoice = withStatus('sent');
const address = `/invoices/${invoice.id}`;

const main = (page: Page) => page.getByRole('main');
const edit = (page: Page) => main(page).getByRole('button', { name: /^Edit/ });
const save = (page: Page) => page.getByRole('button', { name: /^Save/ });
const subject = (page: Page) =>
  page.getByRole('textbox', { name: words.subject });
const isChange = ({ method, path }: ApiRequest) =>
  method === 'PUT' && path === address;

const open = async (page: Page) => {
  await gotoApp(page, address);
  await needs(title(page, nameOf(invoice)), 'a page for one invoice');
};
const openForm = async (page: Page) => {
  await open(page);
  await needs(edit(page), 'a way to edit an invoice');
  await edit(page).click();
  await needs(subject(page), 'a form with what can be edited');
};

test('an invoice opens from its address, also when people sign in first', async ({
  page,
}) => {
  await serveInvoices(page, { signedIn: false });
  await gotoApp(page, address);
  await needs(page.getByLabel('Email'), 'a protected page');
  await expect(page.getByText(invoice.number)).toHaveCount(0);
  await signInWithForm(page);
  await needs(title(page, nameOf(invoice)), 'a page for one invoice');
  expect(currentAppPath(page)).toBe(address);
});

test('an address without an invoice says so', async ({ page }) => {
  await serveInvoices(page);
  await open(page);
  await gotoApp(page, '/invoices/inv-0');
  await expect(
    title(page, /exist|not found|no such|no invoice/i).first(),
  ).toBeVisible();
});

test('"Edit" opens a form with what is stored', async ({ page }) => {
  await serveInvoices(page);
  await openForm(page);
  await expect(subject(page)).toHaveValue(
    isGenerated ? invoice.number : invoice.subject,
  );
});

test('an emptied field is explained in place, and nothing is sent', async ({
  page,
}) => {
  const { writes } = await serveInvoices(page);
  await openForm(page);
  await subject(page).fill('');
  await save(page).click();
  await expectExplained(subject(page));
  await expect(subject(page)).toBeFocused();
  expect(writes()).toEqual([]);
});

test('a refusal by the server is explained at the field it is about', async ({
  page,
}) => {
  let refuses = true;
  const { writes } = await serveInvoices(page, {
    answer: (request) =>
      refuses && isChange(request)
        ? {
            status: 422,
            body: { errors: { [refused.name]: [refused.code] } },
          }
        : undefined,
  });
  await openForm(page);
  await subject(page).fill('Another text');
  await save(page).click();
  const field = page.getByLabel(refused.label).first();
  await expectExplained(field);
  await expect(page.getByText(refused.code, { exact: true })).toHaveCount(0);
  refuses = false;
  await expect(subject(page)).toHaveValue('Another text');
  expect(writes()).toHaveLength(1);
});

test('a lost connection keeps the changes, and they can be saved again', async ({
  page,
}) => {
  let isDown = true;
  const { writes } = await serveInvoices(page, {
    answer: (request) => (isDown && isChange(request) ? 'offline' : undefined),
  });
  await openForm(page);
  await subject(page).fill('Second survey');
  await save(page).click();
  await expect(page.getByRole('alert').first()).toBeVisible();
  await expect(subject(page)).toHaveValue('Second survey');
  isDown = false;
  await save(page).click();
  await expect(main(page).getByText('Second survey').first()).toBeVisible();
  expect(writes()).toHaveLength(2);
});

test('a double click sends the change once, and the page shows it', async ({
  page,
}) => {
  const { writes } = await serveInvoices(page);
  await openForm(page);
  await subject(page).fill('Second survey');
  await save(page).dblclick();
  await expect(main(page).getByText('Second survey').first()).toBeVisible();
  await expect(subject(page)).toHaveCount(0);
  expect(writes()).toHaveLength(1);
});

test('a saved change is not called failed when only reading fails afterwards', async ({
  page,
}) => {
  let isSaved = false;
  const { writes } = await serveInvoices(page, {
    answer: (request) => {
      if (isChange(request)) isSaved = true;
      return isSaved && request.method === 'GET'
        ? { status: 503, body: {} }
        : undefined;
    },
  });
  await openForm(page);
  await subject(page).fill('Second survey');
  await save(page).click();
  await expect(main(page).getByText('Second survey').first()).toBeVisible();
  await expect(subject(page)).toHaveCount(0);
  // Long enough for reads that are repeated before anybody gives up.
  await page.waitForTimeout(6000);
  await expect(main(page).getByText('Second survey').first()).toBeVisible();
  expect(writes()).toHaveLength(1);
});

test('saving an invoice that somebody has deleted says so', async ({
  page,
}) => {
  const { writes } = await serveInvoices(page, {
    answer: (request) => (isChange(request) ? { status: 404 } : undefined),
  });
  await openForm(page);
  await subject(page).fill('Second survey');
  await save(page).click();
  await expect(
    page
      .getByRole('alert')
      .or(page.getByText(/exist|deleted|not found/i))
      .first(),
  ).toBeVisible();
  expect(writes()).toHaveLength(1);
});

test('the keyboard opens the form and leaves it without saving', async ({
  page,
}) => {
  const { writes } = await serveInvoices(page);
  await open(page);
  await needs(edit(page), 'a way to edit an invoice');
  await edit(page).focus();
  await page.keyboard.press('Enter');
  await needs(subject(page), 'a form with what can be edited');
  await subject(page).fill('Not this');
  await page.getByRole('button', { name: 'Cancel' }).focus();
  await page.keyboard.press('Enter');
  await expect(subject(page)).toHaveCount(0);
  await expect(edit(page)).toBeFocused();
  expect(writes()).toEqual([]);
});

test('a paid invoice cannot be edited', async ({ page }) => {
  test.skip(isGenerated, 'missing: the rules of this product');
  await serveInvoices(page);
  await openForm(page);
  const paid = withStatus('paid');
  await gotoApp(page, `/invoices/${paid.id}`);
  await expect(title(page, paid.number)).toBeVisible();
  await expect(page.getByText('Paid', { exact: true }).first()).toBeVisible();
  await expect(edit(page)).toHaveCount(0);
});

test('no accessibility violations, and everything fits a small phone', async ({
  page,
}) => {
  await serveInvoices(page);
  await open(page);
  await expectNoA11yViolations(page);
  await needs(edit(page), 'a way to edit an invoice');
  await edit(page).click();
  await subject(page).fill('');
  await save(page).click();
  await expectNoA11yViolations(page);
  await expectFitsSmallScreen(page);
});

test.describe('in a browser that asks for Portuguese', () => {
  test.use({ locale: 'pt-BR' });

  test('words, amounts and dates are Portuguese', async ({ page }) => {
    test.skip(isGenerated, "missing: this product's amounts and dates");
    await serveInvoices(page);
    await open(page);
    const amount = new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'EUR',
    }).format(invoice.amountCents / 100);
    // Intl writes a space that does not break, HTML may not.
    const text = (await main(page).innerText()).replace(/\s/g, ' ');
    expect(text).toContain(amount.replace(/\s/g, ' '));
    for (const word of ['Customer', 'Amount', 'Issued', 'Due', 'Edit']) {
      expect(text).not.toMatch(new RegExp(`\\b${word}\\b`));
    }
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  });
});
