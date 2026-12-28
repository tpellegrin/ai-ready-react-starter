import {
  INVOICE_SORT_KEYS,
  PAGE_SIZE,
  type Invoice,
  type InvoiceInput,
  type InvoicePage,
} from '../model';

import { customerDirectory } from './customers';
import { invoiceFixtures, withDueStatus } from './fixtures';

let rows: Invoice[] = [];
let created = 0;
let writes = 0;

/** A clock that only moves with writes, after every fixture. */
const timestamp = () => {
  writes += 1;
  return new Date(Date.UTC(2026, 3, 15, 12, 0, writes)).toISOString();
};
const toRow = (input: InvoiceInput) => {
  const { customerId, ...rest } = input;
  const customer = customerDirectory.find(({ id }) => id === customerId);
  if (!customer) throw new Error(`No customer ${customerId}`);
  return { ...withDueStatus(rest), customer, updatedAt: timestamp() };
};
const sum = (invoices: readonly Invoice[]) =>
  invoices.reduce((total, { amountCents }) => total + amountCents, 0);

/** In-memory store behind the mock endpoints (reset between tests). */
export const invoiceDb = {
  reset() {
    rows = invoiceFixtures.map((row) => ({ ...row }));
    created = 0;
    writes = 0;
  },
  /** Search, filter, sort, page and add up: what the real API does. */
  page({
    q = '',
    status = null,
    sort = '-number',
    page = 1,
    pageSize = PAGE_SIZE,
  }: {
    q?: string;
    status?: string | null;
    sort?: string;
    page?: number;
    pageSize?: number;
  }): InvoicePage {
    const term = q.trim().toLowerCase();
    const direction = sort.startsWith('-') ? -1 : 1;
    const wanted = sort.replace(/^-/, '');
    const key = INVOICE_SORT_KEYS.find((name) => name === wanted) ?? 'number';
    const matches = rows
      .filter((row) => !status || row.status === status)
      .filter(({ number, customer, subject }) =>
        [number, customer.name, subject].some((text) =>
          text.toLowerCase().includes(term),
        ),
      )
      .sort(
        (a, b) =>
          direction *
          String(a[key]).localeCompare(String(b[key]), 'en', { numeric: true }),
      );
    const overdue = rows.filter((row) => row.status === 'overdue');
    const sent = rows.filter((row) => row.status === 'sent');
    return {
      items: matches.slice((page - 1) * pageSize, page * pageSize),
      total: matches.length,
      totals: {
        outstandingCents: sum(sent) + sum(overdue),
        overdueCents: sum(overdue),
        drafts: rows.filter((row) => row.status === 'draft').length,
      },
    };
  },
  find(id: string) {
    return rows.find((row) => row.id === id);
  },
  create(input: InvoiceInput): Invoice {
    created += 1;
    const next = invoiceFixtures.length + 100 + created;
    const row = {
      ...toRow(input),
      id: `inv-${next}`,
      number: `INV-2026-${next}`,
    };
    rows.push(row);
    return row;
  },
  update(id: string, input: InvoiceInput): Invoice | undefined {
    const current = invoiceDb.find(id);
    if (!current) return undefined;
    const row = { ...current, ...toRow(input) };
    rows = rows.map((other) => (other.id === id ? row : other));
    return row;
  },
  remove(id: string) {
    const before = rows.length;
    rows = rows.filter((row) => row.id !== id);
    return rows.length < before;
  },
  customers(term: string, limit: number) {
    const matches = customerDirectory.filter(({ name, city }) =>
      `${name} ${city}`.toLowerCase().includes(term.trim().toLowerCase()),
    );
    return { items: matches.slice(0, limit), total: matches.length };
  },
};

invoiceDb.reset();
