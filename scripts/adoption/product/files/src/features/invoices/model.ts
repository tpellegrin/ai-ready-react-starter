import { z } from 'zod';

import { requiredValue } from 'forms';
import {
  choiceParam,
  pageParam,
  sortParam,
  textParam,
  type SearchDefinition,
  type SortOrder,
} from 'globals/navigation/searchCriteria';

/** Every invoice is in this currency, whatever language the app speaks. */
export const CURRENCY = 'EUR';

/** The server turns a sent invoice into an overdue one after its due date. */
export const INVOICE_STATUSES = ['draft', 'sent', 'overdue', 'paid'] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];
/** What people choose. */
export const INVOICE_FORM_STATUSES = ['draft', 'sent', 'paid'] as const;

export const customerSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  city: z.string(),
});
export type Customer = z.infer<typeof customerSchema>;

export const customerPageSchema = z.object({
  items: z.array(customerSchema),
  total: z.number().int().nonnegative(),
});

export const invoiceSchema = z.object({
  id: z.string().min(1),
  /** Given by the server, once, when the invoice is created. */
  number: z.string(),
  customer: customerSchema,
  subject: z.string(),
  status: z.enum(INVOICE_STATUSES),
  /** In cents: whole numbers add up exactly. */
  amountCents: z.number().int().positive(),
  issuedOn: z.iso.date(),
  dueOn: z.iso.date(),
  updatedAt: z.iso.datetime(),
});
export type Invoice = z.infer<typeof invoiceSchema>;

/** One page of the list, and what is owed over all of them. */
export const invoicePageSchema = z.object({
  items: z.array(invoiceSchema),
  total: z.number().int().nonnegative(),
  totals: z.object({
    outstandingCents: z.number().int().nonnegative(),
    overdueCents: z.number().int().nonnegative(),
    drafts: z.number().int().nonnegative(),
  }),
});
export type InvoicePage = z.infer<typeof invoicePageSchema>;
export type InvoiceTotals = InvoicePage['totals'];

/** Rows per page, sent with every list request. */
export const PAGE_SIZE = 10;

export const INVOICE_SORT_KEYS = ['number', 'dueOn', 'amountCents'] as const;
export type InvoiceSortKey = (typeof INVOICE_SORT_KEYS)[number];

export const INVOICE_STATUS_FILTERS = ['all', ...INVOICE_STATUSES] as const;

/** What the list shows. The page keeps it in its address (useSearchCriteria). */
export type InvoiceCriteria = {
  q: string;
  status: (typeof INVOICE_STATUS_FILTERS)[number];
  sort: SortOrder<InvoiceSortKey>;
  page: number;
};
export const invoiceSearch: SearchDefinition<InvoiceCriteria> = {
  q: textParam(),
  status: choiceParam(INVOICE_STATUS_FILTERS, 'all'),
  sort: sortParam(INVOICE_SORT_KEYS, { key: 'number', direction: 'desc' }),
  page: pageParam(),
};

/** A paid invoice is final. */
export const canEdit = ({ status }: Pick<Invoice, 'status'>) =>
  status !== 'paid';
/** Once a customer has it, an invoice is corrected, not deleted. */
export const canDelete = ({ status }: Pick<Invoice, 'status'>) =>
  status === 'draft';

/** Codes of this feature's own rules, in the browser or from the server. */
export const INVOICE_ERROR_KEYS = {
  onHold: 'invoices.errors.onHold',
  beforeIssue: 'invoices.errors.beforeIssue',
} as const;

/** People type euros; the API counts cents. */
export const invoiceFormSchema = z
  .object({
    customer: requiredValue(customerSchema),
    subject: z.string().trim().min(1, 'required').max(120, 'tooLong'),
    amount: requiredValue(z.number().min(0.01, 'min').max(1_000_000, 'max')),
    issuedOn: z.iso.date('required'),
    dueOn: z.iso.date('required'),
    status: z.enum(INVOICE_FORM_STATUSES, 'invalid'),
  })
  .refine(({ issuedOn, dueOn }) => dueOn >= issuedOn, {
    path: ['dueOn'],
    message: 'beforeIssue',
  })
  .transform(({ customer, amount, ...invoice }) => ({
    ...invoice,
    customerId: customer.id,
    amountCents: Math.round(amount * 100),
  }));
export type InvoiceFormValues = z.input<typeof invoiceFormSchema>;
/** Request body for create and update. */
export type InvoiceInput = z.output<typeof invoiceFormSchema>;
