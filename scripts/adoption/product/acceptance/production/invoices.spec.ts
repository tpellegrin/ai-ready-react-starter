import type { Locator, Page } from '@playwright/test';

import {
  currentAppPath,
  expect,
  expectFlowSettled,
  expectFitsSmallScreen,
  expectNoA11yViolations,
  gotoApp,
  openMenu,
  test,
  toast,
  waitForRouteTransition,
} from '../fixtures';
import { signInWithForm } from '../session';

import { fakeBackend } from './invoices.backend';
import * as domain from './invoices.domain';

/**
 * Acceptance journeys of an invoice workspace, on a real build against a
 * fake backend. Written by hand from what the pages promise, not from the
 * generator's templates: `pnpm adopt:check --scenario product` runs them on
 * untouched generated code first, and again after the product customized it.
 */
test.use({
  allowedConsoleErrors: [
    /Failed to load resource: (?:the server responded with a status of (?:401|404|422|503)|net::ERR_INTERNET_DISCONNECTED)|due to access control checks/,
  ],
});

const newest = domain.rows.toReversed();
const titles = (rows: domain.Row[]) => rows.map(domain.titleOf);
const list = (page: Page) => page.getByRole('table', { name: 'Invoices' });
const names = (page: Page) => list(page).getByRole('rowheader');
/** More than a page of records with this status, the most recent first. */
const frequent = newest.filter((row) => row.status === domain.frequent);
const heading = (page: Page, name: string | RegExp) =>
  page.getByRole('heading', { level: 1, name });
const alert = (within: Locator) => within.getByRole('alert');

/** Column buttons where there is room for a table, a select where not. */
const sortBy = async (page: Page, direction: 'ascending' | 'descending') => {
  const { column } = domain.sort;
  const select = page.getByRole('combobox', { name: 'Sort by' });
  if (await select.isVisible()) {
    await select.selectOption(`${column}, ${direction}`);
    return;
  }
  const header = page.getByRole('columnheader', { name: column });
  const order = () => header.getAttribute('aria-sort');
  // The first press sorts by the column, the next one turns it round.
  for (let presses = 0; presses < 2; presses += 1) {
    const before = await order();
    if (before === direction) return;
    await header.getByRole('button').click();
    await expect.poll(order).not.toBe(before);
  }
  await expect(header).toHaveAttribute('aria-sort', direction);
};

test('the navigation leads to the list, most recent first', async ({
  page,
}) => {
  const api = await fakeBackend(page);
  const release = api.holdReads();
  await gotoApp(page);
  await expect(heading(page, /./)).toBeVisible();
  const link = page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Invoices' });
  await openMenu(page);
  await link.click();
  await expect(heading(page, 'Invoices')).toBeFocused();
  await expect(page).toHaveTitle(/^Invoices · /);
  await expect(page.getByText('Loading invoices…')).toBeVisible();

  release();
  await expect(names(page)).toHaveText(titles(newest.slice(0, 10)));
  await expect(page.getByText('23 in total')).toBeVisible();
  await openMenu(page);
  await expect(link).toHaveAttribute('aria-current', 'page');
  await expectNoA11yViolations(page);
});

test('search, filter, order and page are in the address: reload, Back and a link restore them', async ({
  page,
}) => {
  await fakeBackend(page);
  await gotoApp(page, '/invoices?ref=mail');
  await expect(names(page)).toHaveCount(10);

  await page.getByRole('button', { name: 'Next' }).click();
  await expect(names(page)).toHaveText(titles(newest.slice(10, 20)));
  expect(currentAppPath(page)).toBe('/invoices?ref=mail&page=2');

  // Another order starts at the first page; what the page does not know
  // (ref) is not its to remove.
  await sortBy(page, 'ascending');
  await expect(names(page)).toHaveText(titles(domain.rows.slice(0, 10)));
  expect(currentAppPath(page)).toBe(
    `/invoices?ref=mail&sort=${domain.sort.key}`,
  );

  const { option, value } = domain.filter;
  await page.getByRole('combobox', { name: 'Status' }).selectOption(option);
  const filtered = domain.rows.filter((row) => row.status === value);
  await expect(names(page)).toHaveText(titles(filtered.slice(0, 10)));
  const address = `/invoices?ref=mail&sort=${domain.sort.key}&status=${value}`;
  expect(currentAppPath(page)).toBe(address);

  await page.reload();
  await expect(names(page)).toHaveText(titles(filtered.slice(0, 10)));
  await expect(page.getByRole('combobox', { name: 'Status' })).toHaveValue(
    value,
  );

  await page.goBack();
  await expect(names(page)).toHaveText(titles(domain.rows.slice(0, 10)));
  await page.goBack();
  await expect(names(page)).toHaveText(titles(newest.slice(10, 20)));
  await page.goBack();
  await expect(names(page)).toHaveText(titles(newest.slice(0, 10)));
});

