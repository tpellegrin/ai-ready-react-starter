import type { Locator, Page } from '@playwright/test';

/**
 * What the journeys in invoices.spec.ts have to know about one record, for
 * the invoices this product has. Written from the API's documentation, not
 * from the feature's code or its mocks.
 */
export type Row = { id: string; status: string; updatedAt: string } & Record<
  string,
  unknown
>;

const CUSTOMERS = [
  { id: 'cus-nordlys', name: 'Nordlys Architects', city: 'Oslo' },
  { id: 'cus-fjord', name: 'Fjord Supply', city: 'Bergen' },
  { id: 'cus-casa-verde', name: 'Casa Verde Clinic', city: 'Lisbon' },
  { id: 'cus-lune', name: 'Atelier Lune', city: 'Lyon' },
  { id: 'cus-olivar', name: 'Olivar del Sur', city: 'Seville' },
  { id: 'cus-hansen', name: 'Hansen & Söhne Logistik', city: 'Hamburg' },
];
const WORK = ['Survey', 'Concept', 'Drawings', 'Permits', 'On site', 'Signage'];
/** Oldest first: a draft nobody sent, mostly paid work, and the new ones. */
const STATUS = [
  'draft paid paid paid sent paid paid paid paid sent paid paid paid',
  'paid sent paid paid sent sent sent sent draft draft',
]
  .join(' ')
  .split(' ');
/** The day it is for this backend: what was sent and is past due is overdue. */
const TODAY = '2026-04-15';

const day = (month: number, date: number) =>
  `2026-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`;

/** 23 invoices, three pages; the highest number is the latest. */
export const rows: Row[] = STATUS.map((status, index) => {
  const month = 1 + Math.floor(index / 7);
  const date = 2 + (index % 7) * 4;
  const dueOn = day(month + 1, date);
  return {
    id: `inv-${201 + index}`,
    number: `INV-2026-${201 + index}`,
    customer: CUSTOMERS[index % CUSTOMERS.length],
    subject: WORK[index % WORK.length],
    status: status === 'sent' && dueOn < TODAY ? 'overdue' : status,
    amountCents: 45_000 + ((index * 73_300) % 900_000),
    issuedOn: day(month, date),
    dueOn,
    updatedAt: `${day(month, date)}T09:30:00.000Z`,
  };
});

/** The text that names a record in the list and on its page. */
export const titleOf = (row: Row) => String(row.number);
/** What the backend searches. */
export const matches = (row: Row, term: string) =>
  [row.number, (row.customer as { name: string }).name, row.subject].some(
    (text) => String(text).toLowerCase().includes(term.toLowerCase()),
  );

/** What the list answers beside `items` and `total`. */
export const pageExtras = (all: Row[]) => {
  const sum = (...statuses: string[]) =>
    all
      .filter((row) => statuses.includes(row.status))
      .reduce((total, row) => total + Number(row.amountCents), 0);
  return {
    totals: {
      outstandingCents: sum('sent', 'overdue'),
      overdueCents: sum('overdue'),
      drafts: all.filter((row) => row.status === 'draft').length,
    },
  };
};

/** The other endpoints of these pages. */
export const extraRoutes = async (page: Page) => {
  await page.route(/\/api\/customers(?:\?|$)/, async (route) => {
    const term =
      new URL(route.request().url()).searchParams.get('q')?.toLowerCase() ?? '';
    const items = CUSTOMERS.filter(({ name }) =>
      name.toLowerCase().includes(term),
    );
    await route.fulfill({ json: { items, total: items.length } });
  });
  await page.route(/\/api\/invoices\/[^/]+\/attachments$/, (route) =>
    route.fulfill({ json: [] }),
  );
};

/** A status more than ten records have. */
export const frequent = 'paid';
/** A filter as its option and request value; a sortable column. */
export const filter = { option: 'Overdue', value: 'overdue' };
export const sort = { column: 'Invoice', key: 'number' };
/** A search with exactly these matches. */
export const search = { term: 'nordlys', count: 4 };

const customer = (dialog: Locator) =>
  dialog.getByRole('combobox', { name: 'Customer' });

export const form = {
  /** The first required field, and the message when it is empty. */
  required: { field: customer, message: 'This field is required.' },
  /** A field the server can reject, and how that is explained. */
  rejected: {
    name: 'customerId',
    field: customer,
    code: 'onHold',
    message:
      'This customer is on hold. Choose another one, or ask finance to release them.',
  },
  /** Fills in a valid new record. */
  fill: async (dialog: Locator) => {
    await customer(dialog).fill('nord');
    await dialog.getByRole('option', { name: /Nordlys Architects/ }).click();
    await dialog.getByRole('textbox', { name: 'For' }).fill('Model making');
    await dialog.getByRole('textbox', { name: 'Amount' }).fill('1250.5');
    await dialog.getByLabel('Issued').fill('2026-04-10');
    await dialog.getByLabel('Due').fill('2026-05-10');
  },
  /** What that sends, and what the backend makes of it. */
  sent: {
    customerId: 'cus-nordlys',
    subject: 'Model making',
    amountCents: 125_050,
    issuedOn: '2026-04-10',
    dueOn: '2026-05-10',
    status: 'draft',
  },
  /** Changes a record that exists; the text shows the change on its page. */
  change: async (dialog: Locator) => {
    await customer(dialog).fill('casa');
    await dialog.getByRole('option', { name: /Casa Verde Clinic/ }).waitFor();
    await customer(dialog).press('Enter');
  },
  changed: 'Casa Verde Clinic',
};

let created = 0;
/** The record the backend stores for a request body. */
export const store = (
  { customerId, ...input }: Record<string, unknown>,
  base: { id: string; updatedAt: string },
): Row => {
  const known = rows.find(({ id }) => id === base.id);
  if (!known) created += 1;
  return {
    status: 'draft',
    ...input,
    number: known?.number ?? `INV-2026-${300 + created}`,
    customer: CUSTOMERS.find(({ id }) => id === customerId),
    ...base,
  };
};
