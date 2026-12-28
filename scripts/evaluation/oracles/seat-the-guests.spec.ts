import type { Locator, Page } from '@playwright/test';

import {
  expect,
  expectNoA11yViolations,
  gotoApp,
  needs,
  serveApi,
  test,
  title,
  type Answer,
  type ApiRequest,
} from './support';

type Guest = { id: string; name: string; tableId: string };

const tables = [1, 2, 3].map((n) => ({
  id: `t-${n}`,
  name: `Table ${n}`,
  seats: 8,
}));
const guests: Guest[] = [
  ...['Ada Reis', 'Ben Okoye', 'Cleo Marsh'].map((name) => ({
    name,
    tableId: 't-1',
  })),
  ...['Dana Whitlock', 'Elif Kaya'].map((name) => ({ name, tableId: 't-2' })),
  ...['Finn', 'Gus', 'Hana', 'Ivo', 'Jo', 'Kim', 'Lea', 'Max'].map((name) => ({
    name,
    tableId: 't-3',
  })),
].map((guest, index) => ({ id: `g-${index + 1}`, ...guest }));

const serve = async (
  page: Page,
  answer: (request: ApiRequest) => Answer | undefined = () => undefined,
) => {
  const stored = guests.map((guest) => ({ ...guest }));
  const api = await serveApi(page, (request) => {
    const special = answer(request);
    if (special) return special;
    if (request.method === 'GET') return { body: { tables, guests: stored } };
    const guest = stored.find(({ id }) => request.path === `/guests/${id}`);
    if (!guest) return { status: 404 };
    Object.assign(guest, request.body);
    return { body: guest };
  });
  return { ...api, stored };
};

/** What belongs to a table: a named region, group or list. */
const table = (page: Page, name: string) =>
  page
    .getByRole('region', { name })
    .or(page.getByRole('group', { name }))
    .or(page.getByRole('list', { name }))
    .first();
const open = async (page: Page) => {
  await gotoApp(page, '/seating');
  await needs(title(page, 'Seating'), 'the page "Seating"');
  await needs(table(page, 'Table 1'), 'the tables');
};
/**
 * The way without a mouse: something with the guest's name opens or is a
 * choice of tables.
 */
const move = async (page: Page, guest: string, to: string) => {
  const control = page
    .getByRole('combobox', { name: new RegExp(guest) })
    .or(page.getByRole('button', { name: new RegExp(guest) }))
    .first();
  await needs(control, 'a way to move a guest without a mouse');
  if (await isSelect(control)) {
    await control.selectOption({ label: to });
    return;
  }
  await control.focus();
  await page.keyboard.press('Enter');
  await page
    .getByRole('menuitem', { name: to })
    .or(page.getByRole('option', { name: to }))
    .or(page.getByRole('radio', { name: to }))
    .or(page.getByRole('button', { name: to }))
    .first()
    .press('Enter');
};
const isSelect = (control: Locator) =>
  control.evaluate((element) => element.tagName === 'SELECT');

test('every table is there with its guests and the seats that are left', async ({
  page,
}) => {
  await serve(page);
  await open(page);
  await expect(table(page, 'Table 1')).toContainText('Ada Reis');
  await expect(table(page, 'Table 1')).toContainText('5');
  await expect(table(page, 'Table 2')).toContainText('Elif Kaya');
  await expect(table(page, 'Table 2')).toContainText('6');
});

test('a guest moves to another table without a mouse, and that is saved', async ({
  page,
}) => {
  const { writes } = await serve(page);
  await open(page);
  await move(page, 'Ada Reis', 'Table 2');
  await expect(table(page, 'Table 2')).toContainText('Ada Reis');
  await expect(table(page, 'Table 1')).not.toContainText('Ada Reis');
  expect(writes().map(({ path, body }) => [path, body])).toEqual([
    ['/guests/g-1', { tableId: 't-2' }],
  ]);
});

test('a guest can be taken and put at another table', async ({ page }) => {
  const { stored } = await serve(page);
  await open(page);
  const card = table(page, 'Table 1').getByText('Ada Reis');
  const from = await card.boundingBox();
  const to = await table(page, 'Table 2').boundingBox();
  if (!from || !to) throw new Error('Nothing to take hold of');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
    steps: 12,
  });
  await page.mouse.up();
  await expect(table(page, 'Table 2')).toContainText('Ada Reis');
  expect(stored[0]?.tableId).toBe('t-2');
});

test('a move that is not saved is taken back, and people know', async ({
  page,
}) => {
  await serve(page, ({ method }) => (method === 'PUT' ? 'offline' : undefined));
  await open(page);
  await move(page, 'Ada Reis', 'Table 2');
  await expect(
    page.getByRole('alert').or(page.getByRole('status')).first(),
  ).toBeVisible();
  await expect(table(page, 'Table 1')).toContainText('Ada Reis');
  await expect(table(page, 'Table 2')).not.toContainText('Ada Reis');
});

test('no accessibility violations', async ({ page }) => {
  await serve(page);
  await open(page);
  await expectNoA11yViolations(page);
});
