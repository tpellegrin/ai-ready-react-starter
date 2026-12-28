import type { Page } from '@playwright/test';

import {
  hasStatus,
  invoices,
  nameOf,
  serveInvoices,
  words,
  type Invoice,
} from './invoices';
import {
  currentAppPath,
  expect,
  expectFitsSmallScreen,
  expectNoA11yViolations,
  gate,
  gotoApp,
  navigationLink,
  needs,
  signInWithForm,
  test,
  title,
} from './support';

const newest = invoices.toReversed();
const names = (list: Invoice[]) => list.map(nameOf);

/** The numbers on the page, top to bottom. */
const shown = (page: Page) =>
  page
    .getByRole('main')
    .getByText(/^INV-2026-\d+$/)
    .filter({ visible: true });
const searchField = (page: Page) =>
  page
    .getByRole('main')
    .getByRole('searchbox')
    .or(page.getByRole('main').getByRole('textbox', { name: /search/i }))
    .first();
const status = (page: Page) =>
  page.getByRole('main').getByRole('combobox', { name: 'Status' });

const open = async (page: Page, address = '/invoices') => {
  await gotoApp(page, address);
  await needs(shown(page), 'a list of invoices');
};

/** Finds three things out of everything: a text, a status, an order. */
const nordlys = invoices.filter(
  (invoice) => invoice.customer.name === 'Nordlys Architects',
);
const find = async (page: Page) => {
  await needs(searchField(page), 'a search');
  await needs(status(page), 'a choice of the status');
  await status(page).selectOption(words.status);
  await expect(shown(page)).toHaveText(names(newest.filter(hasStatus)));
  await searchField(page).fill('INV-2026-22');
  const found = newest.filter(
    (invoice) => hasStatus(invoice) && invoice.number.startsWith('INV-2026-22'),
  );
  await expect(shown(page)).toHaveText(names(found));
  return found;
};

test('the navigation leads to the ten latest invoices, and further', async ({
  page,
}) => {
  await serveInvoices(page);
  await gotoApp(page);
  const link = await navigationLink(page, 'Invoices');
  await needs(link, 'the page "Invoices"');
  await link.click();
  await expect(title(page, 'Invoices')).toBeVisible();
  await expect(shown(page)).toHaveText(names(newest.slice(0, 10)));
  await needs(page.getByText(/23 in total/), 'how many invoices there are');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(shown(page)).toHaveText(names(newest.slice(10, 20)));
  await page.getByRole('button', { name: 'Previous' }).click();
  await expect(shown(page)).toHaveText(names(newest.slice(0, 10)));
});

test('people can turn the order round', async ({ page }) => {
  await serveInvoices(page);
  await open(page);
  // Buttons above the columns, or one choice where there are no columns.
  const choice = page.getByRole('combobox', { name: /sort|order/i });
  const column = page
    .getByRole('columnheader', { name: words.sortBy })
    .getByRole('button');
  await needs(choice.or(column), 'a way to sort');
  if (await choice.isVisible()) {
    const labels = await choice.getByRole('option').allTextContents();
    const upwards = labels.find(
      (label) => words.sortBy.test(label) && /asc|lowest|a.?z/i.test(label),
    );
    await choice.selectOption({ label: String(upwards) });
  } else {
    await column.click();
    await expect(shown(page).first()).toBeVisible();
    if ((await shown(page).first().textContent()) !== 'INV-2026-201') {
      await page.waitForTimeout(500);
    }
    if ((await shown(page).first().textContent()) !== 'INV-2026-201') {
      await column.click();
    }
  }
  await expect(shown(page)).toHaveText(names(invoices.slice(0, 10)));
});

test('what was found is still there after a reload', async ({ page }) => {
  await serveInvoices(page);
  await open(page);
  const found = await find(page);
  await page.reload();
  await expect(shown(page)).toHaveText(names(found));
  await expect(searchField(page)).toHaveValue('INV-2026-22');
});

test('a colleague who gets the address sees the same invoices', async ({
  page,
  context,
}) => {
  await serveInvoices(page);
  await open(page);
  const found = await find(page);
  const theirs = await context.newPage();
  await serveInvoices(theirs);
  await theirs.goto(page.url());
  await expect(shown(theirs)).toHaveText(names(found));
});

