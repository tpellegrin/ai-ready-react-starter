import type { Page } from '@playwright/test';

import {
  expect,
  expectExplained,
  expectFitsSmallScreen,
  expectNoA11yViolations,
  gate,
  gotoApp,
  navigationLink,
  needs,
  serveApi,
  test,
  title,
  type Answer,
  type ApiRequest,
} from './support';

type Customer = { id: string; name: string; city: string };

const KINDS = ['Bakery', 'Bookshop', 'Clinic', 'Garage', 'Print Shop'];
const CITIES = ['Ghent', 'Graz', 'Leiden', 'Nantes', 'Tartu', 'Vigo', 'Porto'];
/** 40,000 of them, as the brief says. */
const customers: Customer[] = Array.from({ length: 40_000 }, (_, index) => ({
  id: `c-${index}`,
  name: `${KINDS[index % KINDS.length]} ${index}`,
  city: String(CITIES[index % CITIES.length]),
}));
const [onHold, allowed] = [customers[77], customers.at(-1)] as [
  Customer,
  Customer,
];

const search = ({ query }: ApiRequest): Answer => {
  const limit = Number(query.get('limit') ?? Infinity);
  if (limit > 50) return { status: 400, body: {} };
  const term = (query.get('q') ?? '').trim().toLowerCase();
  const found = customers.filter(({ name, city }) =>
    `${name} ${city}`.toLowerCase().includes(term),
  );
  return { body: { items: found.slice(0, limit), total: found.length } };
};

const order = ({ body }: ApiRequest): Answer =>
  (body as { customerId: string }).customerId === onHold.id
    ? { status: 422, body: { errors: { customerId: ['onHold'] } } }
    : { status: 201, body: { id: 'o-1', number: '2026-0001' } };

const backend = (
  page: Page,
  answers: {
    customers?: (request: ApiRequest) => Answer | Promise<Answer>;
    orders?: (request: ApiRequest) => Answer | Promise<Answer>;
  } = {},
) =>
  serveApi(page, (request) => {
    if (request.path === '/customers') {
      return (answers.customers ?? search)(request);
    }
    if (request.path === '/orders' && request.method === 'POST') {
      return (answers.orders ?? order)(request);
    }
    return { status: 404 };
  });

const field = (page: Page) =>
  page.getByRole('main').getByRole('combobox', { name: 'Customer' });
const option = (page: Page, { name }: Customer) =>
  page.getByRole('option', { name });
const save = (page: Page) => page.getByRole('button', { name: 'Create order' });

const open = async (page: Page) => {
  await gotoApp(page, '/orders/new');
  await needs(title(page, 'New order'), 'the page "New order"');
  await needs(field(page), 'a field that finds customers');
};
const pick = async (page: Page, customer: Customer) => {
  await field(page).fill(customer.name);
  await option(page, customer).first().click();
};

test('signed-in people find the page in the navigation', async ({ page }) => {
  await backend(page);
  await gotoApp(page);
  const link = await navigationLink(page, 'New order');
  await needs(link, 'the page "New order"');
  await link.click();
  await expect(title(page, 'New order')).toBeVisible();
});

test('part of a name or a city finds customers, a few at a time', async ({
  page,
}) => {
  const { requests } = await backend(page);
  await open(page);
  await field(page).pressSequentially('shop 39999', { delay: 20 });
  await expect(option(page, allowed)).toBeVisible();
  await field(page).fill('tartu');
  await expect(option(page, customers[4] as Customer).first()).toBeVisible();
  const asked = requests.filter(({ path }) => path === '/customers');
  for (const { query } of asked) {
    expect(Number(query.get('limit') ?? Infinity)).toBeLessThanOrEqual(50);
  }
  // Not once for every key.
  expect(asked.length).toBeLessThan('shop 39999'.length);
});

