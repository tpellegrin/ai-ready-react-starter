import type { Page } from '@playwright/test';

import { serveApi, type Answer, type ApiRequest } from './support';

/**
 * The invoices of the briefs, and the backend they describe.
 *
 * The same expectations also run on what the generators write before
 * anybody has changed it (EVAL_FIELDS=generated). A generated record has a
 * name and two statuses instead of an invoice's fields, so the backend
 * answers with those; nothing else differs. `subject` is the text people
 * edit either way.
 */
export const isGenerated = process.env.EVAL_FIELDS === 'generated';

export type Invoice = {
  id: string;
  number: string;
  customer: { id: string; name: string; city: string };
  subject: string;
  status: string;
  amountCents: number;
  issuedOn: string;
  dueOn: string;
  updatedAt: string;
};

export const customers = [
  { id: 'cus-1', name: 'Nordlys Architects', city: 'Oslo' },
  { id: 'cus-2', name: 'Fjord Supply', city: 'Bergen' },
  { id: 'cus-3', name: 'Casa Verde Clinic', city: 'Lisbon' },
  { id: 'cus-4', name: 'Atelier Lune', city: 'Lyon' },
];
const WORK = ['Survey', 'Concept', 'Drawings', 'Permits', 'Signage'];
const STATUSES = ['paid', 'sent', 'overdue', 'draft'];
const day = (month: number, date: number) =>
  `2026-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`;

/** 23 invoices, the highest number last. */
export const invoices: Invoice[] = Array.from({ length: 23 }, (_, index) => ({
  id: `inv-${201 + index}`,
  number: `INV-2026-${201 + index}`,
  customer: customers[index % 4] as Invoice['customer'],
  subject: String(WORK[index % WORK.length]),
  status: String(STATUSES[index % 4]),
  amountCents: 45_000 + ((index * 73_300) % 900_000),
  issuedOn: day(1 + (index % 6), 3),
  dueOn: day(2 + (index % 6), 3),
  updatedAt: `${day(1 + (index % 6), 3)}T09:30:00.000Z`,
}));

export const withStatus = (status: string) =>
  invoices.find((invoice) => invoice.status === status) as Invoice;

/** What people read and type, which differs between the two. */
export const words = isGenerated
  ? { subject: /^Name/, status: 'Archived', sortBy: /name/i }
  : { subject: /^For/, status: 'Overdue', sortBy: /invoice|number/i };
/** A field the server refuses, and its label. */
export const refused = isGenerated
  ? { name: 'name', code: 'taken', label: /^Name/ }
  : { name: 'customerId', code: 'onHold', label: /^Customer/ };
/** The invoices with `words.status`. */
export const hasStatus = ({ status }: Invoice) =>
  status === (isGenerated ? 'draft' : 'overdue');
/** The text that stands for an invoice in the list and on its page. */
export const nameOf = ({ number }: Invoice) => number;

/** A generated record: its name is what people edit, too. */
const generated = (invoice: Invoice) => ({
  id: invoice.id,
  name: invoice.number,
  status: hasStatus(invoice) ? 'archived' : 'active',
  updatedAt: invoice.updatedAt,
});
const send = (invoice: Invoice) => (isGenerated ? generated(invoice) : invoice);

const sortable = (invoice: Invoice, key: string): string | number =>
  key === 'dueOn' || key === 'amountCents' ? invoice[key] : invoice.number;

const list = (rows: Invoice[], { query }: ApiRequest): Answer => {
  const [, minus = '', key = 'number'] =
    /^(-?)(\w+)$/.exec(query.get('sort') ?? '-number') ?? [];
  const term = (query.get('q') ?? '').toLowerCase();
  const status = query.get('status');
  const pageSize = Number(query.get('pageSize') ?? 10);
  const start = (Number(query.get('page') ?? 1) - 1) * pageSize;
  const found = rows
    .filter((row) =>
      `${row.number} ${row.customer.name} ${row.subject}`
        .toLowerCase()
        .includes(term),
    )
    .filter((row) => !status || send(row).status === status)
    .sort((a, b) => {
      const [left, right] = [sortable(a, key), sortable(b, key)];
      const order = left < right ? -1 : left > right ? 1 : 0;
      return minus ? -order : order;
    });
  const sum = (...statuses: string[]) =>
    rows
      .filter((row) => statuses.includes(row.status))
      .reduce((cents, row) => cents + row.amountCents, 0);
  return {
    body: {
      items: found.slice(start, start + pageSize).map(send),
      total: found.length,
      totals: {
        outstandingCents: sum('sent', 'overdue'),
        overdueCents: sum('overdue'),
        drafts: rows.filter((row) => row.status === 'draft').length,
      },
    },
  };
};

type Handler = (
  request: ApiRequest,
) => Answer | undefined | Promise<Answer | undefined>;

/**
 * The backend with these invoices. `answer` may answer a request itself
 * (to refuse it, or late); otherwise it is answered as the brief says.
 */
export const serveInvoices = async (
  page: Page,
  {
    rows = invoices,
    signedIn = true,
    answer = () => undefined,
  }: { rows?: Invoice[]; signedIn?: boolean; answer?: Handler } = {},
) => {
  const stored = rows.map((row) => ({ ...row }));
  const usual = (request: ApiRequest): Answer => {
    const { method, path, query, body } = request;
    if (path === '/customers') {
      const term = (query.get('q') ?? '').toLowerCase();
      const items = customers.filter(({ name }) =>
        name.toLowerCase().includes(term),
      );
      return { body: { items, total: items.length } };
    }
    if (path === '/invoices' && method === 'GET') return list(stored, request);
    if (path.endsWith('/attachments')) return { body: [] };
    const [, id = '', action] =
      /^\/invoices\/([^/]+)(\/\w+)?$/.exec(path) ?? [];
    const invoice = stored.find((row) => row.id === id);
    if (!invoice) return { status: 404 };
    if (method === 'PUT') {
      const { name, customerId, ...changed } = body as Partial<Invoice> & {
        name?: string;
        customerId?: string;
      };
      Object.assign(invoice, isGenerated ? { number: name } : changed, {
        customer:
          customers.find((customer) => customer.id === customerId) ??
          invoice.customer,
      });
    }
    if (action === '/payment') invoice.status = 'paid';
    if (method === 'DELETE') stored.splice(stored.indexOf(invoice), 1);
    return { body: send(invoice) };
  };
  const api = await serveApi(
    page,
    async (request) => (await answer(request)) ?? usual(request),
    { signedIn },
  );
  return { ...api, stored };
};