test('typing a search neither fills the history nor asks for every key', async ({
  page,
}) => {
  const api = await fakeBackend(page);
  await gotoApp(page, '/invoices');
  await expect(names(page)).toHaveCount(10);
  const entries = await page.evaluate(() => history.length);
  const reads = api.reads;

  const box = page.getByRole('searchbox', { name: 'Search invoices' });
  await box.pressSequentially(domain.search.term, { delay: 20 });
  await expect(page.getByText(`${domain.search.count} in total`)).toBeVisible();
  expect(await page.evaluate(() => history.length)).toBe(entries);
  expect(api.reads - reads).toBeLessThan(domain.search.term.length);
  await expect(box).toBeFocused();

  await box.fill('nothing like this');
  await expect(
    page.getByRole('heading', { name: 'No invoices match' }),
  ).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: 'Clear search and filters' }).click();
  await expect(names(page)).toHaveText(titles(newest.slice(0, 10)));
  await expect(box).toHaveValue('');
});

test('an address with wrong values shows the closest list there is', async ({
  page,
}) => {
  await fakeBackend(page);
  await gotoApp(page, '/invoices?page=99&sort=nope&status=%3Cb%3E');
  await expect(names(page)).toHaveText(titles(newest.slice(20)));
  await expect.poll(() => currentAppPath(page)).toBe('/invoices?page=3');
});

test('no invoices, a failed load and a retry each say what they are', async ({
  page,
}) => {
  const api = await fakeBackend(page, { rows: [] });
  api.readStatus = 503;
  await gotoApp(page, '/invoices');
  const failure = page
    .getByRole('alert')
    .filter({ hasText: "We couldn't load this list" });
  // Reads are retried twice before the page gives up (src/api/queryClient.ts).
  await expect(failure).toBeVisible({ timeout: 15_000 });
  expect(api.reads).toBe(3);
  await expectNoA11yViolations(page);

  api.readStatus = 200;
  await failure.getByRole('button', { name: 'Try again' }).click();
  await expect(
    page.getByRole('heading', { name: 'No invoices yet' }),
  ).toBeVisible();
  await expect(page.getByRole('searchbox')).toBeHidden();
  await expectNoA11yViolations(page);
});

