import type { Locator, Page } from '@playwright/test';

/**
 * What the journeys in invoices.spec.ts have to know about one record. This
 * version describes the generator's untouched output (a name and a status).
 * The customized product replaces this file, and only this file: the
 * journeys stay the same.
 */
export type Row = { id: string; status: string; updatedAt: string } & Record<
  string,
  unknown
>;

const number = (n: number) => String(n).padStart(2, '0');

/** 23 records, three pages; the highest number was updated last. */
export const rows: Row[] = Array.from({ length: 23 }, (_, index) => ({
  id: `inv-${number(index + 1)}`,
  name: `Order ${number(index + 1)}`,
  status: index % 4 === 3 ? 'archived' : 'active',
  updatedAt: `2026-03-${number(index + 1)}T09:30:00.000Z`,
}));

/** The text that names a record in the list and on its page. */
export const titleOf = (row: Row) => String(row.name);
/** What the backend searches. */
export const matches = (row: Row, term: string) =>
  titleOf(row).toLowerCase().includes(term.toLowerCase());

/** What the list answers beside `items` and `total`. */
export const pageExtras = (_rows: Row[]): Record<string, unknown> => ({});

/** Other endpoints these pages use. */
export const extraRoutes = async (_page: Page): Promise<void> => {};

/** A status more than ten records have. */
export const frequent = 'active';
/** A filter as its option and request value; a sortable column. */
export const filter = { option: 'Archived', value: 'archived' };
export const sort = { column: 'Name', key: 'name' };
/** A search with exactly these matches. */
export const search = { term: 'order 1', count: 10 };

export const form = {
  /** The first required field, and the message when it is empty. */
  required: {
    field: (dialog: Locator) => dialog.getByLabel('Name'),
    message: 'This field is required.',
  },
  /** A field the server can reject, and how that is explained. */
  rejected: {
    name: 'name',
    field: (dialog: Locator) => dialog.getByLabel('Name'),
    code: 'taken',
    message: 'This is already in use.',
  },
  /** Fills in a valid new record. */
  fill: async (dialog: Locator) => {
    await dialog.getByLabel('Name').fill('Order from the browser');
  },
  /** What that sends, and what the backend makes of it. */
  sent: { name: 'Order from the browser', status: 'active' },
  /** Changes a record that exists; the text shows the change on its page. */
  change: async (dialog: Locator) => {
    await dialog.getByLabel('Name').fill('Order, renamed');
  },
  changed: 'Order, renamed',
};

/** The record the backend stores for a request body. */
export const store = (
  input: Record<string, unknown>,
  base: { id: string; updatedAt: string },
): Row => ({ status: 'active', ...input, ...base });