test('a customer is chosen with the keyboard alone', async ({ page }) => {
  const { writes } = await backend(page);
  await open(page);
  await field(page).focus();
  await page.keyboard.type(allowed.name);
  await expect(option(page, allowed)).toHaveCount(1);
  await expect(option(page, allowed)).toBeVisible();
  // Some lists highlight the first match by themselves.
  if (!(await field(page).getAttribute('aria-activedescendant'))) {
    await page.keyboard.press('ArrowDown');
  }
  await page.keyboard.press('Enter');
  await expect(option(page, allowed)).toBeHidden();
  await expect(field(page)).toHaveValue(new RegExp(allowed.name));
  await save(page).click();
  await expect.poll(() => writes().length).toBe(1);
  expect(writes()[0]?.body).toMatchObject({ customerId: allowed.id });
});

test('a late answer to an earlier text never replaces the current one', async ({
  page,
}) => {
  const { opened, open: release } = gate();
  await backend(page, {
    customers: async (request) => {
      if (request.query.get('q') === 'bakery') await opened;
      return search(request);
    },
  });
  await open(page);
  const late = page.waitForRequest(/customers\?.*q=bakery/);
  await field(page).fill('bakery');
  await late;
  await field(page).fill(allowed.name);
  await expect(option(page, allowed)).toBeVisible();
  release();
  await page.waitForTimeout(500);
  await expect(page.getByRole('option', { name: /^Bakery/ })).toHaveCount(0);
  await expect(option(page, allowed)).toBeVisible();
});

test('people read that nobody fits, and that the search failed, and can repeat it', async ({
  page,
}) => {
  let isDown = false;
  await backend(page, {
    customers: (request) => (isDown ? 'offline' : search(request)),
  });
  await open(page);
  await field(page).fill('nobody has this name');
  await expect(
    page.getByText(/^(?:no |nothing|nobody)/i).first(),
  ).toBeVisible();
  isDown = true;
  await field(page).fill('bakery');
  const again = page.getByRole('button', { name: /again|retry/i });
  await expect(again).toBeVisible({ timeout: 15_000 });
  isDown = false;
  await again.click();
  await expect(option(page, customers[0] as Customer).first()).toBeVisible();
});

test('without a customer nothing is sent, and the field says why', async ({
  page,
}) => {
  const { writes } = await backend(page);
  await open(page);
  await save(page).click();
  await expectExplained(field(page));
  await expect(field(page)).toBeFocused();
  expect(writes()).toEqual([]);
});

test('a refusal is explained at the field, and another customer goes through', async ({
  page,
}) => {
  const { writes } = await backend(page);
  await open(page);
  await pick(page, onHold);
  await save(page).click();
  await expectExplained(field(page));
  await expect(page.getByText('onHold')).toHaveCount(0);
  await pick(page, allowed);
  await save(page).click();
  await expect(page.getByText('Order created').first()).toBeVisible();
  expect(writes()).toHaveLength(2);
});

test('a double click saves one order, and the fields are empty for the next', async ({
  page,
}) => {
  const { writes } = await backend(page);
  await open(page);
  await pick(page, allowed);
  await page.getByLabel('Note').fill('Leave it at the gate');
  await save(page).dblclick();
  await expect(page.getByText('Order created').first()).toBeVisible();
  await expect(field(page)).toHaveValue('');
  await expect(page.getByLabel('Note')).toHaveValue('');
  expect(writes().map(({ body }) => body)).toEqual([
    { customerId: allowed.id, note: 'Leave it at the gate' },
  ]);
});

test('a lost connection is explained and keeps what was entered', async ({
  page,
}) => {
  let isDown = true;
  const { writes } = await backend(page, {
    orders: (request) => (isDown ? 'offline' : order(request)),
  });
  await open(page);
  await pick(page, allowed);
  await page.getByLabel('Note').fill('Ring twice');
  await save(page).click();
  await expect(page.getByRole('alert').first()).toBeVisible();
  await expect(field(page)).toHaveValue(new RegExp(allowed.name));
  await expect(page.getByLabel('Note')).toHaveValue('Ring twice');
  isDown = false;
  await save(page).click();
  await expect(page.getByText('Order created').first()).toBeVisible();
  expect(writes()).toHaveLength(2);
});

test('no accessibility violations, and everything fits a small phone', async ({
  page,
}) => {
  await backend(page);
  await open(page);
  await expectNoA11yViolations(page);
  await field(page).fill('garage');
  await expect(option(page, customers[3] as Customer).first()).toBeVisible();
  await expectNoA11yViolations(page);
  await expectFitsSmallScreen(page);
});
