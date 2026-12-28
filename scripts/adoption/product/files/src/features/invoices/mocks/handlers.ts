import { delay, http, HttpResponse } from 'msw';
import { z } from 'zod';

import { appConfig } from 'config';
import { consumeFault } from 'mocks/faults';

import { canDelete, canEdit, INVOICE_FORM_STATUSES } from '../model';

import { isOnHold } from './customers';
import { invoiceDb } from './db';

const base = `${appConfig.apiBaseUrl}/invoices`;

const problem = (status: number, errors?: Record<string, string[]>) =>
  HttpResponse.json(
    { title: `Problem ${status}`, status, errors },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );

/** What the server checks, independently of the form. */
const inputSchema = z.object({
  customerId: z
    .string()
    .min(1, 'required')
    .refine((id) => !isOnHold(id), 'onHold'),
  subject: z.string().trim().min(1, 'required').max(120, 'tooLong'),
  amountCents: z.number().int('invalid').min(1, 'min'),
  issuedOn: z.iso.date('invalid'),
  dueOn: z.iso.date('invalid'),
  status: z.enum(INVOICE_FORM_STATUSES, 'invalid'),
});

const parseInput = async (request: Request) => {
  const parsed = inputSchema.safeParse(await request.json());
  if (parsed.success) return { input: parsed.data };
  const errors: Record<string, string[]> = {};
  for (const issue of parsed.error.issues) {
    const field = String(issue.path[0] ?? 'form');
    errors[field] = [...(errors[field] ?? []), issue.message];
  }
  return { error: problem(422, errors) };
};

/**
 * Mock endpoints for this feature (dev, demo build, tests, stories). Each
 * can fail once on purpose: injectFault('invoices.list').
 */
export const invoiceHandlers = [
  http.get(base, async ({ request }) => {
    await delay();
    if (consumeFault('invoices.list')) return problem(500);
    const query = new URL(request.url).searchParams;
    return HttpResponse.json(
      invoiceDb.page({
        q: query.get('q') ?? '',
        status: query.get('status'),
        sort: query.get('sort') ?? '',
        page: Number(query.get('page') ?? 1),
        pageSize: Number(query.get('pageSize') ?? 10),
      }),
    );
  }),

  http.get(`${base}/:id`, async ({ params }) => {
    await delay();
    if (consumeFault('invoices.record')) return problem(500);
    const record = invoiceDb.find(String(params.id));
    return record ? HttpResponse.json(record) : problem(404);
  }),

  http.post(base, async ({ request }) => {
    await delay();
    if (consumeFault('invoices.save')) return problem(500);
    const { input, error } = await parseInput(request);
    if (error) return error;
    return HttpResponse.json(invoiceDb.create(input), { status: 201 });
  }),

  http.put(`${base}/:id`, async ({ request, params }) => {
    await delay();
    if (consumeFault('invoices.save')) return problem(500);
    const id = String(params.id);
    const current = invoiceDb.find(id);
    if (!current) return problem(404);
    if (!canEdit(current)) return problem(409);
    const { input, error } = await parseInput(request);
    if (error) return error;
    return HttpResponse.json(invoiceDb.update(id, input));
  }),

  http.delete(`${base}/:id`, async ({ params }) => {
    await delay();
    if (consumeFault('invoices.delete')) return problem(500);
    const current = invoiceDb.find(String(params.id));
    if (!current) return problem(404);
    if (!canDelete(current)) return problem(409);
    invoiceDb.remove(current.id);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(`${appConfig.apiBaseUrl}/customers`, async ({ request }) => {
    await delay();
    if (consumeFault('customers.search')) return problem(500);
    const query = new URL(request.url).searchParams;
    return HttpResponse.json(
      invoiceDb.customers(query.get('q') ?? '', Number(query.get('limit'))),
    );
  }),
];