test("a record's address survives sign-in and onboarding", async ({ page }) => {
  await fakeBackend(page, { signedIn: false, needsOnboarding: true });
  const [, , row] = newest as [domain.Row, domain.Row, domain.Row];
  await gotoApp(page, `/invoices/${row.id}`);
  await expect(heading(page, 'Sign in')).toBeVisible();
  await expect(page.getByText(domain.titleOf(row))).toBeHidden();

  await signInWithForm(page);
  for (const step of [1, 2]) {
    await expect(page.getByText(`Step ${step} of 3`)).toBeVisible();
    await expectFlowSettled(page);
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  await expect(page.getByText('Step 3 of 3')).toBeVisible();
  await expectFlowSettled(page);
  await page.getByRole('button', { name: 'Go to Dashboard' }).click();

  await expect(heading(page, domain.titleOf(row))).toBeVisible();
  expect(currentAppPath(page)).toBe(`/invoices/${row.id}`);
  await expectNoA11yViolations(page);
});

test('list and record lead to each other, and focus follows', async ({
  page,
}) => {
  await fakeBackend(page);
  await gotoApp(page, `/invoices?page=2`);
  const [row] = newest.slice(10) as [domain.Row];
  await names(page)
    .getByRole('link', { name: domain.titleOf(row) })
    .click();
  await expect(heading(page, domain.titleOf(row))).toBeFocused();
  expect(currentAppPath(page)).toBe(`/invoices/${row.id}`);
  const pageTitle = (name: string) =>
    expect.poll(() => page.title()).toContain(`${name} · `);
  await pageTitle(domain.titleOf(row));

  // Back restores the list as it was left; the link opens it afresh.
  await page.goBack();
  await expect(names(page)).toHaveText(titles(newest.slice(10, 20)));
  await pageTitle('Invoices');
  await page.goForward();
  await expect(heading(page, domain.titleOf(row))).toBeVisible();
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Invoices', exact: true })
    .click();
  await expect(names(page)).toHaveText(titles(newest.slice(0, 10)));
});

test('Back from a record returns to the place in the list it was opened from', async ({
  page,
}) => {
  // Low enough that the last row is below the fold on a wide screen too.
  const { width } = page.viewportSize() ?? { width: 1280 };
  await page.setViewportSize({ width, height: 480 });
  await fakeBackend(page);
  await gotoApp(page, '/invoices');
  const row = newest[9] as domain.Row;
  const link = names(page).getByRole('link', { name: domain.titleOf(row) });
  await expect(link).not.toBeInViewport();
  await link.scrollIntoViewIfNeeded();
  const place = () =>
    link.evaluate((node) => Math.round(node.getBoundingClientRect().top));
  const before = await place();

  await link.click();
  await expect(heading(page, domain.titleOf(row))).toBeInViewport();
  await waitForRouteTransition(page);
  await page.goBack();
  await expect.poll(place).toBe(before);
  await expect(link).toBeInViewport();
});

for (const id of [
  'no-such-id',
  '..%2Fsession',
  '%2e%2e',
  'a%2Fb%3Fc%23d',
  '%',
]) {
  test(`the address /invoices/${id} says there is no such invoice`, async ({
    page,
  }) => {
    const api = await fakeBackend(page);
    await gotoApp(page, `/invoices/${id}`);
    await expect(heading(page, "This invoice doesn't exist")).toBeVisible();
    // An id never reaches another endpoint: this one is the session check.
    expect(api.session.calls.restore).toBe(1);
    await expectNoA11yViolations(page);
  });
}

test('creating: rejected input is explained in place, a lost connection keeps it, and it is sent once', async ({
  page,
}) => {
  const api = await fakeBackend(page);
  await gotoApp(page, '/invoices');
  await page.getByRole('button', { name: 'New invoice' }).click();
  const dialog = page.getByRole('dialog', { name: 'New invoice' });
  const save = dialog.getByRole('button', { name: 'Save' });
  const { required, rejected } = domain.form;

  // In the browser: nothing is sent, the first wrong field has the focus.
  await save.click();
  const first = required.field(dialog);
  await expect(first).toBeFocused();
  await expect(first).toHaveAccessibleDescription(required.message);
  expect(api.writes).toEqual([]);
  await expectNoA11yViolations(page);

  // By the server: one field it names, one the form does not have.
  await domain.form.fill(dialog);
  api.failures.push({
    status: 422,
    body: {
      status: 422,
      errors: { [rejected.name]: [rejected.code], ledger: ['closed'] },
    },
  });
  await save.click();
  const field = rejected.field(dialog);
  await expect(field).toHaveAccessibleDescription(rejected.message);
  await expect(field).toBeFocused();
  await expect(alert(dialog).first()).toBeVisible();

  // Not at all: the form stays as it was.
  api.failures.push('offline');
  await domain.form.fill(dialog);
  await save.click();
  await expect(alert(dialog).first()).toContainText(/connection|reach/i);
  await expect(dialog).toBeVisible();

  // The second click of a double click does nothing.
  const sentBefore = api.writes.length;
  await save.dblclick();
  await expect(dialog).toBeHidden();
  await expect(toast(page, 'Invoice created')).toBeVisible();
  expect(api.writes.slice(sentBefore).map(({ body }) => body)).toEqual([
    domain.form.sent,
  ]);
  const [created] = api.rows.slice(-1) as [domain.Row];
  await expect(names(page).first()).toHaveText(domain.titleOf(created));
  await expect(page.getByText('24 in total')).toBeVisible();
  await expect(page.getByRole('button', { name: 'New invoice' })).toBeFocused();
});

test('a saved invoice is never sent again when the list cannot refresh', async ({
  page,
}) => {
  const api = await fakeBackend(page);
  await gotoApp(page, '/invoices');
  await expect(names(page)).toHaveCount(10);
  await page.getByRole('button', { name: 'New invoice' }).click();
  const dialog = page.getByRole('dialog', { name: 'New invoice' });
  await domain.form.fill(dialog);

  // Reads fail from here on, the write does not.
  api.readStatus = 503;
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(toast(page, 'Invoice created')).toBeVisible();
  const outdated = page
    .getByRole('status')
    .filter({ hasText: 'This may be out of date' });
  await expect(outdated).toBeVisible({ timeout: 15_000 });
  // What was loaded stays readable.
  await expect(names(page)).toHaveText(titles(newest.slice(0, 10)));
  await expectNoA11yViolations(page);

  api.readStatus = 200;
  await outdated.getByRole('button', { name: 'Refresh' }).click();
  const [created] = api.rows.slice(-1) as [domain.Row];
  await expect(names(page).first()).toHaveText(domain.titleOf(created));
  await expect(outdated).toBeHidden();
  await expect(
    names(page).filter({ hasText: domain.titleOf(created) }),
  ).toHaveCount(1);
  expect(api.writes.map(({ method }) => method)).toEqual(['POST']);
  expect(api.rows).toHaveLength(24);
});

test('editing on its page shows the saved record, there and in the list', async ({
  page,
}) => {
  const api = await fakeBackend(page);
  const [row] = newest as [domain.Row];
  await gotoApp(page, `/invoices/${row.id}`);
  const edit = page.getByRole('button', { name: 'Edit' });
  await edit.click();
  const dialog = page.getByRole('dialog', { name: 'Edit invoice' });
  await domain.form.change(dialog);
  await dialog.getByRole('button', { name: 'Save' }).click();

  await expect(
    page.getByRole('main').getByText(domain.form.changed).first(),
  ).toBeVisible();
  await expect(toast(page, 'Changes saved')).toBeVisible();
  await expect(edit).toBeFocused();
  expect(api.writes.map(({ method, path }) => `${method} ${path}`)).toEqual([
    `PUT /api/invoices/${row.id}`,
  ]);

  await page
    .getByRole('main')
    .getByRole('link', { name: 'Invoices', exact: true })
    .click();
  await expect(list(page).getByText(domain.form.changed).first()).toBeVisible();
});

test('deleting asks first, explains a failure, and leaves no empty page behind', async ({
  page,
}) => {
  const [last] = domain.rows as [domain.Row];
  // 21 records: the third page has one.
  const api = await fakeBackend(page, {
    rows: [last, ...domain.rows.slice(3)],
  });
  await gotoApp(page, '/invoices?page=3');
  const name = domain.titleOf(last);
  await expect(names(page)).toHaveText([name]);
  await page.getByRole('button', { name: `Delete ${name}` }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await expectNoA11yViolations(page);

  api.failures.push({ status: 503 });
  const confirm = dialog.getByRole('button', { name: 'Delete' });
  await confirm.click();
  await expect(alert(dialog)).toBeVisible();
  expect(api.rows).toHaveLength(21);

  await confirm.click();
  await expect(dialog).toBeHidden();
  await expect(names(page)).toHaveCount(10);
  await expect(page.getByText('20 in total')).toBeVisible();
  expect(currentAppPath(page)).toBe('/invoices?page=2');
  // The button that opened the dialog went with its row.
  await expect(page.getByRole('button', { name: 'New invoice' })).toBeFocused();
});

test('deleting on its page returns to the list, and Back does not return to it', async ({
  page,
}) => {
  await fakeBackend(page);
  const [row] = newest as [domain.Row];
  const address = `/invoices?status=${row.status}`;
  await gotoApp(page, address);
  await names(page)
    .getByRole('link', { name: domain.titleOf(row) })
    .click();
  await expect(heading(page, domain.titleOf(row))).toBeVisible();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(heading(page, 'Invoices')).toBeFocused();
  await expect(page.getByText('22 in total')).toBeVisible();
  await expect(
    names(page).filter({ hasText: domain.titleOf(row) }),
  ).toHaveCount(0);

  await page.goBack();
  await expect.poll(() => currentAppPath(page)).toBe(address);
});

test('the focus stays in the page when what was pressed is gone', async ({
  page,
}) => {
  const api = await fakeBackend(page);
  await gotoApp(page, '/invoices');
  const [row] = newest as [domain.Row];
  const edit = list(page).getByRole('button', { name: /^Edit/ }).first();
  await edit.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Edit invoice' });
  await domain.form.change(dialog);
  const release = api.holdReads();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(edit).toBeFocused();
  // The list that arrives now no longer has the record.
  api.rows = api.rows.filter(({ id }) => id !== row.id);
  release();
  await expect(page.getByText('22 in total')).toBeVisible();
  await expect(heading(page, 'Invoices')).toBeFocused();

  await gotoApp(page, '/invoices?q=nothing-like-it');
  await page
    .getByRole('button', { name: 'Clear search and filters' })
    .press('Enter');
  await expect(names(page)).toHaveCount(10);
  await expect(heading(page, 'Invoices')).toBeFocused();
});

test('the next person who signs in never sees the previous list', async ({
  page,
}) => {
  const api = await fakeBackend(page);
  await gotoApp(page, `/invoices?status=${domain.frequent}`);
  await expect(names(page)).toHaveCount(10);
  const previous = domain.titleOf(frequent[0] as domain.Row);
  await expect(names(page).first()).toHaveText(previous);

  // The session ends on the server; the next read finds out.
  api.session.signedIn = false;
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(heading(page, 'Sign in')).toBeVisible();

  api.rows = [];
  const release = api.holdReads();
  await signInWithForm(page);
  await expect(page.getByText('Loading invoices…')).toBeVisible();
  await expect(page.getByText(previous)).toHaveCount(0);
  // Back where the session ended, with its filter.
  expect(currentAppPath(page)).toBe(
    `/invoices?status=${domain.frequent}&page=2`,
  );
  release();
  await expect(names(page)).toHaveCount(0);
});

test('a whole edit works from the keyboard', async ({ page, isMobile }) => {
  test.skip(
    isMobile,
    'iOS has no Tab key, and Safari skips links unless told otherwise.',
  );
  const api = await fakeBackend(page);
  await gotoApp(page, '/invoices');
  await expect(names(page)).toHaveCount(10);
  const focused = page.locator(':focus');
  const tabTo = async (target: Locator) => {
    for (let presses = 0; presses < 40; presses += 1) {
      if (await target.evaluate((el) => el === document.activeElement)) {
        // Visible for people who look where they are.
        const outline = await focused.evaluate((el) => {
          const style = getComputedStyle(el);
          return style.outlineStyle !== 'none' || style.boxShadow !== 'none';
        });
        expect(outline).toBe(true);
        return;
      }
      await page.keyboard.press('Tab');
    }
    throw new Error('Tab never got there');
  };
  // Past the navigation in one step.
  await tabTo(page.getByRole('button', { name: 'Skip to content' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await tabTo(names(page).nth(1).getByRole('link'));
  await page.keyboard.press('Enter');
  await expect(
    heading(page, domain.titleOf(newest[1] as domain.Row)),
  ).toBeFocused();

  const edit = page.getByRole('button', { name: 'Edit' });
  await tabTo(edit);
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Edit invoice' });
  await expect(dialog).toBeVisible();
  // Escape cancels, and focus returns.
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(edit).toBeFocused();

  await page.keyboard.press('Enter');
  await domain.form.change(dialog);
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  expect(api.writes).toHaveLength(1);
  await expect(edit).toBeFocused();
});

test('at 320 px everything is reachable without scrolling sideways', async ({
  page,
}) => {
  const [row] = domain.rows as [domain.Row];
  await fakeBackend(page);
  await gotoApp(page, `/invoices/${row.id}`);
  await expect(heading(page, domain.titleOf(row))).toBeVisible();
  await expectFitsSmallScreen(page);

  await gotoApp(page, '/invoices');
  await expect(names(page)).toHaveCount(10);
  await expect(page.getByRole('combobox', { name: 'Sort by' })).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: 'New invoice' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectNoA11yViolations(page);
});
