import { delay, http, HttpResponse } from 'msw';
// gen:write-start
import { z } from 'zod';
// gen:write-end

import { appConfig } from 'config';
import { consumeFault } from 'mocks/faults';

// gen:write-start
import { __ENTITY___STATUSES } from '../model';

// gen:write-end
import { __entity__Db } from './db';

const base = `${appConfig.apiBaseUrl}/__feature_path__`;

const problem = (status: number, errors?: Record<string, string[]>) =>
  HttpResponse.json(
    { title: `Problem ${status}`, status, errors },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
// gen:write-start

/** What the server checks, independently of the form. */
const inputSchema = z.object({
  name: z.string().trim().min(1, 'required').max(80, 'tooLong'),
  status: z.enum(__ENTITY___STATUSES, 'invalid'),
});

const parseInput = async (request: Request, exceptId?: string) => {
  const parsed = inputSchema.safeParse(await request.json());
  if (!parsed.success) {
    const errors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? 'form');
      errors[field] = [...(errors[field] ?? []), issue.message];
    }
    return { error: problem(422, errors) };
  }
  if (__entity__Db.isNameTaken(parsed.data.name, exceptId)) {
    return { error: problem(422, { name: ['taken'] }) };
  }
  return { input: parsed.data };
};
// gen:write-end

/**
 * Mock endpoints for this feature (dev, demo build, tests, stories). Each
 * can fail once on purpose: injectFault('__feature__.list').
 */
export const __entity__Handlers = [
  http.get(base, async ({ request }) => {
    await delay();
    if (consumeFault('__feature__.list')) return problem(500);
    const query = new URL(request.url).searchParams;
    return HttpResponse.json(
      __entity__Db.page({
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
    if (consumeFault('__feature__.record')) return problem(500);
    const record = __entity__Db.find(String(params.id));
    return record ? HttpResponse.json(record) : problem(404);
  }),
  // gen:write-start

  http.post(base, async ({ request }) => {
    await delay();
    if (consumeFault('__feature__.save')) return problem(500);
    const { input, error } = await parseInput(request);
    if (error) return error;
    return HttpResponse.json(__entity__Db.create(input), { status: 201 });
  }),

  http.put(`${base}/:id`, async ({ request, params }) => {
    await delay();
    if (consumeFault('__feature__.save')) return problem(500);
    const id = String(params.id);
    if (!__entity__Db.find(id)) return problem(404);
    const { input, error } = await parseInput(request, id);
    if (error) return error;
    return HttpResponse.json(__entity__Db.update(id, input));
  }),
  // gen:write-end
  // gen:delete-start

  http.delete(`${base}/:id`, async ({ params }) => {
    await delay();
    if (consumeFault('__feature__.delete')) return problem(500);
    return __entity__Db.remove(String(params.id))
      ? new HttpResponse(null, { status: 204 })
      : problem(404);
  }),
  // gen:delete-end
];