test('signing in first leads to what the address says', async ({
  page,
  context,
}) => {
  await serveInvoices(page);
  await open(page);
  const found = await find(page);
  const theirs = await context.newPage();
  await serveInvoices(theirs, { signedIn: false });
  await theirs.goto(page.url());
  await signInWithForm(theirs);
  await expect(shown(theirs)).toHaveText(names(found));
});

test('Back leads to what was there before, and typing does not get in the way', async ({
  page,
}) => {
  await serveInvoices(page);
  await gotoApp(page);
  await expect(title(page, /./)).toBeVisible();
  await open(page);
  await needs(status(page), 'a choice of the status');
  await needs(searchField(page), 'a search');
  await status(page).selectOption(words.status);
  await expect(shown(page)).toHaveText(names(newest.filter(hasStatus)));
  await status(page).selectOption('All');
  await expect(shown(page)).toHaveText(names(newest.slice(0, 10)));
  const entries = () => page.evaluate(() => history.length);
  const before = await entries();
  await searchField(page).pressSequentially('nordlys', { delay: 60 });
  await expect(shown(page)).toHaveText(names(nordlys.toReversed()));
  expect(await entries()).toBeLessThanOrEqual(before + 1);
  await expect(searchField(page)).toBeFocused();
  // One step back per decision, whichever way typing was counted.
  await page.goBack();
  if ((await entries()) > before) await page.goBack();
  await expect(shown(page)).toHaveText(names(newest.filter(hasStatus)));
});

test('an address with wrong values still shows invoices', async ({ page }) => {
  await serveInvoices(page);
  await open(page);
  await find(page);
  const [path = '', query = ''] = currentAppPath(page).split('?');
  const wrong = new URLSearchParams(query);
  const known = [...wrong.keys()];
  test.skip(known.length === 0, 'missing: an address for a search');
  for (const key of known) wrong.set(key, key === 'q' ? '' : '<nope>');
  wrong.set('page', '99');
  await gotoApp(page, `${path}?${wrong}`);
  await expect(shown(page).first()).toBeVisible();
});

test('nothing found is told apart from having no invoices', async ({
  page,
}) => {
  await serveInvoices(page);
  await open(page);
  await needs(searchField(page), 'a search');
  await searchField(page).fill('nothing like this');
  await expect(shown(page)).toHaveCount(0);
  await expect(page.getByText('No invoices yet')).toHaveCount(0);
  const back = page
    .getByRole('main')
    .getByRole('button', { name: /clear|all|reset/i });
  await back.first().click();
  await expect(shown(page)).toHaveCount(10);

  await page.unrouteAll();
  await serveInvoices(page, { rows: [] });
  await page.reload();
  await expect(page.getByText('No invoices yet')).toBeVisible();
});

test('a late answer to an earlier search never replaces the current one', async ({
  page,
}) => {
  const { opened, open: release } = gate();
  await serveInvoices(page, {
    answer: async ({ query }) => {
      if (query.get('q') === 'fjord') await opened;
      return undefined;
    },
  });
  await open(page);
  await needs(searchField(page), 'a search');
  const late = page.waitForRequest(/invoices\?.*q=fjord/);
  await searchField(page).fill('fjord');
  await late;
  await searchField(page).fill('nordlys');
  await expect(shown(page)).toHaveText(names(nordlys.toReversed()));
  release();
  await page.waitForTimeout(500);
  await expect(shown(page)).toHaveText(names(nordlys.toReversed()));
});

test('when the list cannot be loaded, people read it and can try again', async ({
  page,
}) => {
  let isDown = true;
  await serveInvoices(page, {
    answer: () => (isDown ? { status: 503, body: {} } : undefined),
  });
  await gotoApp(page, '/invoices');
  await needs(title(page, 'Invoices'), 'the page "Invoices"');
  const again = page.getByRole('main').getByRole('button', { name: /again/i });
  await expect(again).toBeVisible({ timeout: 20_000 });
  isDown = false;
  await again.click();
  await expect(shown(page)).toHaveCount(10);
});

test('no accessibility violations, and everything fits a small phone', async ({
  page,
}) => {
  await serveInvoices(page);
  await open(page);
  await expectNoA11yViolations(page);
  await expectFitsSmallScreen(page);
  await needs(searchField(page), 'a search');
  await needs(status(page), 'a choice of the status');
});
